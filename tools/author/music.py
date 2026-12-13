"""Convert reviewed musical decisions into interchange files without assuming a jazz form."""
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


def guide(source, output):
    import pretty_midi as pm
    from yardbird_audio.audit import parse_chord
    spec = json.loads(source.read_text())
    bpm = spec["tempoBpm"]
    chart = spec["concertBars"]
    if spec["meter"]!="4/4" or not 25<=bpm<=360 or not chart or not spec["bandBrief"].strip():
        raise ValueError("This guide preset expects one concert chord per 4/4 bar and a band brief")
    song = pm.PrettyMIDI(initial_tempo=bpm)
    bass, keys, kit = pm.Instrument(32), pm.Instrument(0), pm.Instrument(0, is_drum=True)
    song.instruments = [bass, keys, kit]
    beat = 60/bpm
    cycles = math.ceil(240/(4*beat*len(chart)))
    swing = spec.get("feel","straight") == "swing"
    for i, symbol in enumerate(chart*cycles):
        root, intervals = parse_chord(symbol)
        start = i*4*beat
        def put(part, note, at, length, velocity):
            part.notes.append(pm.Note(velocity, note, start+at*beat, start+(at+length)*beat))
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
                                variationPercent=35, bpm=bpm, cycles=cycles, chords=chart,
                                targetSeconds=cycles*len(chart)*4*beat, status="guide only"))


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
    for item in spec["notes"]:
        a,b = position(item["on"]),position(item["off"])
        midi = item["midi"]-shift
        if a<cursor or b<=a or not isinstance(midi,int) or not 0<=midi<=127:
            raise ValueError(f"Review overlap, pitch or sub-sixteenth duration at {item['on']}")
        if a>cursor:
            part.append(note.Rest(quarterLength=a-cursor))
        part.append(note.Note(midi,quarterLength=b-a))
        cursor=b
    if cursor<(len(grid)-1)*beats:
        part.append(note.Rest(quarterLength=(len(grid)-1)*beats-cursor))
    path = output/"part.musicxml"
    part.write("musicxml",fp=path)
    xml = ET.parse(path)
    attrs = xml.find("./part/measure/attributes")
    transp = ET.SubElement(attrs,"transpose")
    octaves = math.trunc(shift/12)
    ET.SubElement(transp,"chromatic").text=str(shift-12*octaves)
    if octaves:
        ET.SubElement(transp,"octave-change").text=str(octaves)
    xml.write(path,encoding="utf-8",xml_declaration=True)
    write(output/"recorded-score.json",dict(score="media/part.musicxml",barFollowOnly=True,
          bars=[[i+1,at,beats,False] for i,at in enumerate(grid[:-1])],end=grid[-1]))
