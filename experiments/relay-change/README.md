# The quick change

Local listening experiment at http://127.0.0.1:4193. The exercise code lives here. Audio, score data and the two-chord MIDI guide live in the private Music workspace under `Lesson audio review/Blues News/Relay change lab`. With that folder populated, serve it with `python3 -m http.server 4193 --bind 127.0.0.1`. Its HTML, CSS and JS link to this directory.

The original rhythm section uses the existing first-chorus bar map. The dedicated Suno take uses a 32-bar MIDI guide alternating concert F7 and B♭7 at 152 BPM. The first 150 downbeats matched alternating F and B♭ in an independent bass and chord-profile check, from 0.019 s to the boundary at 236.851 s. Shell voicings are less certain. The two-bar score follows each consecutive pair in the recording. A selected single bar loops that occurrence. The second take streams on demand and has no score sync. The optional pitched cue is a locally synthesized electric-piano sound.

The étude uses the publisher’s demo and backing with their separate offsets. Source notes come from the existing Blues News score. The four Montuno clips compare the same opening on the original and separated takes, then the groove slide with and without its added guide. The latter pair follows the lesson’s reordered form. Levels are normalized to the same loudness target.

The source site and this lab have separate entry points. Use the existing private `data/` and `public/media/` folders to build the full app on a new local checkout. Those files include book recordings and live reader data.

## Try the change inside Yardbird

Use a private preview checkout with its own local library and media. Keep the original lesson and audio separate. The public checkout contains no recordings or transcriptions from the lab.

Set `LAB` to the private Relay change lab directory, `LIBRARY` to the original app directory and `OUTPUT` to a new directory outside the repository. The lab must contain `exercise-notes.json`, `vamp-full.mp3` and the matching measured `vamp-times.json`. From the repository root run

```sh
node experiments/relay-change/prepare-preview.mjs "$LAB" "$LIBRARY/data/blues-news.json" "$OUTPUT"
```

The command creates a new copy of the lesson, writes the exercise as MusicXML and copies the measured take. It refuses to overwrite an existing output directory. In your **preview only**, use the generated `data/blues-news.json` in place of the ordinary copy and add both generated `public/media` files alongside the other recordings. Keep these private files out of version control. Start the preview with `npm run dev` and open Blues News → Corner Pocket Relay.

1. Tap D7 to hear one bar. Tap **2 bars** to play the opening change on the original band.
2. Tap **Two-chord vamp**. Keep the same two bars on the stand while successive pairs play continuously. Tap **Back to band cut** to compare.
3. Try **3 bars**, then **4 bars** and **Whole chorus**. Listen for the return of D7. Tap a note or rest to cue it, then use Play. Hold a bar and drag to select a loop.

For other charts, the warm-up needs measured `barTimes` with one boundary per chord plus a final end time. A split bar uses a boundary for each change. Yardbird can write a guide-tone study directly from the chart. To supply an authored line, set `keyWarmup` block property `changeStudy.file` to a local MusicXML file matching the form, `swing` to its feel and `cues` to instructions for two, three, four bars and the full form in that order. The optional `changeStudy.vamp` holds a local `file`, `label`, `tempo` and `barTimes` for repeated performances of the first two bars, one chord per bar. Check the key, harmony and downbeats by ear before adding these fields. The exercise follows the band by bar only.
