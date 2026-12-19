"""Convert reviewed musical decisions into interchange files without assuming a jazz form."""
import hashlib
import json
import math
import xml.etree.ElementTree as ET


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False)+"\n")


def analyze(source, output):
    import librosa
    import numpy as np
    y, sr = librosa.load(source, sr=22050)
    speed, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
    times = librosa.frames_to_time(np.arange(chroma.shape[1]), sr=sr)
    pitches = []
    for a,b in zip(beats, beats[1:]):
        weights = chroma[:, (times >= a) & (times < b)].mean(axis=1)
        pitches.append([librosa.midi_to_note(60+int(i), octave=False) for i in weights.argsort()[::-1][:4]])
    write(output/"pulse.json", dict(tempo=float(np.asarray(speed).item()), beat_seconds=beats.tolist(),
                                   strongest_pitches_by_interval=pitches, reviewed=False))


def check_backing_plan(spec):
    """Check the teaching handoff before preparing a new concert guide."""
    from yardbird_audio.audit import parse_chord
    if spec.get("action") != "generate":
        raise ValueError("Only a generate plan needs a new guide")
    for field in ("goal","form","title","instrument","guide","bandBrief","exclude","check"):
        if not isinstance(spec.get(field),str) or not spec[field].strip():
            raise ValueError("Missing backing field: "+field)
    slides = spec.get("slides")
    if not isinstance(slides,list) or not slides or not all(isinstance(s,str) and s.strip() for s in slides):
        raise ValueError("Link the backing to the exercises using it")
    if spec.get("beatUnit") != 4 or spec.get("countInBars") != 0 or spec.get("feel") not in ("straight","swing","bossa"):
        raise ValueError("This preset uses quarter-note BPM, straight/swing/bossa and an external count-in")
    if not 240<=spec.get("targetSeconds",0)<=1800 or not 0<spec.get("variationPercent",0)<=100:
        raise ValueError("Supply 240–1800 seconds and positive variation up to 100 percent")
    shift = spec.get("writtenToConcert")
    concert, written = spec["concertBars"], spec.get("writtenBars")
    if type(shift) is not int or not isinstance(written,list) or len(written)!=len(concert):
        raise ValueError("Supply writtenToConcert and one written chord per concert bar")
    pairs = [(spec.get("concertKey",""),spec.get("writtenKey","")),*zip(concert,written)]
    for i,(actual,part) in enumerate(pairs):
        root,quality = parse_chord(actual)
        note,kind = parse_chord(part)
        if root!=(note+shift)%12 or kind!=quality:
            raise ValueError("Written and concert harmony disagree at "+("bar "+str(i) if i else "the key"))
    loop = spec.get("loopBars")
    if not isinstance(loop,list) or len(loop)!=2 or not all(type(n) is int for n in loop) or not 1<=loop[0]<=loop[1]<=len(concert):
        raise ValueError("Give inclusive loop boundaries in this chart")
    calls, replies = spec.get("callBars"),spec.get("replyBars")
    for turns in (calls,replies):
        if not isinstance(turns,list) or not all(type(n) is int and loop[0]<=n<=loop[1] for n in turns):
            raise ValueError("List call and reply bars inside the loop, or use empty lists")
    if bool(calls)!=bool(replies) or set(calls).intersection(replies):
        raise ValueError("Assign separate bars to the caller and player")


def guide(source, output):
    import pretty_midi as pm
    from yardbird_audio.audit import parse_chord
    spec = json.loads(source.read_text())
    if "action" in spec or "writtenBars" in spec:
        check_backing_plan(spec)
    bpm = spec["tempoBpm"]
    chart = spec["concertBars"]
    if spec["meter"]!="4/4" or not 25<=bpm<=360 or not chart or not spec["bandBrief"].strip():
        raise ValueError("This guide preset expects one concert chord per 4/4 bar and a band brief")
    song = pm.PrettyMIDI(initial_tempo=bpm)
    bass, keys, kit = pm.Instrument(32), pm.Instrument(0), pm.Instrument(0, is_drum=True)
    bossa = spec.get("feel") == "bossa"
    if bossa:
        keys.program = 24
        bass.name, keys.name, kit.name = "Upright", "Nylon", "Cross-stick"
    song.instruments = [bass, keys, kit]
    beat = 60/bpm
    cycles = math.ceil(spec.get("targetSeconds",240)/(4*beat*len(chart)))
    swing = spec.get("feel","straight") == "swing"
    for i, symbol in enumerate(chart*cycles):
        root, intervals = parse_chord(symbol)
        start = i*4*beat
        def put(part, note, at, length, velocity):
            part.notes.append(pm.Note(velocity, note, start+at*beat, start+(at+length)*beat))
        if bossa:
            low = 24+root if root>=5 else 36+root
            for t,p in [(0,low),(2,low+intervals[2])]:
                put(bass,p,t,1.3,82 if t==0 else 76)
                if i%4!=1 and i+1<len(chart)*cycles:
                    put(bass,p,t+1.5,.36,52)
                put(kit,36,t,.17,63)
                put(kit,36,t+1.5,.12,37)
            for j in range(8):
                put(kit,42,j/2,.12,48 if not j%2 else 29)
            voicing = sorted(48+(root+x)%12 for x in intervals)
            for t in ([0,1.5,3] if i%2==0 else [1,2.5]):
                put(kit,37,t,.16,60)
                for k,p in enumerate(voicing):
                    put(keys,p,t+.009*k,.4 if t else .82,59-k)
            continue
        for j in range(4):
            put(bass, 36+root+[0,intervals[1],intervals[2],intervals[-1]][j], j, .91, 77)
            put(kit, 51, j, .14, 70)
            if j%2:
                put(kit, 44, j, .13, 69)
                put(kit, 51, j+(2/3 if swing else .5), .12, 49)
        for t in (0, 2+(2/3 if swing else .5)):
            for interval in intervals[1:]:
                put(keys, 48+root+interval, t, .45, 54)
    song.write(str(output/"concert.mid"))
    write(output/"suno.json",dict(styles=spec["bandBrief"], exclude=spec.get("exclude","lead solo, vocals"),
                                variationPercent=spec.get("variationPercent",35), variety=spec.get("variety",1), bpm=bpm, cycles=cycles, chords=chart,
                                targetSeconds=cycles*len(chart)*4*beat, status="guide only",
                                originalBackingSha256=hashlib.sha256((output/"concert.mid").read_bytes()).hexdigest()))


def score(source, output):
    """Engrave a reviewed monophonic edit using explicit bar boundaries in source seconds."""
    from music21 import stream, note, meter, clef, key
    spec = json.loads(source.read_text())
    grid = spec["bar_times"]
    shift = spec["writtenToConcert"]
    part = stream.Part()
    part.partName = spec["instrument"]
    signature = meter.TimeSignature(spec["meter"])
    beats = float(signature.barDuration.quarterLength)
    if len(grid)<2 or not all(math.isfinite(x) and x>=0 for x in grid) or any(b<=a for a,b in zip(grid,grid[1:])):
        raise ValueError("Supply the measured bar grid and final boundary")
    if not isinstance(shift,int) or not spec["notes"]:
        raise ValueError("Specify a signed interval and at least one note")
    def position(t):
        for i,(a,b) in enumerate(zip(grid,grid[1:])):
            if a<=t<=b:
                return round((i+(t-a)/(b-a))*beats*4)/4
        raise ValueError(f"Outside the measured bars: {t}")
    part.insert(0,signature)
    part.insert(0,key.KeySignature(spec["writtenFifths"]))
    part.insert(0,clef.clefFromString(spec.get("clef","treble")))
    cursor = 0
    chord_symbols = spec.get("writtenChords", [])
    if chord_symbols and len(chord_symbols)!=len(grid)-1:
        raise ValueError("Provide one written chord per bar")
    for item in spec["notes"]:
        a,b = position(item["on"]),position(item["off"])
        midi = item["midi"]-shift
        if a<cursor or b<=a or not isinstance(midi,int) or not 0<=midi<=127:
            raise ValueError(f"Review overlap, pitch or sub-sixteenth duration at {item['on']}")
        if a>cursor:
            part.append(note.Rest(quarterLength=a-cursor))
        event = note.Note(midi,quarterLength=b-a)
        if item.get("uncertain"):
            event.style.color = "#A44C10"
            event.noteheadParenthesis = True
        if item.get("accent"):
            from music21.articulations import Accent
            event.articulations.append(Accent())
        part.append(event)
        cursor=b
    if cursor<(len(grid)-1)*beats:
        part.append(note.Rest(quarterLength=(len(grid)-1)*beats-cursor))
    path = output/"part.musicxml"
    part.write("musicxml",fp=path)
    xml = ET.parse(path)
    measures = xml.findall("./part/measure")
    if len(measures)!=len(grid)-1:
        raise ValueError("Score and timing map disagree")
    for i,bar in enumerate(measures):
        where = list(bar).index(bar.find("note"))
        if chord_symbols:
            import re
            from music21.harmony import ChordSymbol
            symbol = re.sub(r"^([A-G])b",r"\1-",chord_symbols[i])
            chord = ChordSymbol(symbol)
            h = ET.Element("harmony")
            root = ET.SubElement(h,"root")
            ET.SubElement(root,"root-step").text = chord.root().step
            if chord.root().alter:
                ET.SubElement(root,"root-alter").text = str(int(chord.root().alter))
            suffix = symbol[len(chord.root().name):]
            # ChordSymbol normalizes m7b5 to a minor seventh with an altered
            # fifth. Our compact XML does not export degree modifications.
            kind = "half-diminished" if suffix=="m7b5" else chord.chordKind
            ET.SubElement(h,"kind",text=chord.chordKindStr or suffix).text=kind
            bar.insert(where,h)
        mark = spec.get("rehearsals",{}).get(str(i+1))
        if mark:
            direction = ET.Element("direction",placement="above")
            ET.SubElement(ET.SubElement(direction,"direction-type"),"rehearsal").text=mark
            bar.insert(where,direction)
    attrs = xml.find("./part/measure/attributes")
    transp = ET.SubElement(attrs,"transpose")
    octaves = math.trunc(shift/12)
    ET.SubElement(transp,"chromatic").text=str(shift-12*octaves)
    if octaves:
        ET.SubElement(transp,"octave-change").text=str(octaves)
    xml.write(path,encoding="utf-8",xml_declaration=True)
    write(output/"recorded-score.json",dict(score="media/part.musicxml",barFollowOnly=True,
          bars=[[i+1,at,beats,False] for i,at in enumerate(grid[:-1])],end=grid[-1]))
