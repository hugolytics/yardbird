"""Private lesson checkpoints. Source access and generation are independent."""
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import parse_qs, urlparse

DL = ["yt-dlp", "--ignore-config", "--js-runtimes", "node", "--no-playlist", "--no-progress"]


def youtube_url(value):
    url = urlparse(value)
    video = ""
    if url.hostname == "youtu.be":
        video = url.path[1:]
    elif url.hostname in ("youtube.com", "www.youtube.com", "music.youtube.com", "m.youtube.com"):
        if url.path == "/watch":
            video = parse_qs(url.query).get("v", [""])[0]
        elif url.path.startswith(("/shorts/", "/live/", "/embed/")):
            video = url.path.split("/")[2]
    if url.scheme != "https" or not re.fullmatch(r"[a-zA-Z0-9_-]{11}", video):
        raise ValueError("Choose one HTTPS YouTube video")
    return "https://www.youtube.com/watch?v=" + video


def check_audio(path):
    duration = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_entries", "stream=codec_name:format=duration", "-of", "json", path])
    info = json.loads(duration)
    if not info["streams"] or not float(info["format"]["duration"]) > 0:
        raise ValueError("Expected audio with a positive duration")
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-xerror", "-i", path,
                    "-map", "0:a:0", "-f", "null", "-"], check=True)
    return info


def fetch(url, folder):
    url = youtube_url(url)
    folder.mkdir(exist_ok=True)
    out = subprocess.check_output([*DL, "--write-info-json", "-f", "bestaudio",
        "-o", folder/"%(id)s.%(ext)s", "--print", "after_move:filepath", "--", url], text=True)
    path = Path(out.strip()).resolve(strict=True)
    if path.parent != folder.resolve() or path.stem != url.split("=")[-1]:
        raise ValueError("Unexpected recording. Check the selected performance.")
    check_audio(path)
    return path


def checkpoint(args, home, digest):
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", args.id):
        raise ValueError("Choose a lowercase lesson ID")
    job = home/"requests"/args.id
    file = job/"brief.json"
    if args.action == "start":
        request = dict(brief=args.brief, youtube=youtube_url(args.youtube) if args.youtube else None,
                       suno=args.suno)
        job.mkdir(parents=True, exist_ok=False)
        file.write_text(json.dumps(request, ensure_ascii=False, indent=2)+"\n")
    else:
        request = json.loads(file.read_text())
    print("Original request:", request["brief"])
    print("Continue with npm run studio -- resume", args.id, flush=True)
    download = getattr(args, "fetch", False) or (
        args.action == "start" and request["youtube"] and not args.probe_only)
    record = job/"recording.json"
    if record.exists():
        saved = json.loads(record.read_text())
        source = Path(saved["path"])
        if not source.is_file() or digest(source) != saved["sha256"]:
            raise ValueError("The reviewed source is missing or changed. Check it before continuing.")
        print("Reuse the saved recording:", source)
    elif download or getattr(args, "file", None):
        if download:
            if not request["youtube"]:
                raise ValueError("No YouTube take selected. Use --file.")
            print("Local practice recording:", request["youtube"], flush=True)
            try:
                source = fetch(request["youtube"], job/"source")
            except (OSError, ValueError, subprocess.CalledProcessError) as error:
                raise RuntimeError(f"Brief saved. Retry with resume {args.id} --fetch "
                                   "or use --file PATH for an accessible recording.") from error
        else:
            source = args.file.resolve(strict=True)
            check_audio(source)
        record.write_text(json.dumps(dict(path=str(source), sha256=digest(source),
            youtube=request["youtube"] if download else None), indent=2)+"\n")
        print("Verified local audio:", source)
    elif request["youtube"]:
        url = request["youtube"]
        print("Selected performance:", url, flush=True)
        if args.action == "start":
            probe = subprocess.run([*DL, "--simulate", "-f", "bestaudio", "--print",
                "%(title)s | %(channel)s | %(duration_string)s | %(acodec)s", "--", url])
            if probe.returncode:
                print("Format lookup failed. Check the error and ask for an accessible copy if needed.")
        print("Use resume", args.id, "--fetch for the local audio or --file PATH for a supplied recording.")
    print("Do not substitute a short exercise or synthetic band for an unfinished request.")
    return request["suno"]
