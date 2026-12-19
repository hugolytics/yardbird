# Playing beyond the loop

Turn **Loop** off mid-phrase. The same performance keeps playing at the same position. Finish reading the exercise on the staff. At its end, follow the recording on a **written chord chart**. Tap a bar to move there or turn Loop back on to return to the exercise. The chart supplies harmony for improvising. It makes no claim about the next melody.

## Decide what the recording supports

Check the actual [delivery file](../skills/checking-suno-backings/SKILL.md#check-the-changes) for every take. Keep the requested concert chart and the observed performance in separate columns. Record each bar visit, its start and end, internal changes, bass attacks, distinguishing chord tones and evidence of space to answer. Mark uncertain intervals. Check the first departure **and the return** by ear. A good opening and ending cannot clear the middle.

| Evidence | What the player gets |
| --- | --- |
| The exercise matches in pitch, duration, feel and reply space | The original staff and a loop at that exact occurrence. |
| The band makes a verified substitution later | Keep the exercise intact. Chart the substitution and its return at their real times, transposed for the player. Add one audible cue for the change. |
| The change falls inside the written exercise | Find another complete matching occurrence or replace the take. A reharmonized exercise needs its own label, score and check. |
| The next passage is unresolved, contains a competing solo or cannot be represented | End the map at the last complete verified boundary before it. Offer a later verified section with its own cue and map. Never jump over a gap in one map. |

Keep the full file intact. If only the exercise is verified, limit the map to it and label it as phrase practice. Verify the stop in the player before offering it. Supply a separate verified take for open practice. Aim for 240 continuous playable seconds from the cue. A labeled exception from a longer take needs at least 120 verified seconds. Loop repeats and inaccessible tails contribute zero.

## Author a mapped take

For a straight bar map with one visit per printed bar, set `recordedScore.barFollowOnly` to true. Put one entry per performance in `spineBands[chapter].arrangements`. Set the default file, tempo, recorded bar starts, end and slide cue from the first entry. The example below is a short test fixture for a two-bar exercise.

```json
{
  "id": "space",
  "label": "Space",
  "title": "After the break",
  "file": "media/after-the-break.m4a",
  "tempo": 120,
  "first": 2,
  "times": [0.02, 2.01, 4.03, 6.01, 8.04, 10, 12, 14.05, 16.06, 18.05],
  "changes": ["Bm6", "C7", "Bm6", "C♯°7", "Bm6", "C♯ø7 F♯7", "Bm6", "C7", "Bm6"]
}
```

- **Entry.** `first` is one-based within this map. For a score of N bars, set `i = first - 1`. Require `changes.slice(i, i + N)` to match the written harmony and timing of every printed bar. Cue from `times[i]` to `times[i + N]`. Recheck every drill that starts on a different beat or bar. Here the exercise is C7 to Bm6 from 2.01 to 6.01 seconds.
- **Clock.** Use measured seconds on the actual file, one increasing downbeat per bar plus the final end. Require `times.length === changes.length + 1`. Include every verified repeat. Provide a separate map for each alternate, even at the same nominal tempo.
- **Chart.** Use the student's written symbols. Spaces divide a bar equally. The sixth bar switches at 11 seconds. For uneven divisions use a separately timed score or stop before that bar. Never round a late change to half a bar.

### Sharing a band

- **Different entrances.** Each arrangement has one `first` for the whole chapter. Compare each drill’s MusicXML measures to the mapped bars. If a second drill starts on Bm6 one bar later, give it a separate chapter with its own score, cue and arrangement (`first: 3` here). Changing only the slide cue leaves the arrangement on bar two.
- **Unequal takes.** Check switches within the exercise and after release. Test just beyond the shorter take’s last equivalent bar. If a switch wraps to another chord or jumps back to the exercise, limit the shared maps to equivalent verified bars and retest. Offer unmatched continuations separately. Recheck usable duration on the shortened maps.

## Hear the difference

In concert pitch the first chord of the exercise is E♭7. The upper notes G, B♭ and D♭ remain while the bass rises from E♭ to E after the phrase. Together they spell E°7. For E♭ alto the corresponding change is C7 to C♯°7. The later C♯ø7 has a different seventh. Keep both spellings and the return to C7.

Try this cue on alto. “Hold G as the bass moves. Next time, play C on the first pass and C♯ on the next. Resolve to B.”

## Test the release in the player

1. On the final slide, listen to **Band**, then **Both** from the same pickup. Check the guide entrance, middle, last change and two loop returns. Try **Notes** separately. Listen through the student's reply without the guide.
2. Turn Loop off mid-bar. Check that the clock continues without a restart or skip. The staff stays through the final rest. Outside the phrase the guide and note highlights end and the written chart follows the sounding chord. Check the first changed bass, a split chord, a later return and the last mapped boundary.
3. Tap a chart bar, return to the exercise, swipe to a related drill and switch takes mid-bar in both directions. Compare the musical bar and fractional beat using each take’s times. Test the released path on every performance and confirm playback stops before unverified audio.
4. Save the tested file hash, slide, take, cue, mapped range, heard differences and any unresolved bars privately. Record measurements separately from listening. Repeat after any replacement, edit or transcode.
