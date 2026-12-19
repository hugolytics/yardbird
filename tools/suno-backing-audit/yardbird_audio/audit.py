"""Measure bass and chord-tone evidence on the recording's own bar boundaries."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

import librosa
import numpy as np

NAMES = "C Db D Eb E F Gb G Ab A Bb B".split()
QUALITY = {"": (0, 4, 7), "m": (0, 3, 7), "6": (0, 4, 7, 9), "m6": (0, 3, 7, 9),
           "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "maj7": (0, 4, 7, 11),
           "sus4": (0, 5, 7), "7b9": (0, 4, 7, 10, 1), "m7b5": (0, 3, 6, 10),
           "7sus4": (0, 5, 7, 10), "7#11": (0, 4, 7, 10, 6), "7#9": (0, 4, 7, 10, 3),
           "dim7": (0, 3, 6, 9), "7b13": (0, 4, 7, 10, 8)}
ROOTS = dict(zip("CDEFGAB", (0, 2, 4, 5, 7, 9, 11)))


def parse_chord(symbol):
    m = re.fullmatch(r"([A-G])([b#]?)(.*)", symbol.replace("♭", "b").replace("♯", "#"))
    if not m or m[3] not in QUALITY:
        raise ValueError(f"Unsupported concert chord {symbol!r}")
    return (ROOTS[m[1]] + {"b": -1, "#": 1, "": 0}[m[2]]) % 12, QUALITY[m[3]]


def profiles(path):
    rate, hop = 11025, 512
    pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-vn",
                                   "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"])
    y = np.frombuffer(pcm, dtype="<f4")
    pitches, magnitudes = librosa.piptrack(y=y, sr=rate, n_fft=4096, hop_length=hop,
                                          fmin=40, fmax=1750, threshold=.045)
    frames = np.arange(pitches.shape[1])
    bands = []
    for lo, hi in [(40, 165), (145, 1750)]:
        rows, cols = np.nonzero((pitches >= lo) & (pitches < hi))
        midi = librosa.hz_to_midi(pitches[rows, cols])
        chroma = np.zeros((12, len(frames)))
        weight = magnitudes[rows, cols] ** .8 * np.cos(np.pi * (midi - midi.round())) ** 2
        np.add.at(chroma, (midi.round().astype(int) % 12, cols), weight)
        chroma /= np.maximum(chroma.sum(axis=0), 1e-8)
        bands.append(chroma)
    return frames * hop / rate, bands, len(y) / rate


def measure(path, grid, chart, first_bar=1):
    if not chart or not all(isinstance(s, str) for s in chart):
        raise ValueError("Provide at least one concert chord.")
    chords = [parse_chord(c) for c in chart]
    grid = np.asarray(grid, dtype=float)
    if len(grid) < 2 or not np.isfinite(grid).all() or grid[0] < 0 or np.any(np.diff(grid) <= 0):
        raise ValueError("Bar boundaries must increase and include the final end.")
    if not 1 <= first_bar < len(grid):
        raise ValueError("First bar falls outside the recording map.")
    t, bands, duration = profiles(path)
    if grid[-1] > duration + .06:
        raise ValueError("Bar grid extends beyond decoded recording.")
    rows = []
    for i in range(first_bar - 1, len(grid) - 1):
        a,b = grid[i:i+2]
        frame = (t >= a+.05) & (t < b-.04)
        if not frame.any():
            raise ValueError("Bar too short for transcription.")
        bass, upper = [v[:,frame].mean(axis=1) for v in bands]
        ix = (i-first_bar+1) % len(chords)
        root, intervals = chords[ix]
        heard = int(np.argmax(bass))
        # A walking bass often spends more energy on a third than the root.
        # Keep the whole interval and the initial attack as independent evidence.
        attack = frame & (t >= a+.06) & (t < min(b, a+.29))
        onset = bands[0][:,attack].mean(axis=1) if attack.any() else None
        first = int(onset.argmax()) if onset is not None and onset.max()>0 else None
        tones = (root + np.asarray(intervals)) % 12
        third = (root + intervals[1]) % 12
        competing = (root + (3 if intervals[1] == 4 else 4)) % 12
        strength = float(upper[third] - upper[competing])
        rows.append(dict(bar=i+1,start=round(a,4),end=round(b,4),expected=chart[ix],
                         bass=NAMES[heard],root_agrees=heard==root,
                         onset_bass=NAMES[first] if first is not None else None,
                         onset_root_agrees=first==root,
                         root_share=round(float(bass[root]),3),
                         chord_tone_share=round(float(upper[tones].sum()),3),
                         third_margin=round(strength,3),
                         upper_pc=np.round(upper,3).tolist(),bass_pc=np.round(bass,3).tolist()))
    return dict(audio=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                duration=round(duration,3),concert_chart=chart,first_bar=first_bar,
                root_hits=sum(r["root_agrees"] for r in rows),
                onset_root_hits=sum(r["onset_root_agrees"] for r in rows),bars=rows)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("audio",type=Path)
    parser.add_argument("spec",type=Path,help="JSON containing bar_times, concert_chords and optional first_bar (1-based)")
    parser.add_argument("--out",required=True,type=Path)
    args = parser.parse_args(argv)
    spec = json.loads(args.spec.read_text())
    report = measure(args.audio,spec["bar_times"],spec["concert_chords"],spec.get("first_bar",1))
    args.out.write_text(json.dumps(report,indent=2)+"\n")
    print(f"{report['onset_root_hits']}/{len(report['bars'])} initial bass pitches match the chart roots.")
    print(f"{report['root_hits']}/{len(report['bars'])} top bass notes match the expected roots. Review inversions, thirds, colour tones and repeat seams by ear.")


if __name__ == "__main__":
    main()
