# Make a music lesson with ChatGPT and a coding agent

[Play the result](https://hugolytics.github.io/yardbird/flute/) · [Teacher setup](teacher-guide.md) · [Yardbird](../README.md)

## 1. Describe the musical problem

A useful brief names one thing the player can hear going wrong. Try this in ChatGPT.

> I’m an intermediate flute player. When the bass changes from F to B♭ I land early. Write a ten-minute lesson for one eight-bar loop. I want to hear where beat one is even when I leave it empty. Start with two notes. Add a written answer, a harder rhythmic variation and a final pass from memory. Tell me what to listen for after each pass.

Listen for the difference between an early entrance and a deliberate anticipation. Have the player sing the bass change while fingering the line. Then let them keep the same fingering and shift only the attack. That puts the timing under the microscope.

## 2. Give the agent a working folder

Use [Codex](https://developers.openai.com/codex/quickstart/) or another coding agent with access to a local folder and terminal. A chat without filesystem access can draft a lesson plan. A coding agent can create the files, run the checks and open a preview.

> Clone https://github.com/hugolytics/yardbird if it isn’t installed. Use Git and Node 24. Run npm ci in the repo. Read scripts/personal-lesson.mjs, examples/half-step/lesson.json and docs/agent-guide.md. Create my lesson with npm run lesson:new -- hear-the-change half-step. Only edit my-lessons/hear-the-change. Use my lesson plan below. Retain the supplied band and measured downbeats. Open the MusicXML, check that every bar adds up and confirm the guide plays in concert pitch. Test Notes, Band, Both and a two-bar loop. Give me the local link and list anything you could not verify. Do not upload my files or start a paid service.

Paste the plan below that prompt. If you like doing this part yourself, use the [install commands](../README.md#run-it-locally), then run these from the checkout.

```sh
npm run lesson:new -- hear-the-change half-step
npm run lesson:check -- hear-the-change
npm run demo -- hear-the-change
```

Open [your new lesson](http://127.0.0.1:4194/my-lessons/hear-the-change/). Creation copies the starter once. If the folder exists, resume there or choose another name. Use `npm run lesson:new -- my-alto` for the two-topic sax example.

## 3. Change something you can hear

In `my-lessons/hear-the-change/lesson.json` find the slide with `"id": "offbeat"`. Replace its paragraph text with “Count ‘one’ silently. Play A♭ on the ‘and’ of one. On the repeat, play it on beat one. Which version makes the change sound later?” Save and refresh.

To change the music too, try this follow-up.

> In bar 6 of media/half-step.musicxml, keep the first eighth rest and A♭. Replace the remaining three beats with a dotted half on F5. Keep the chord, meter and length. Don’t move the band's timestamps. Check the engraved accidental, then play bars 5–6 with both layers.

| File or field | What to keep together |
| --- | --- |
| [`lesson.json`](../examples/half-step/lesson.json) | Folder and lesson ID must match. Give every slide and block its own ID. Consecutive slides with the same `chapter` are reached by going deeper. A different chapter moves horizontally. |
| [`media/half-step.musicxml`](../examples/half-step/media/half-step.musicxml) | Write for the player. `engravedExcerpt` uses inclusive measure numbers starting at one. Use the same score file for multiple views. |
| `spineBands.<chapter>` | Use a `media/` file, concert chords, tempo and key label. Keeping the same chapter and take lets the backing keep playing across variations. |
| `recordedScore` | Supply the score filename and ordered visits as `[printed bar, seconds, beats, recorded lead sounds]`. Set `end` to the next downbeat. Repeat printed bar numbers on repeat passes. |
| `audioCue` | Mark the start and end of the exercise in seconds. Use the real recording clock, including pickups. Keep the full take as the underlying file. |

A timing map tells the app *when* to follow. It cannot prove the band played the right changes. Use `barFollowOnly: true` for accompaniment without a matching recorded melody. Leave uncertain passages unmapped and offer the written notes separately. For a variation with the same bar grid, see `scoreOnSameGrid` in [Side Door](../examples/side-door/lesson.json). Use that option only when the bar boundaries and recorded call still fit.

## Write for the player

For pitched exercises use a single melodic part. The note guide reads the first MusicXML part. Include an explicit [MusicXML transpose](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/transpose/) inside the first measure’s `attributes`. The signed interval runs from written to sounding pitch.

| Part | `chromatic` | `octave-change` |
| --- | ---: | ---: |
| Concert flute, violin or voice at written pitch | 0 | 0 |
| B♭ trumpet or clarinet | −2 | 0 |
| E♭ alto saxophone | −9 | 0 |
| B♭ tenor saxophone | −2 | −1 |
| Guitar written an octave above sound | 0 | −1 |

```xml
<transpose><chromatic>0</chromatic></transpose>
```

Without an explicit transpose, legacy charts use the alto default of −9 semitones. Transposing the guide does not transpose the recording. Write chord labels for the reader, describe the recording in concert pitch and check a sustained note with the band. Use `engravedExcerpt` for custom parts. The built-in jazz scale and chord generators are alto-oriented. For percussion, multi-part scores and tablature, check the rendering and use a recorded demonstration where the pitched guide cannot represent the sound.

## Start with your own material

### Transcribe a solo

> Use the recording I provide. Mark the pickup and the first eight complete bars. Make a draft of the lead line, then compare the onsets and pitches with the recording at reduced speed. Flag doubtful notes. Keep the original phrasing on one slide, a two-note skeleton below it and a response with the same accents below that. Leave the final two bars for me.

[Basic Pitch](https://github.com/spotify/basic-pitch) can draft MIDI from audio. Start with an isolated melodic part if available. Import MIDI into a notation editor, correct swing, rests, ties and register, then export MusicXML. Check by ear before enabling note following. A solo in a busy mix often needs manual transcription. Keep recorded demos and accompaniment on separate timelines if they drift.

### Scan printed music

Use [Audiveris](https://github.com/Audiveris/audiveris) for optical music recognition. Export MusicXML, open it in a score editor and compare it with the page. Check pickups, repeat signs, endings, tuplets and accidentals before adding audio. Use uncompressed `.musicxml`. Include only materials you can share.

### Make a backing

> Use the [Relay brief](showcase/relay-brief.json) as a template. Write a concert-pitch MIDI guide with alternating F7 and B♭7 at 152 BPM. Use walking bass, short piano answers and a swung ride. Leave the lead register open. If I have connected a generator and authorized the job, make a four-minute take. Verify the bass movement at the beginning, middle and end. Reject drifting changes. Keep the full performance and give me two measured bars to loop.

The agent needs a separate generator account or your own band recording. The example uses Suno. The [backing audit tool](../tools/suno-backing-audit/README.md) checks pitch evidence against a chart. [Review the take](../skills/checking-suno-backings/SKILL.md) with headphones before assigning it. The short public excerpts demonstrate the controls.

### Take it beyond jazz

- **Funk guitar:** keep one muted sixteenth-note pattern. Move the accent from the last sixteenth of beat two to the first of beat three. Record the scratches as a guide.
- **Classical violin:** use a four-bar étude. Play the same pitches with two bowings. Hide the model on the third pass and listen for a bump at the bow change.
- **Pop vocals:** loop the last bar of the verse and the first of the chorus. Sing the pickup over the band, then delay just its final syllable.

## 4. Check and share

Run `npm run lesson:check -- hear-the-change` after every edit. This validates structure. It cannot judge the transcription or the feel. Play both sides of a loop boundary, switch sounds while paused and playing, and swipe through the variations on the target device. Then [build and share the lesson](teacher-guide.md).
