"""Public playlist export for original Yardbird instrumental guides only."""
import hashlib
import json
from pathlib import Path
import subprocess
from uuid import UUID

from music import write

HOME = Path(__file__).resolve().parents[2] / ".yardbird"


def settings(handle):
    path = HOME / "sharing.json"
    if path.is_file():
        cfg = json.loads(path.read_text())
        if cfg.get("sunoBackingPublication") == "allow" and cfg.get("sunoBackingHandle") == handle:
            return cfg


def eligible(folder, handle, prepare):
    # Recreate the local generation request. Never accept arbitrary playlist or clip IDs.
    if not folder.resolve().is_relative_to((HOME / "work").resolve()):
        raise ValueError("Expected a private Yardbird work folder")
    spec = json.loads((folder / "suno.json").read_text())
    receipts = list(folder.glob("pair-*.json"))
    if len(receipts) != 1:
        raise ValueError("Expected one generation receipt for this guide")
    receipt = receipts[0]
    pair = json.loads(receipt.read_text())
    midi, request = prepare(folder, pair["title"], pair["model"])
    if (not request["instrumental"] or spec.get("originalBackingSha256") != hashlib.sha256(midi).hexdigest()):
        raise ValueError("Only an identified original concert guide is eligible")
    key = hashlib.sha256(midi + json.dumps([handle, request], sort_keys=True).encode()).hexdigest()
    if key != pair["key"] or receipt.name != "pair-" + key[:16] + ".json":
        raise ValueError("Generation account, guide or settings changed")
    ids = [str(UUID(cid)) for cid in pair["clip_ids"]]
    if len(set(ids)) != len(ids) or not ids:
        raise ValueError("Expected distinct generated clip IDs")
    # Restrict a partial export to a locally confirmed subset, still verified live below.
    chosen = spec.get("exportClipIds")
    if chosen is not None:
        if not chosen or not set(chosen).issubset(ids):
            raise ValueError("Selected clips must belong to this generation")
        ids = [cid for cid in ids if cid in chosen]
    return pair, ids


def publish(call, folder, handle, prepare):
    cfg = settings(handle)
    if not cfg:
        raise ValueError("No matching owner preference for original bands")
    pair, ids = eligible(folder, handle, prepare)
    target = folder / "export"
    if (target / "files.json").exists():
        rows = json.loads((target / "files.json").read_text())
        if sorted(row["id"] for row in rows) != sorted(ids):
            raise ValueError("The previous export contains different clips")
        for row in rows:
            path = target / "audio" / row["file"]
            if (path.resolve().parent != (target / "audio").resolve() or
                    not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != row["sha256"]):
                raise ValueError("Check the previous export before reusing it")
        return target
    python, cli = cfg["downloaderPython"], cfg["downloader"]
    subprocess.run([python, cli, "--help"], check=True, stdout=subprocess.DEVNULL, timeout=20)
    tracks = {}
    for cid in ids:
        x = call("audio-retrieve", id=cid)
        if x.get("id") != cid or x.get("title") != pair["title"]:
            raise ValueError("Unexpected Suno track")
        if x.get("status") != "complete":
            raise ValueError("Wait for the generated pair to finish")
        duration = x["metadata"]["duration"]
        if not duration or duration <= 0:
            raise ValueError("Missing clip duration")
        tracks[cid] = duration
    target.mkdir(exist_ok=True)
    state = target / "playlist.json"
    if not state.exists():
        # Leave a pending file on interruption rather than creating duplicate playlists.
        with state.open("x") as stream:
            json.dump({"pending": True}, stream)
        playlist = call("playlists-create", name="Yardbird · Original practice bands " + pair["key"][:8],
                        visibility="public", description="Instrumental practice tracks.")
        write(state, dict(id=playlist["id"], visibility=playlist["visibility"], clips=ids, key=pair["key"]))
    saved = json.loads(state.read_text())
    if saved.get("visibility") != "public" or saved.get("clips") != ids or saved.get("key") != pair["key"]:
        raise ValueError("Check prior playlist operation before resuming")
    pid = str(UUID(saved["id"]))
    added = target / "added.json"
    if not added.exists():
        with added.open("x") as stream:
            json.dump(call("playlists-add-clips", id=pid, clip_ids=ids), stream)
    if set(json.loads(added.read_text()).get("added", [])) != set(ids):
        raise ValueError("Check playlist membership")
    import requests
    response = requests.get("https://studio-api.prod.suno.com/api/playlist/" + pid, timeout=25)
    response.raise_for_status()
    rows = []
    for i, member in enumerate(response.json()["playlist_clips"], 1):
        clip = member.get("clip", member)
        cid = clip["id"]
        if (cid not in tracks or clip["title"] != pair["title"] or
                abs(clip["metadata"]["duration"] - tracks[cid]) > .1):
            raise ValueError("Public playlist differs from the generated clips")
        rows.append(dict(n=i, id=cid, title=clip["title"], duration=tracks[cid]))
    if sorted(row["id"] for row in rows) != sorted(ids):
        raise ValueError("Public track listing is incomplete")
    order = target / "order.json"
    if order.exists() and json.loads(order.read_text()) != rows:
        raise ValueError("Public playlist changed order")
    write(order, rows)
    url = "https://suno.com/playlist/" + pid
    print("Original practice bands", url, flush=True)
    subprocess.run([str(HOME / "audio/bin/yardbird-check-export"), str(order), str(target / "audio"),
                    "--out", str(target / "files.json"), "--playlist", url,
                    "--downloader", cli, "--downloader-python", python], check=True)
    return target
