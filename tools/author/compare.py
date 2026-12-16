"""Compare note readers on the same crop and keep the evidence for review."""
from pathlib import Path
import json
import math
from music import write


def spectral_support(path, channel):
    """Check notes against the chosen channel or its difference from the other side."""
    import numpy as np
    import soundfile as sf
    from scipy.signal import stft, resample_poly
    with sf.SoundFile(path) as audio:
        if audio.frames > audio.samplerate*240:
            raise ValueError("Check channels in sections of at most four minutes")
        data = audio.read(dtype="float32", always_2d=True)
        side = 0 if channel == "left" else -1
        signal = data[:, side]
        if channel == "difference":
            if data.shape[1] < 2:
                raise ValueError("Difference requires stereo")
            signal = data[:, -1] - data[:, 0]
        if channel not in ("left", "right", "difference"):
            raise ValueError("Expected left, right or difference")
        x = resample_poly(signal, 11025, audio.samplerate)
    # Use short chunks to limit scratch space for a full chorus.
    windows = []
    for pos in range(0,len(x),110250):
        chunk = x[pos:pos+110250]
        if len(chunk)<1320:
            continue
        _, t, z = stft(chunk,11025,nperseg=1320,noverlap=1210,nfft=4096)
        spectrum = abs(z)
        pitches = np.arange(36,91,.25)
        hz = 440*2**((pitches-69)/12)
        def layer(h):
            ix = np.rint(hz*h*4096/11025).astype(int)
            return np.sqrt(spectrum[ix.clip(0,2048)])*(ix[:,None]<2048)*h**-.25
        scores = sum(layer(h) for h in range(1,7)) - .6*sum(layer(h+.5) for h in range(1,5))
        windows.append(np.array([t+pos/11025,pitches[scores.argmax(axis=0)],scores.max(axis=0)]))
    if not windows:
        raise ValueError("Audio too short for comparison")
    times, pitch, strength = np.concatenate(windows,axis=1)
    floor = np.median(strength)*.4
    def support(event):
        a,b = np.searchsorted(times,[event["on"],event["off"]])
        evidence = (abs(pitch[a:b]-event["midi"]) < .65) & (strength[a:b]>floor)
        return round(float(evidence.mean()),3) if len(evidence) else 0
    return support


def reconcile(source, output):
    import numpy as np
    spec = json.loads(source.read_text())
    def read(name):
        return json.loads((source.parent/spec[name]).read_text())
    grid = spec["bar_times"]
    if len(grid)<2 or not all(math.isfinite(x) and x>=0 for x in grid) or any(
            b<=a for a,b in zip(grid,grid[1:])):
        raise ValueError("Expected absolute bar starts and final boundary in seconds")
    primary = sorted(read("primary"),key=lambda e:e["on"])
    secondary = read("comparison")
    check = [spectral_support(source.parent/x["audio"],x["channel"]) for x in spec.get("channels",[])]
    from music21.meter import TimeSignature
    size = int(TimeSignature(spec["meter"]).barDuration.quarterLength*4)
    if not size:
        raise ValueError("Meter too small for sixteenths")
    ticks = np.arange(len(grid))*size
    offset = spec["cropStart"]
    trace, kept, used = [], [], set()
    for e in primary:
        a,b = e["on"]+offset,e["off"]+offset
        if not grid[0]<=a<grid[-1] or b<=a:
            continue
        matches = [(min(m["off"],e["off"])-max(m["on"],e["on"]),i)
                   for i,m in enumerate(secondary) if i not in used and m["midi"]==e["midi"]]
        overlap, index = max(matches, default=(0,None))
        matched = overlap >= .015
        if matched:
            used.add(index)
        strengths = [f(e) for f in check]
        row = dict(on=a,off=b,midi=e["midi"],agrees=matched,support=strengths,
                   uncertain=not matched or bool(check and max(strengths)<.45))
        trace.append(row)
        start = round(float(np.interp(a,grid,ticks)))
        end = round(float(np.interp(b,grid,ticks)))
        if start>=ticks[-1] or (kept and start==kept[-1][0]):
            row["conflict"]="Same grid position or outside. Choose one line by ear."
            if kept:
                kept[-1][2]["uncertain"]=True
            continue
        kept.append((start,max(start+1,end),row))
    notes = []
    for i,(start,end,row) in enumerate(kept):
        end = min(end,kept[i+1][0] if i+1<len(kept) else ticks[-1])
        notes.append(dict(on=float(np.interp(start,ticks,grid)),off=float(np.interp(end,ticks,grid)),
                          midi=row["midi"],uncertain=row["uncertain"]))
    if not notes:
        raise ValueError("No attacks inside the supplied map. Check cropStart.")
    draft = {k:spec[k] for k in ("bar_times","instrument","meter","writtenToConcert","writtenFifths")}
    for k in ("writtenChords","clef","rehearsals"):
        if k in spec:
            draft[k]=spec[k]
    write(output/"draft.json",dict(**draft,notes=notes,reviewed=False))
    write(output/"evidence.json",dict(events=trace,secondary_only=[e for i,e in enumerate(secondary) if i not in used],
          comparison_origin=offset,agreements=len(used),reviewed=False))
    print(len(notes),"draft attacks;",len(used),"matching pitches. Inspect conflicts and unmatched notes.")
