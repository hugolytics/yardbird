"""Direct Suno via the user's Codex host. Use the local sharing policy for original backing exports."""
import argparse
from contextlib import contextmanager
import hashlib
import itertools
import json
import math
from pathlib import Path
import re
import subprocess
from urllib.parse import urlparse

from music import write

ENDPOINT = "https://api.suno.com/mcp"


def connection():
    config = subprocess.run(["codex", "mcp", "list", "--json"], capture_output=True,
                            timeout=20, check=True)
    names = [s["name"] for s in json.loads(config.stdout)
             if s.get("enabled") and s["transport"].get("url") == ENDPOINT]
    if len(names) != 1:
        raise RuntimeError("Need one direct Suno connection. Check studio doctor.")
    return names[0]


@contextmanager
def session():
    name = connection()
    with subprocess.Popen(["codex", "app-server"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, text=True) as host:
        serial = itertools.count()
        def send(method, params, notify=False):
            index = next(serial)
            data = dict(method=method, params=params)
            if not notify:
                data["id"] = index
            print(json.dumps(data), file=host.stdin, flush=True)
            if notify:
                return
            for line in host.stdout:
                message = json.loads(line)
                if message.get("id") != index or "method" in message:
                    continue
                if "error" in message:
                    raise RuntimeError("Codex request failed for " + method)
                return message["result"]
            raise RuntimeError("Codex host closed during " + method)

        try:
            send("initialize", dict(clientInfo=dict(name="yardbird", version="1.0.0"),
                                    capabilities=dict(experimentalApi=True)))
            send("initialized", {}, notify=True)
            cursor = None
            while True:
                page = send("mcpServerStatus/list", {"cursor": cursor} if cursor else {})
                server = next((s for s in page["data"] if s["name"] == name), None)
                cursor = page.get("nextCursor")
                if server or not cursor:
                    break
            if not server or "account-me" not in server["tools"]:
                raise RuntimeError("Sign in with studio connect-suno and retry.")
            thread = send("thread/start", dict(ephemeral=True, cwd=str(Path.cwd()), sandbox="read-only"))
            def call(tool, **params):
                if tool not in server["tools"]:
                    raise RuntimeError("Provider does not advertise " + tool)
                result = send("mcpServer/tool/call", dict(threadId=thread["thread"]["id"],
                              server=name, tool=tool, arguments=params))
                if result.get("isError"):
                    raise RuntimeError("Suno failed " + tool + ". Check provider status before retrying.")
                return result.get("structuredContent") or json.loads(result["content"][0]["text"])
            yield call
        finally:
            host.terminate()
            try:
                host.wait(5)
            except subprocess.TimeoutExpired:
                host.kill()


def account(call):
    handle = call("account-me")["handle"]
    usage = call("account-usage")
    data = usage["suno_account"]
    summary = dict(handle=handle, plan=data["plan"]["name"], credits=data["credits_remaining"],
                   downloads=data["download_credits_remaining"], models=usage.get("allowed_models"))
    print(json.dumps(summary), flush=True)
    return summary


def upload(call, midi):
    import requests
    form = call("midi-upload-create")
    url = urlparse(form["upload_url"])
    if url.scheme != "https" or not (url.hostname or "").endswith((".suno.com", ".suno.ai", ".amazonaws.com", ".googleapis.com")):
        raise ValueError("Check the provider upload destination.")
    try:
        response = requests.post(form["upload_url"], data=form["upload_fields"],
            files={"file": ("concert.mid", midi, "audio/midi")}, timeout=60, allow_redirects=False)
    except requests.RequestException:
        raise RuntimeError("Guide upload failed") from None
    if response.status_code not in (200, 201, 204):
        raise RuntimeError(f"Guide upload failed ({response.status_code})")
    return call("midi-upload-complete", id=form["midi_upload_id"])["midi_upload_id"]


def prepare(folder, title, model):
    spec = json.loads((folder/"suno.json").read_text())
    midi = (folder/"concert.mid").read_bytes()
    if not midi.startswith(b"MThd") or len(midi) > 256000:
        raise ValueError("Use a concert MIDI guide under 256 KB")
    amount = spec.get("variationPercent", 35)
    variety = spec.get("variety", 1)
    if not 0 < amount <= 100 or type(variety) is not int or not 1 <= variety <= 4:
        raise ValueError("Provide positive variationPercent up to 100 and integer variety 1–4")
    changes = spec.get("concertBars") or spec["chords"]
    description = (f'{spec["styles"]} Preserve {spec["cycles"]} complete cycles in order at '
                   f'{spec.get("tempoBpm") or spec["bpm"]} BPM. Each bar: {" | ".join(changes)}. '
                   f'Exclude: {spec["exclude"]}.')
    request = dict(description=description, instrumental=True, title=title, model=model,
                   duration=math.ceil(spec["targetSeconds"]), duration_strict=False,
                   controls=dict(weirdness=amount/100, variety=variety))
    return midi, request


def create(call, user, args, folder, midi, request):
    if user["handle"] != args.handle or user["plan"] != args.plan:
        raise ValueError("Account or plan changed. Verify the direct connection.")
    if user["credits"] <= 0:
        raise ValueError("No generation credits")
    key = hashlib.sha256(midi + json.dumps([user["handle"],request],sort_keys=True).encode()).hexdigest()
    receipt = folder/("pair-"+key[:16]+".json")
    if receipt.exists():
        raise FileExistsError("Request already submitted. Check " + receipt.name)
    found = call("library-search", query=args.title, limit=5)
    if any(isinstance(v,list) and v for v in found.values()):
        raise ValueError("A similar title exists. Inspect it before requesting another take.")
    with receipt.open("x") as f:
        json.dump(dict(state="submitting", before=user["credits"], key=key), f)
    upload_id = upload(call, midi)
    result = call("audio-create", **request, midi_upload_id=upload_id, idempotency_key="yb-"+key[:32])
    write(receipt,dict(before=user["credits"], key=key, model=args.model,
                       title=args.title, clip_ids=result["clip_ids"]))
    print(receipt)
    account(call)


def review(call, folder, clip):
    if not re.fullmatch(r"[a-zA-Z0-9_-]+", clip):
        raise ValueError("Invalid clip ID")
    spec = json.loads((folder/"suno.json").read_text())
    prefix = folder/clip
    analysis = call("audio-analysis", id=clip)
    write(prefix.with_suffix(".analysis.json"),analysis)
    job = prefix.with_suffix(".listening.json")
    if job.exists():
        result = json.loads(job.read_text())
        if result.get("status") == "processing":
            result = call("audio-listen-wait",id=result["id"])
    else:
        changes = " | ".join(spec.get("concertBars") or spec["chords"])
        question = ("Report actual downbeats, key, tempo, chord changes and competing leads with timestamps. "
                    "Where does the first mismatch occur? Are there complete uninterrupted cycles? "
                    "Flag uncertain chords. Expected chart in concert pitch: " + changes)
        result = call("audio-listen",id=clip,question=question)
    write(job,result)
    print(clip, analysis.get("duration_s"),analysis.get("key"),analysis.get("bpm"),result.get("status"),
          "Review evidence in",folder)


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action",required=True)
    sub.add_parser("account")
    gen = sub.add_parser("generate")
    gen.add_argument("folder",type=Path)
    gen.add_argument("--title",required=True)
    gen.add_argument("--model",required=True)
    gen.add_argument("--handle")
    gen.add_argument("--plan")
    gen.add_argument("--submit",action="store_true")
    export = sub.add_parser("export",help="Export original practice bands using the saved sharing choice")
    export.add_argument("folders", type=Path, nargs="+")
    check = sub.add_parser("review")
    check.add_argument("folder",type=Path)
    check.add_argument("clip")
    args = parser.parse_args(argv)
    if args.action == "generate":
        midi, request = prepare(args.folder,args.title,args.model)
        if not args.submit:
            print(json.dumps(request,indent=2))
            return
        if not args.handle or not args.plan:
            parser.error("--submit needs the verified --handle and --plan")
    with session() as call:
        user = account(call)
        if args.action == "generate":
            create(call,user,args,args.folder,midi,request)
        elif args.action == "review":
            review(call,args.folder,args.clip)
            from backing_export import settings, eligible, publish
            config = settings(user["handle"])
            if config and config.get("autoExportOriginalBackings") is True:
                spec = json.loads((args.folder / "suno.json").read_text())
                if spec.get("originalBackingSha256") and args.clip in eligible(args.folder,user["handle"],prepare)[1]:
                    print(publish(call,args.folder,user["handle"],prepare))
        elif args.action == "export":
            from backing_export import publish
            for folder in args.folders:
                print(publish(call,folder,user["handle"],prepare))
