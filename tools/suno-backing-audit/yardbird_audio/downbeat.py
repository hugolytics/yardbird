"""Challenge a proposed 4/4 bar map against a recording, without assuming its start."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.ndimage import gaussian_filter1d

from .audit import parse_chord, profiles


def attacks(path):
    # Positive spectral differences across the upper spectrum pick out e.g.
    # cymbals and rim clicks. These locate the pulse but cannot number beats.
    sr, hop = 12000, 120
    data = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path),
                                    "-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"])
    signal = np.frombuffer(data, dtype="<f4")
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(signal, 240), 480)[::hop]
    window = np.hanning(480)
    spectrum = np.concatenate([
        np.abs(np.fft.rfft(chunk * window, axis=1)[:, 40:220]).astype("f")
        for chunk in np.array_split(frames, len(frames) // 1024 + 1)
    ])
    flux = np.maximum(0, np.diff(np.log1p(40*spectrum), axis=0)).mean(axis=1)
    smooth = gaussian_filter1d(flux, 2)
    return np.arange(len(flux)) * hop / sr, np.clip(smooth / max(.001, np.percentile(smooth, 96)), 0, 1)


def changes(grid, chart):
    events = []
    for i, (start, end) in enumerate(zip(grid, grid[1:])):
        symbols = chart[i % len(chart)].split()
        if len(symbols) not in (1, 2):
            raise ValueError("Supply one chord per bar or two equal halves.")
        for j, symbol in enumerate(symbols):
            root, intervals = parse_chord(symbol)
            duration = (end - start) / len(symbols)
            events.append((i, start + j*duration, duration, root, (root+np.array(intervals)) % 12))
    return events


def evidence(offsets, events, features):
    times, (low, high), duration = features
    score = np.zeros((len(events), len(offsets)))
    for i, (_, start, length, root, tones) in enumerate(events):
        t = start + offsets
        def at(series, delta):
            return np.interp(t+delta, times, series, left=0, right=0)
        # Compare actual root entrances, not just how long a pitch rings.
        onset = (at(low[root], .11) + at(low[root], .21)) / 2
        rise = onset - at(low[root], -.16)
        harmony = high[tones].sum(axis=0)
        sustained = sum(at(harmony, x*length) for x in (.16, .45, .79))/3
        score[i] = .45*onset + .25*rise + .30*sustained
        score[i, (t < -.06) | (t+length > duration+.06)] = np.nan

    # Count missing edges against the candidate when scanning intros.
    # In local phase comparisons, ignore a single missing edge instead.
    return score


def pulse_scores(offsets, bars, pulse):
    tick, attack = pulse
    beats = (bars[:-1,None]+np.diff(bars)[:,None]*np.arange(4)/4).ravel()
    return np.mean([np.interp(b+offsets, tick, attack, left=0, right=0) for b in beats], axis=0)


def counted_start(bars, pulse):
    # A two-bar "one, three | one, two, three, (four)" stick count can
    # anchor a walking line that hits the root on two instead of one.
    # Require quiet gaps, a separate entrance and a continuous fixed clock.
    beat = np.median(np.diff(bars))/4
    if bars[0] < 8*beat or np.max(np.abs(bars-bars[0]-np.arange(len(bars))*4*beat)) > .10*beat:
        return None
    t, attack = pulse
    def peak(at):
        return np.maximum.reduce([np.interp(at+delta*beat, t, attack, left=0, right=0)
                                  for delta in (-.16, -.08, 0, .08, .16)])
    ticks = bars[0]+beat*np.array([-8,-6,-4,-3,-2,0])
    gaps = bars[0]+beat*np.r_[-7,-5,np.arange(-7.5,0,1)]
    if (peak(ticks).min() < .72 or peak(gaps).max() > .25
            or np.max(attack[t < ticks[0]-.4*beat], initial=0) > .25):
        return None
    strength = peak(bars[:-1,None]+beat*np.arange(4))
    if strength.mean(axis=1).min() < .45 or strength.mean() < .70:
        return None
    return dict(first_tick=round(float(ticks[0]),3), mean_attack=round(float(strength.mean()),3))


def inspect(grid, chart, features, pulse, intro_seconds=40):
    bars = np.asarray(grid, dtype=float)
    if (not chart or len(bars) < 5 or not np.isfinite(bars).all() or bars[0] < 0
            or np.min(np.diff(bars)) < .9 or not np.isfinite(intro_seconds) or intro_seconds < 0):
        raise ValueError("Provide four or more increasing 4/4 bars and a concert chart.")
    events = changes(bars, chart)
    beat = np.median(np.diff(bars))/4
    # Search from file start, regardless of the nominated cue. Use an opening
    # phrase long enough to disambiguate e.g. four + four suspended chords.
    count = min(16, len(bars)-1)
    opening = [e for e in events if e[0] < count]
    limit = min(features[2]-(bars[count]-bars[0])+.06, bars[0]+intro_seconds)
    if limit < 0:
        raise ValueError("Opening phrase is longer than the recording.")
    starts = np.arange(0, limit+.001, .01)
    offsets = starts-bars[0]
    fit = np.nan_to_num(evidence(offsets, opening, features)).mean(axis=0)
    rank = fit + .20*pulse_scores(offsets, bars[:count+1], pulse)
    # Equivalent repetitions are possible. Prefer the earliest close match.
    peaks = np.flatnonzero((rank >= np.r_[-1,rank[:-1]]) & (rank >= np.r_[rank[1:],-1]))
    best = int(rank.argmax())
    # A louder later chorus need not be the first entrance. Only collapse
    # candidates separated by whole chart cycles with equally strong roots.
    cycle = (bars[len(chart)] - bars[0]) if len(chart) < len(bars) else None
    if cycle:
        for i in peaks:
            distance = (starts[best] - starts[i]) / cycle
            if (round(distance) >= 1 and abs(distance-round(distance))*cycle < .12*beat
                    and rank[i] >= .94*rank[best] and fit[i] >= .60):
                best = int(i)
                break

    # Challenge the proposed phase in both directions. Also try neighbouring
    # bars and half beats, so a syncopated pulse cannot win on clicks alone.
    offsets = np.arange(-4, 4.001, .5)*beat
    scores = evidence(offsets, events, features)
    rhythm = np.array([pulse_scores(offsets,bars[i:i+2],pulse)
                       for i in range(len(bars)-1)])
    indices = np.array([e[0] for e in events])
    count_in = counted_start(bars, pulse)
    def section(a, b):
        take = scores[(indices >= a) & (indices < b)]
        available = np.isfinite(take).sum(axis=0)
        quality = np.nansum(take,axis=0)/np.maximum(1,available)
        quality[available < .72*len(take)] = -1
        ranked = quality+.16*rhythm[a:b].mean(axis=0)
        zero = len(offsets)//2
        runner = max((i for i in range(len(ranked)) if i!=zero),key=ranked.__getitem__)
        margin = ranked[zero]-ranked[runner]
        phase_margin = ranked[zero]-max(ranked[1:zero].max(),ranked[zero+1:-1].max())
        roots = {e[3] for e in events if a <= e[0] < b}
        if available[zero] < len(take):
            decision = "mismatch"
        elif len(roots) == 1 and count_in:
            # A repeated accent cannot establish a different bar number.
            # Preserve the competing offsets for review. Never auto-pass.
            decision = "ambiguous"
        elif margin < -.035:
            decision = "mismatch"
        elif len(roots) < 2 or margin < .025 or quality[zero] < .32:
            decision = "ambiguous"
        else:
            decision = "supported"
        return dict(first=a+1, last=b, decision=decision,
                    strongest_alternative_beats=round(float(offsets[runner]/beat),2),
                    margin=round(float(margin),4), phase_margin=round(float(phase_margin),4),
                    by_beat={str(round(float(x/beat),1)):round(float(v),4)
                             for x,v in zip(offsets,ranked)})
    n = len(bars)-1
    whole = section(0,n)
    windows = [section(a,min(a+8,n)) for a in range(0,n,8)]
    # On a single-chord bridge, the pulse may be clear even when there is
    # no way to number the bars in isolation. Challenge both transitions.
    for w in windows:
        a, b = w["first"]-1, w["last"]
        if w["decision"] != "ambiguous" or w["phase_margin"] < .05 or a < 4 or b+4 > n:
            continue
        left = section(a-4,a+4)
        right = section(b-4,b+4)
        if left["decision"] == right["decision"] == "supported":
            w.update(decision="supported by boundaries", entry_margin=left["margin"],
                     exit_margin=right["margin"])
    status = whole["decision"]
    if any(w["decision"] == "mismatch" for w in windows):
        status = "mismatch"
    elif status == "supported" and any(w["decision"] == "ambiguous" for w in windows):
        status = "ambiguous"
    suggested = round(float(starts[best]), 3)
    proposed = float(bars[0])
    if status == "supported" and abs(suggested-proposed) > .20*beat:
        status = "review start"
    # A single displaced bar line can disappear into a strong eight-bar mean.
    # Report the two adjacent durations and each initial bass independently.
    bar_lengths = np.diff(bars)
    individual = []
    for i, length in enumerate(bar_lengths):
        local = np.median(bar_lengths[max(0,i-4):i+5])
        deviation = 4*(length/local-1)
        individual.append(dict(bar=i+1, start=float(bars[i]), beats_off=round(float(deviation),3),
                               unusual_length=bool(abs(deviation) > .35), attacks=[]))
    t, (bass, _), _ = features
    for i, start, _, root, _ in events:
        ix = (t >= start+.06) & (t < start+.29)
        energy = bass[:,ix].mean(axis=1) if ix.any() else np.zeros(12)
        actual = int(energy.argmax()) if energy.max() > 0 else None
        individual[i]["attacks"].append(dict(expected_pc=root, observed_pc=actual, time=float(start)))
    review = [r["bar"] for r in individual if r["unusual_length"] or
              any(a["expected_pc"] != a["observed_pc"] for a in r["attacks"])]
    if review and status == "supported":
        status = "review bars"
    return dict(decision=status, proposed_start=proposed, candidate_start=suggested,
                bars=individual, review_bars=review,
                scanned_to=round(float(limit),3), beat_seconds=round(float(beat),5),
                opening_candidates=[dict(start=round(float(starts[k]),3),score=round(float(rank[k]),4))
                                    for k in sorted(peaks,key=rank.__getitem__,reverse=True)[:5]],
                whole=whole, windows=windows, count_in=count_in)


def check(path, spec):
    result = inspect(spec["bar_times"], spec["concert_chords"], profiles(path),
                     attacks(path), spec.get("intro_seconds",40))
    return dict(audio=path.name,sha256=hashlib.sha256(path.read_bytes()).hexdigest(), **result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("audio",type=Path)
    parser.add_argument("spec",type=Path)
    parser.add_argument("--out",required=True,type=Path)
    args = parser.parse_args()
    result = check(args.audio, json.loads(args.spec.read_text()))
    args.out.write_text(json.dumps(result,indent=2)+"\n")
    print(result["decision"], "proposed",result["proposed_start"],"candidate",result["candidate_start"])
    if result["decision"] != "supported":
        # Distinguish a completed review from a failed analysis or bad input.
        raise SystemExit(3)


if __name__ == "__main__":
    main()
