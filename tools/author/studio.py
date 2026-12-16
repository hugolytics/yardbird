"""Agent operations. Every result gets a fresh private workspace, never an automatic upload."""
import argparse
import json
import logging
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
from urllib.parse import urlparse
from intake import DL, checkpoint, check_audio, fetch, youtube_url
from muscriptor import HOME, MODEL, TOOL, WEIGHT, digest
from setup_tools import env, SAX, SAX_HASH

env()
TYPES = ("audio", "stems", "sax", "scan")



def run(*cmd, **kwargs):
    return subprocess.run(cmd, check=True, **kwargs)


def workspace(label):
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", label):
        raise ValueError("Choose a fresh lowercase run ID, such as horn-1")
    path = HOME/"work"/label
    path.mkdir(parents=True, exist_ok=False)
    return path


def save(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False)+"\n")


def decode(source, audio, start, duration, channel):
    if start < 0 or duration <= 0 or not math.isfinite(start+duration):
        raise ValueError("Invalid source interval")
    args = ["ffmpeg", "-v", "error", "-nostdin", "-i", source, "-ss", str(start), "-t", str(duration), "-vn"]
    if channel == "stereo":
        args += ["-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le"]
    else:
        if channel != "mix":
            args += ["-af", "pan=mono|c0="+("c0" if channel == "left" else "c1")]
        args += ["-ar", "16000", "-ac", "1", "-c:a", "pcm_f32le"]
    run(*args, audio)
    import soundfile
    actual = soundfile.info(audio).duration
    if actual <= 0:
        raise ValueError("No audio in requested interval")
    return actual


def split(args, output):
    model = "htdemucs"
    flags = []
    if args.sax:
        model = SAX[:-3]
        if digest(HOME/"sax-model"/SAX) != SAX_HASH:
            raise ValueError("Unexpected sax model")
        flags = ["--repo", HOME/"sax-model"]
    code = ("import random,numpy,torch;random.seed(0);numpy.random.seed(0);torch.manual_seed(0);"
            "from demucs.separate import main;main()")
    run(HOME/("sax" if args.sax else "stems")/"bin/python", "-c", code, "-d", "cpu", "--shifts", "1",
        "--segment", "8" if args.sax else "7", "--float32", *flags, "-n", model, "-o", output, output/"source.wav")
    if not list((output/model/"source").glob("*.wav")):
        raise ValueError("No stems returned")
    return model


def transcribe(args, output):
    audio = output/"source.wav"
    if args.engine == "muscriptor":
        weight = HOME/"models"/WEIGHT
        if not TOOL.is_file() or not weight.is_file() or digest(weight) != MODEL:
            raise ValueError("Install the optional noncommercial preset with npm run setup -- --muscriptor")
        log = run(TOOL, "--size", "medium", "--threads", "2", "--device", "auto", "--weights", weight,
                  "--audio", audio, "--transcribe", env={**os.environ, "YARDBIRD_GROUP":args.group},
                  stdout=subprocess.PIPE, text=True).stdout
        (output/"reader.log").write_text(log)
        notes = []
        for line in log.splitlines():
            if line.startswith("YB\t"):
                _, on, off, midi, program, instrument = line.split("\t")
                notes.append(dict(on=float(on), off=float(off), midi=int(midi), program=int(program), instrument=instrument))
    else:
        if args.group != "all":
            raise ValueError("Instrument conditioning requires --engine muscriptor")
        logging.disable(logging.WARNING)
        from basic_pitch.inference import predict
        _, midi, events = predict(audio, minimum_note_length=80)
        midi.write(str(output/"draft.mid"))
        notes = [dict(on=float(on), off=float(off), midi=int(pitch), confidence=float(c))
                 for on, off, pitch, c, _ in events]
    if not notes:
        raise ValueError("No candidate notes. Check the interval or try an original channel.")
    save(output/"notes.json", sorted(notes, key=lambda n:n["on"]))
    print(len(notes), "candidate notes. Times are relative to source.wav.")


def main():
    import sys
    if sys.argv[1:2] == ["suno"]:
        import band
        return band.main(sys.argv[2:])
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("suno", help="Check direct account, prepare or submit a guide and review takes")
    sub.add_parser("find").add_argument("query")
    sub.add_parser("doctor")
    start = sub.add_parser("start", help="Save a private brief and download the selected YouTube take for local practice")
    start.add_argument("id")
    start.add_argument("brief")
    start.add_argument("--youtube")
    start.add_argument("--probe-only", action="store_true", help="Check formats without downloading audio")
    start.add_argument("--suno", action="store_true")
    resume = sub.add_parser("resume", help="Continue a saved brief, reusing verified audio")
    resume.add_argument("id")
    source_choice = resume.add_mutually_exclusive_group()
    source_choice.add_argument("--fetch", action="store_true", help="Resume the selected practice download")
    source_choice.add_argument("--file", type=Path, help="Use a supplied recording")
    for action in ("fetch", "take", "scan", "split", "transcribe", "analyze", "guide", "score", "reconcile", "audit"):
        cmd = sub.add_parser(action)
        cmd.add_argument("id")
        cmd.add_argument("source")
        if action in ("transcribe", "split"):
            cmd.add_argument("--start", type=float, default=0)
            cmd.add_argument("--seconds", type=float, required=True)
        if action == "transcribe":
            cmd.add_argument("--channel", choices=("left","right","mix"), default="mix")
            cmd.add_argument("--engine", choices=("basic","muscriptor"), default="basic")
            cmd.add_argument("--group", choices=("all","jazz","sax"), default="all")
        if action == "split":
            cmd.add_argument("--sax", action="store_true")
        if action == "audit":
            cmd.add_argument("chart", type=Path)
    args = parser.parse_args()
    action = args.action
    suno = os.environ.get("YARDBIRD_SUNO_STATUS", "Check the direct Suno connection in the agent.")
    if action in ("start", "resume"):
        if checkpoint(args, HOME, digest):
            print(suno)
        return
    if action == "doctor":
        for name in TYPES:
            if not (HOME/name/"bin/python").exists():
                raise RuntimeError(f"Missing {name} environment. Run npm run setup.")
        for tool in ("ffmpeg", "ffprobe", "yt-dlp", "yardbird-audit"):
            if not shutil.which(tool):
                raise RuntimeError("Missing "+tool)
        print("Local environments found. MuScriptor binary:", TOOL.exists())
        print(suno)
        return
    if action == "find":
        run(*DL, "--flat-playlist", "--print", "%(id)s | %(channel)s | %(title)s | %(duration_string)s",
            "--", "ytsearch5:"+args.query)
        return
    source = Path(args.source).resolve()
    if action == "fetch":
        youtube_url(args.source)
    elif action == "take":
        if args.source != "-":
            raise ValueError("Pipe an authorized download link on stdin using - as the source")
    elif not source.is_file():
        raise FileNotFoundError(source)
    output = workspace(args.id)
    print("Private output",output,flush=True)
    if action == "fetch":
        source = fetch(args.source, output)
    if action == "take":
        # Read an authorized export link from the agent without saving signed URLs in logs.
        import sys
        url = sys.stdin.readline().strip()
        if urlparse(url).scheme != "https" or not urlparse(url).hostname or not re.fullmatch(r'[^"\\\s]+', url):
            raise ValueError("Use the HTTPS export supplied by the provider")
        source = output/"take.audio"
        run("curl", "--fail", "--proto", "=https", "--silent", "--show-error", "--location",
            "--output", source, "--config", "-", input=('url = "' + url + '"\n').encode())
        save(output/"audio.json", check_audio(source))
    metadata = dict(action=action, source=source.name, sha256=digest(source))
    if action in ("transcribe","split"):
        channel = args.channel if action == "transcribe" else "stereo"
        actual = decode(source, output/"source.wav", args.start, args.seconds, channel)
        metadata.update(start=args.start, seconds=actual, channel=channel, draft=True)
        if action == "split":
            metadata["model"] = split(args, output)
        else:
            transcribe(args, output)
            metadata.update(engine=args.engine, group=args.group)
    elif action == "scan":
        if source.suffix.lower() not in (".png",".jpg",".jpeg",".pdf"):
            raise ValueError("Use a full page image or PDF")
        page = output/("page"+source.suffix.lower())
        shutil.copyfile(source, page)
        run(HOME/"scan/bin/homr", "--gpu", "no", "--no-title", page, cwd=output)
        if not list(output.rglob("*.musicxml")):
            raise ValueError("No notation recognized. Inspect the page.")
        metadata["draft"] = True
    elif action == "reconcile":
        from compare import reconcile
        reconcile(source, output)
    elif action == "audit":
        run("yardbird-audit", source, args.chart, "--out", output/"evidence.json")
    elif action not in ("fetch", "take"):
        import music
        getattr(music, action)(source, output)
    save(output/"source.json", metadata)


if __name__ == "__main__":
    main()
