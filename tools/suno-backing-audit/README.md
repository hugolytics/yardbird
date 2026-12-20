# Check a lesson backing

Install FFmpeg and Python 3.11 or later, then run `python -m pip install .` here. Keep recordings, library exports and measurement reports in your private lesson directory.

1. Export your lesson recordings. For a numbered public playlist download, save its order at the same time. Run `yardbird-check-export order.json audio/ --out files.json` to match clip IDs to decoded files and hashes. The order file is an array of objects with `n` (one-based), `id`, `title`, and `duration` in seconds. Include `filename` to check an exact name. For a personal library export, [epem/suno-downloader](https://github.com/epem/suno-downloader) can save authorized MP3 URLs with metadata.
2. Write the concert-pitch changes and the actual recording boundaries in seconds. Include the last end time. Use additional boundaries for chords that change mid-bar.

   ```json
   {"concert_chords":["Gm","D7"],"bar_times":[0.18,2.1,4.02,5.94,7.86]}
   ```

3. Run `yardbird-audit take.m4a chart.json --out bars.json`. Read each row alongside the recording. The bass can play a fifth, and lead notes can obscure chord voicings. The report supplies pitch evidence. The lesson author chooses and auditions each practice passage.

To fetch and verify in one command, pass `--playlist URL --downloader /path/to/suno_dl.py --downloader-python /path/to/its/venv/bin/python` to `yardbird-check-export` with an empty output directory.

The [authoring skill](../../skills/checking-suno-backings/SKILL.md) covers remakes, written transpositions, repeat timing and optional sax layers.

## Check where one falls

For a 4/4 take, run `python -m yardbird_audio.downbeat take.m4a map.json --out downbeats.json` in the audio environment. Use the actual bar boundaries from the player, including the end. Give one concert symbol per bar or two space-separated symbols for a split on beat three. This differs from the event boundaries used by `yardbird-audit`.

```json
{"bar_times":[1.25,3.75,6.25,8.75,11.25],"concert_chords":["Gm7 C7","Fmaj7","D7","Gm7"],"intro_seconds":40}
```

The checker scans from the start of the file through the proposed entrance plus the search allowance, subject to available audio. It tries the opening phrase at 10 ms intervals, using bass entrances, changes of root, upper chord tones and high-frequency attacks. It tests the whole passage and eight-bar sections up to one bar early or late in half-beat steps. It reports unusual bar lengths and contrary bass attacks separately. The score margins rank competing fits and are not probabilities.

The command exits successfully only for `supported`. Inspect the competing starts, `review_bars` and section scores before changing the map. A sustained vamp, inversion, pickup, changing tempo or repeated chorus can require human judgment. A boundary-supported section relies on the transitions before and after it. This check needs a plausible tempo and meter and cannot certify a soloist's phrasing, swing, balance or the absence of a competing melody. Keep the player listening check separate.

A two-bar stick count can anchor an otherwise ambiguous passage. The checker looks for two half notes followed by three or four quarter notes, with quiet gaps, a separate entrance and a strong, steady pulse throughout. When that pattern matches, a competing bass accent over a single root goes to review. Inspect the reported `count_in`, changes and competing offsets. The count alone never certifies a passage or overrides a mismatch across different roots.

## Automatic lesson checks

Run `npm run lesson:check -- ID` for every saved lesson. New lessons, composition, personal previews and audition run the analysis in preview mode so you can still play a suspect passage. Validation, classroom builds and reader exports stop on a measured mismatch. For a custom private importer, run the validation command before copying files or call `await checkDownbeats(lesson, folderURL)` from [the authoring helper](../../scripts/downbeats.mjs) on the unprefixed local manifest. The public showcase and browser player require no analysis environment.

- Use [written arrangements](../../docs/playing-beyond-the-loop.md#author-a-mapped-take) for complete forms. Each alternate has its own `file`, `times` and `changes`. Supply `writtenToConcert` in semitones on the lesson, band or take for transposing instruments. For example, E♭ alto uses −9. Use `concertChords` as an array when the changes are already in concert pitch.
- The composer keeps concert changes in `chords` separated by bars. Single bands use `recordedScore.backingTimes` or the mapped visits plus `bandOffset`. A standalone take can use `barTimes` and `concertChords`. Include the final boundary and set `meter` for non-4/4 music. Use `introSeconds` on a take to extend the search beyond 40 seconds. Keep listening sources separate.
- Reports stay under `.yardbird/work/downbeats/ID/`. The index lists shared uses. A supported result can be reused only for the same audio bytes, analysis inputs and checker code. Replacing audio under an old name triggers analysis. Check the actual exercise entrance and release after every edit.
- Missing maps, unsupported meters or chords, short passages, ambiguous results and flagged bars need separate review. Warnings allow playback and do not establish musical approval. Validation also stops when a bar differs from the nearby median by more than 0.35 beats. Check for a misplaced line, intentional tempo changes or a partial bar before correcting the map. The checker never moves a cue by itself.
