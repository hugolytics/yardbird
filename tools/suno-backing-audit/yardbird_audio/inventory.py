"""Match a playlist snapshot to its downloaded files and verify every recording."""
import argparse
import hashlib
import json
import math
import re
import sys
import unicodedata
from urllib.parse import urlparse
from pathlib import Path
import subprocess
from uuid import UUID


def inventory(order, folder):
    files = {}
    for path in folder.iterdir():
        prefix, separator, _ = path.name.partition(" - ")
        if path.is_file() and separator and prefix.isdecimal():
            index = int(prefix)
            if index in files:
                raise ValueError(f"Two recordings numbered {index}. Use a fresh export folder.")
            files[index] = path
    if set(files) != set(range(1, len(order) + 1)):
        raise ValueError("File numbers differ from the playlist snapshot.")
    ids = set()
    rows = []
    for index, track in enumerate(order, 1):
        uid = str(UUID(track["id"]))
        if uid in ids or track["n"] != index:
            raise ValueError(f"Duplicate ID or unordered entry at {index}.")
        ids.add(uid)
        path = files[index]
        # Check the title as well as duration: neighbouring takes can be equally long.
        title = track.get("filename")
        if not title:
            safe = unicodedata.normalize("NFC", track["title"])
            safe = re.sub(r'[\\/:*?"<>|]+', " ", safe)
            safe = " ".join(safe.split()).strip(" .")[:120] or "untitled"
            title = f"{index:0{len(str(len(order)))}d} - {safe}{path.suffix}"
        if unicodedata.normalize("NFC", path.name) != unicodedata.normalize("NFC", title):
            raise ValueError(f"File name differs from the snapshot at {index}.")
        result = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "a:0",
            "-show_entries", "stream=codec_name:format=duration", "-of", "json", str(path)])
        info = json.loads(result)
        duration = float(info["format"]["duration"])
        expected = float(track["duration"])
        if not info["streams"] or not math.isfinite(expected) or expected <= 0 or abs(duration - expected) > 1.5:
            raise ValueError(f"Missing audio or unexpected duration for {path.name}.")
        subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(path),
                        "-map", "0:a:0", "-f", "null", "-"], check=True)
        with path.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        rows.append(dict(id=uid, file=path.name, title=track["title"], seconds=duration, sha256=digest))
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path, help="Ordered JSON rows with n, id, title, duration and optional exact filename.")
    parser.add_argument("directory", type=Path, help="Numbered files from one public playlist export.")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--playlist", help="Fetch a public Suno playlist with your installed downloader before verifying.")
    parser.add_argument("--downloader", type=Path, help="Local path to Sudodownloader's suno_dl.py.")
    parser.add_argument("--downloader-python", type=Path, default=sys.executable, help="Interpreter from the downloader's environment.")
    args = parser.parse_args()
    if args.playlist or args.downloader:
        if not (args.playlist and args.downloader and args.downloader.is_file()):
            parser.error("--playlist and --downloader must be supplied together")
        url = urlparse(args.playlist)
        if url.scheme != "https" or url.netloc != "suno.com" or not re.fullmatch(r"/playlist/[a-fA-F0-9-]{36}/?", url.path):
            parser.error("Use a public https://suno.com/playlist/ URL.")
        if args.directory.exists() and any(args.directory.iterdir()):
            parser.error("Choose an empty directory for a fresh fetch, or omit --playlist to verify an existing archive.")
        subprocess.run([str(args.downloader_python), str(args.downloader.resolve()), args.playlist,
                        "--no-mp3", "--out", str(args.directory.resolve())], stdin=subprocess.DEVNULL, check=True)
    rows = inventory(json.loads(args.snapshot.read_text()), args.directory)
    args.out.write_text(json.dumps(rows, indent=2) + "\n")
