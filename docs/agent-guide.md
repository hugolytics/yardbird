# From a musical brief to a playable lesson

**For a musician or teacher** — Give [Codex](https://developers.openai.com/codex/quickstart/) or your preferred coding agent a single message.

> Install Yardbird from https://github.com/hugolytics/yardbird and teach me the opening of this solo on tenor sax. I can play the notes slowly, but I lose the beat when I speed up.

A song title, a recording, a page photo or a teaching goal also works. Use ChatGPT with an agent that can run local tools. The agent follows [the instructions in this repository](../AGENTS.md). You may need to pick a take, supply music you have access to, sign in or approve a charge. [See the results on the public examples](from-brief-to-lesson.md).

**For the agent** — Own the following steps. Keep the musician out of the setup details.

## Install on the author's computer

Reuse an existing checkout. Otherwise clone the public repo. Ensure Git, Node.js 24 and [uv](https://docs.astral.sh/uv/getting-started/installation/) are installed. Use local package management where available. On a machine with Python 3 and pip, the script can bootstrap uv in the checkout. The default install targets macOS or Linux and uses several GB. The tested host is an Apple Silicon Mac. Pupils only need a browser.

```sh
git clone https://github.com/hugolytics/yardbird.git
cd yardbird
npm run setup
npm run studio -- doctor
```

Setup installs missing player dependencies, verifies Verovio and provisions Python 3.11 in four isolated environments under `.yardbird/`. It loads the audio models one after the other and initializes the scan reader. It leaves system Python alone. Run it again to repair an incomplete install. The doctor command is a quick presence check. To audition a local result without accounts, run the three commands in [Compose and test](#compose-and-test).

| The request | Installed route | Defaults |
| --- | --- | --- |
| Identify a take | [yt-dlp](https://github.com/yt-dlp/yt-dlp/wiki/EJS), FFmpeg and ffprobe | Five search candidates, one local practice recording, source metadata, no browser cookies |
| Separate instruments | [Demucs](https://github.com/facebookresearch/demucs) and [FiloSax](https://huggingface.co/xavriley/demucs_v3_saxophone_separation) | Distinct v4 and v3 environments, CPU, one shift, fixed seed, floating-point stems |
| Transcribe a line | [Basic Pitch](https://github.com/spotify/basic-pitch) with ONNX | Minimum note length 80 ms, timed notes and MIDI. Prefer an isolated pitched line. |
| Read an étude | [HOMR](https://pypi.org/project/homr/) | CPU models, full image or PDF, title recognition disabled, MusicXML output |
| Map the band | librosa, pretty_midi, music21 and [Yardbird’s audit](../tools/suno-backing-audit/README.md) | Timed pitch evidence, concert MIDI, explicit part transposition, downbeat and whole-bar checks |

For eligible **noncommercial** work on macOS, use `npm run setup -- --muscriptor` instead of the default install. This also installs CMake and Ninja, builds the [native reader](https://github.com/DamRsn/muscriptor.cpp) against its pinned ggml revision and verifies the [medium weights](https://huggingface.co/DamRsn/muscriptor-gguf) by SHA-256. It needs Apple developer command-line tools and curl. The weights have their own CC BY-NC 4.0 terms. Choose the appropriate route for each studio. Yardbird’s MIT license does not relicense other models or music.

## Start and resume a request

Start with [the short teaching brief](lesson-brief.md). Keep the original request intact and add decisions alongside it. For a series, choose the kind of lesson and test the first exchange before producing all the materials.

Pick a fresh ID for a new request. For “continue”, look up the relevant ID in `.yardbird/requests/` and go straight to `resume`. Keep a private progress note there with the analysis run IDs, completed sections and outstanding musical checks. Never store secrets. For example, after setup:

```sh
npm run studio -- find "Hank Mobley Recado Bossa Nova"
npm run studio -- start recado "I play alto. I want to learn Hank Mobley’s solo on Recado Bossa Nova. Help me get the phrasing right, then give me a band to play it with." --youtube 'https://www.youtube.com/watch?v=tmIY3CwAUvA' --suno
```

Use the musician’s actual words and the chosen release. Omit `--youtube` for local material and `--suno` when the exercise needs no new band. The first call to `start` saves the request, downloads a selected YouTube take with yt-dlp, checks that the audio decodes and records its hash. It spends no credits. The brief and downloaded audio stay under the ignored `.yardbird/` directory. Keep the same checkout.

**Assume personal practice.** When the lesson requires a YouTube take, fetch it locally without asking the musician for download authorization. For a search or metadata-only request use `find` or `start --probe-only`. Keep the recording private. If download fails, report the actual problem and retry temporary errors. Respect access controls and ask for an accessible file if necessary. When a requested band needs Suno, ask the musician to connect it. Continue with the score while waiting.

```sh
# Retry an interrupted download or continue after a metadata-only lookup
npm run studio -- resume recado --fetch
# Alternatively, for a recording the musician provides
npm run studio -- resume recado --file "/path/to/recording.flac"
# With consent, open Suno authorization in Codex
npm run studio -- connect-suno
# Reopen the brief and verify the source after a pause or sign-in
npm run studio -- resume recado
```

Run only the commands that apply. Resume verifies the recording hash and reuses the saved path. A changed file needs review. Keep the original brief intact and use a fresh ID for a different take. If sign-in requires a new agent session, reopen the same checkout and resume. Use the saved source for the split and transcription steps below. Keep the original goal pending until you have the full requested part, exercises, and verified accompaniment. Do not fill missing audio with a generated click track to satisfy the compiler.

## Connect a band

For a request that needs new music, use the musician’s authorized [direct Suno connection](https://help.suno.com/en/articles/14486145). With permission, `npm run studio -- connect-suno` registers the direct server if missing and starts [Codex sign-in](https://developers.openai.com/codex/mcp/) when needed. It preserves disabled or conflicting entries. Registration may itself open sign-in. Allow one browser prompt at a time. If access remains unconfirmed, check the current sign-in and run the doctor again. Retry the connection only when no sign-in opened or the previous attempt expired. `npm run setup -- --codex-suno` also supports registration during installation. A configured server alone cannot verify a subscription. If credentials have expired, use `codex mcp login suno` with the registered name after consent. In another host use its MCP registration flow with `https://api.suno.com/mcp`. Let the musician complete sign-in. Check the intended account, plan, tools and credit permissions before creating anything. Never copy credentials into a lesson. The installer does not buy credits, log in on someone’s behalf or upload recordings.

Run the chart guide below. Upload the concert MIDI using the connected service's MIDI upload, send and complete operations. Pass the resulting ID to audio creation with the musical brief. Use audio guidance instead when the groove or articulation depends on a rendered guide and the account supports it. Record the take IDs privately. Use an authorized export or a local copy. For a direct export, pass the HTTPS download link on standard input to `npm run studio -- take take-1 -`. Confirm the codec in `audio.json` before giving the file its proper extension. For a playlist archive use [the inventory check](../tools/suno-backing-audit/README.md). Never make a private playlist public without consent.

If no connected generator is available, keep working on the score, guide and exercises. Use an approved recording where available and name the missing performance. A MIDI guide is for steering the band, never a substitute advertised as a finished recording.

## Source and transcription

The following are agent operations. Results go into `.yardbird/work/<run-id>/`, which is ignored by Git and excluded from the demo server. Pick a fresh ID for each attempt. A musician’s plain request is enough to start.

```sh
npm run studio -- find "Hank Mobley Recado Bossa Nova"
# For a separate local download outside a saved request, replace VIDEO_ID.
npm run studio -- fetch source-1 "https://www.youtube.com/watch?v=VIDEO_ID"
```

For a musician’s lesson, use their verified recording. The following nine-second example is a tool check using bundled audio only. Keep the original in stereo. Record actual crop times, including any pickup and release.

```sh
npm run studio -- split horn-1 examples/side-door/media/guide.mp3 --seconds 9 --sax
npm run studio -- transcribe lead-1 .yardbird/work/horn-1/filosax_demucs_v3_14.22_SDR/source/Sax.wav --seconds 9 --channel left
npm run studio -- split band-1 examples/half-step/media/relay.mp3 --seconds 12
npm run studio -- analyze pulse-1 examples/half-step/media/relay.mp3
```

Use `--start` and `--seconds` for larger performances. The native preset adds `--engine muscriptor --group jazz` for an ensemble or `--engine muscriptor --group sax` for the separated lead. Default to `--group all` for other styles. Compare the original channels as well. Add the source offset back to note times when placing them in the complete performance. Check false attacks, rests, swing and octaves against the source. Keep a record of uncertain events. Never promote a stem as the new rhythm section without listening.

## Scan, arrange and check

```sh
npm run studio -- scan page-1 examples/author/flute-page.png
npm run studio -- score call-1 examples/author/call.json
npm run studio -- guide midi-1 docs/showcase/relay-brief.json
npm run studio -- audit check-1 examples/half-step/media/relay.mp3 examples/author/relay-chart.json
```

- **Scan** works from a copy. Check every page, repeated ending and accidental against the original. The public route uses HOMR. It does not depend on a personal book library or a separate Copista checkout.
- **Score** turns [reviewed notes](../examples/author/call.json) in concert MIDI pitch and measured seconds into a single written MusicXML part and bar map. The preset quantizes to sixteenths. Preserve a free or triplet feel by editing the rhythm directly when needed. Add chord symbols in the written key and inspect the engraving.
- **Guide** makes `concert.mid` and `suno.json`. This preset expects one supported concert chord per 4/4 bar. Change the arrangement for other meters, grooves or split bars. Use the actual performance, not the guide’s clock, for playback.
- **Audit** compares the returned band with checked boundaries. Inspect the bass attack, whole interval and upper notes. A match on bass alone does not establish a seventh or an altered extension.

## Compose and test

```sh
npm run lesson:compose -- first-pass examples/author/sequence.json
npm run lesson:check -- first-pass
npm run demo -- first-pass
```

[Open first-pass](http://127.0.0.1:4194/my-lessons/first-pass/). For a new assignment, write a private plan like [this one](../examples/author/sequence.json). The score and recording paths are relative to the plan. Use a single written part, one measured boundary per bar plus the end, duration in seconds and a cue for each exercise. Set `reviewed` only after checking the music. The compiler builds a vertical sequence. For multiple chapters follow the [session compiler instructions](#build-a-session). Repeat signs need the actual performance order. Unfold them for the simple compiler.

Test the score at full and narrow widths. Start on **Both**, switch to **Band**, loop two bars, go deeper and return. Check note tracking only with the audible line. Keep generated and source performances on separate maps if they drift. For a ready-made starter use `npm run lesson:new -- my-flute half-step` or `npm run lesson:new -- my-alto`. Personal work stays in `my-lessons/`.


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

## Take it beyond jazz

- **Funk guitar:** keep one muted sixteenth-note pattern. Move the accent from the last sixteenth of beat two to the first of beat three. Record the scratches as a guide.
- **Classical violin:** use a four-bar étude. Play the same pitches with two bowings. Hide the model on the third pass and listen for a bump at the bow change.
- **Pop vocals:** loop the last bar of the verse and the first of the chorus. Sing the pickup over the band, then delay just its final syllable.

[Teach from your own site](teacher-guide.md) · [Back to Yardbird](../README.md)

## Build a session

Use the [short musical interview](../skills/plan-practice-session/SKILL.md) and [teaching trial](teaching-lab.md). Save work under the private request ID. For longer performances mark the relevant window before separation. Use `--start SECONDS --seconds LENGTH` on split. Transcribe the resulting crop from zero. Run models one at a time. Compare channels or model outputs on the same crop.

1. For a monophonic draft write a JSON spec with `primary` and `comparison` paths to two timed notes arrays (paths relative to the spec), `cropStart` in original seconds, `bar_times` in original seconds including end, `meter`, `instrument`, `writtenFifths` and signed `writtenToConcert` (−9 for alto). Optionally add `channels: [{"audio":"clip.wav","channel":"difference"}]` for spectral checks on that same stereo crop, or use left or right. Use `npm run studio -- reconcile compare-1 .yardbird/compare.json`. Read both evidence.json and draft.json under .yardbird/work/compare-1. Compare disagreements by ear and recover missed notes. Sixteenth rounding, same-pitch time overlap and spectral strength are heuristics. Neither model is ground truth.
2. Add optional `writtenChords` (one music21 chord symbol per bar), `rehearsals` keyed by one-based bar number, `accent` or `uncertain` flags per note. Run `npm run studio -- score part-1 .yardbird/work/compare-1/draft.json`. Amber parentheses flag uncertainty. If using cropped audio, subtract its start from the grid and notes together before engraving. Write new study parts on the band's own measured grids, including rests for replies.
3. For a bossa guide use `"feel":"bossa"` in the concert guide brief. The guide adds nylon guitar, bass and cross-stick. Follow the [direct generation steps](#direct-generation) and audit each take. Separate a clean performance from variants that change chord quality. Keep full audio and cue each reviewed passage. Only claim alignment for measured ranges.
4. For a full plan use `{"title":"…","instrument":"…","chapters":[…]}`. Each chapter is a complete [sequence](../examples/author/sequence.json) with a unique `id`. Adjacent chapters with a shared `topic` become variations under one horizontal stop even when they have separate scores. Use `"role":"recording"` for a source with an audible solo. For a [repertoire lesson](../skills/make-a-lesson/repertoire.md), supply top-level `repertoire`, put the opening in the first tune’s topic and keep the practice path contiguous. Contents comes last in this format. Other plans use a separate opening and automatic Contents second. Use unique slide IDs across all chapters and distinct filenames for different assets. Run `npm run lesson:compose -- session .yardbird/session.json` with an unused ID, then `npm run demo -- session`. For listening-only slides, see [the existing project format](../examples/side-door/lesson.json).
5. In another terminal run `npm run lesson:audition -- session call-id reply-id` with the actual engraved slide IDs. Set YARDBIRD_PORT on both commands to override 4194. Set CHROME_PATH if Chrome is outside the usual locations. The test checks the transport clock, selects available mixes, and checks for visible measures and horizontal overflow at phone width. Test sound, note alignment, changes, two-bar loops and independent recall separately. Use `npm run lesson:build -- session` to validate the class package.

### Direct generation

With direct Suno signed in through Codex, check `npm run studio -- suno account`. Confirm the intended account and plan. After running guide, preview locally with `npm run studio -- suno generate .yardbird/work/guide-1 --title "Unique study name" --model MODEL`. Choose an advertised model. The brief's variationPercent sets weirdness, default 35%, and variety is a distinct integer 1–4. Check current provider support. With permission to generate, append `--submit --handle HANDLE --plan "PLAN NAME"` using the exact values returned. This uploads only the concert MIDI and sends the description. Inspect the pair receipt. If interrupted check the library before taking further action. Respect provider rejections. Never retry a rejected source in disguise.

For a finished clip use `npm run studio -- suno review .yardbird/work/guide-1 CLIP_ID`. Rerun for a pending listening job. The provider report can miss a change. Check local audio against chart and actual downbeats before attaching. If this installation has opted into automatic export, reviewing an identified original practice band publishes its completed pair to a new dedicated public Suno playlist and runs the playlist inventory check. Use `npm run studio -- suno export FOLDER` to resume the same operation. The playlist receipt, ordered snapshot, files and checksums stay under the guide’s `export/` folder. A completed export does not certify the music.

This opt-in lives only in the ignored `.yardbird/sharing.json`. It requires `sunoBackingPublication` set to `allow`, the matching `sunoBackingHandle`, `autoExportOriginalBackings` set to true and the absolute `downloader` and `downloaderPython` paths. Check the owner’s current scope first. Never copy these settings into another installation. Set publication to `deny` to stop future playlist creation. The guide preset identifies its own generated MIDI. On a custom arrangement, add `originalBackingSha256` to suno.json only after verifying the MIDI is a newly written, shareable instrumental backing. Never mark source audio, copied scores, private titles or pupil material. To export a completed subset, set `exportClipIds` to just those generated IDs before first export. Do not retry a pending creation without checking the account. No paid downloads or changes to existing private playlists are part of this flow.

### Listening, scales and a shared band

These options cover the hand edits needed in a fresh author trial.

- For an opening or a final test without a visible chart, use a chapter like `{"id":"listen","band":"song.mp3","bandLabel":"Original recording","duration":180,"listen":{"id":"first","title":"Catch the entrance","start":12,"end":24,"cue":"Sing the first three notes."}}`. Give at least one other chapter a timed score. Set `loop:true` inside listen to repeat the range.
- For an alto exercise, add `"warmup":{"tonic":"E","scale":"natural minor","changes":"Em7|Em7|B7|B7"}` to an exercise covering four bars. Its part should actually teach this change. Check the visible spellings. Other instruments can use a written part with an ordinary cue.
- Set `"loop":true` on a scored exercise to repeat the reviewed range by default. To pin one playing band under consecutive variations, put the same `topic` on both chapters and set `shareWith` to the earlier chapter ID on the second. Use identical band files, feel, role and grids. Different charts or cues need separate assessment. Start a new room for different timings.

## Backing decisions

[Plan a practice backing](../skills/plan-practice-backing/SKILL.md) whenever the musical task changes. Put the decisions beside the private request. For every new take, save an individual spec like [backing.json](../examples/author/backing.json) under `.yardbird/requests/ID/`. Do this before generating. Supply the actual values in a text handoff too.

| Spec fields | Musical meaning |
| --- | --- |
| action, title, slides, goal, instrument | Which exercise this band enables, what the pupil does and the register to leave open. Use `generate` only for missing performances. |
| concertKey, writtenKey, writtenToConcert, concertBars, writtenBars | Use compact symbols such as Gm and Em. The signed shift maps written to concert, −9 for alto. One chord per bar in playback order, including repeated bars and the full resolution. |
| meter, beatUnit, tempoBpm, feel, form | Specify pulse unit, grouping, subdivision, pickup, intro, changes, substitutions and ending. |
| targetSeconds, countInBars, loopBars | At least 240 seconds of continuous music. Round up to complete cycles. State the number of cycles. Use inclusive one-based bar numbers. Keep the count outside the loop. |
| callBars, replyBars, guide | Lists of individual bar numbers within the loop, or two empty arrays. Specify model entrance and release, what stays silent, aid removal and external count-in. These are instructions for a separate timed score. |
| bandBrief, exclude, variationPercent, variety | What bass, harmony and percussion actually play, where to leave space, what could interfere. Use 25–50% variation as a starting point. The direct wrapper uses that for weirdness and a separate variety of 1–4. |
| check | Name the audible change, seam, duration, lead space and failure response. Save actual evidence separately. |

Run `npm run studio -- guide band-1 examples/author/backing.json` for the worked example. Substitute the private spec in a real lesson. The preset supports 4/4, one chord per bar, quarter-note BPM, straight, swing or bossa and no embedded count-in. Use 0 for countInBars and specify a separate count in guide. For another meter or split harmony, preserve the actual beat-level chart, arrange a custom concert guide and check it before generation. Never force it into this preset. Guide creation spends no credits.

In a build continue to [direct generation](#direct-generation) with the musician's existing authorization. Verify account and allowance. Use a current supported standard model and moderate nonzero variation. Keep student details, source recordings and private annotations local. Track the request, model, parameters, generation cost, file and take ID. Check the delivered performance against the measured grid including chord qualities, release space, late cycles and return. Retry an unsuitable arrangement within the approved budget. Respect provider refusals. Keep the full take and mark the checked range. A short drill can cue an excerpt within a long performance. Never pad with repeated clips. Test the actual lesson mixes and loop before declaring it ready.
