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
| Identify a take | [yt-dlp](https://github.com/yt-dlp/yt-dlp/wiki/EJS), FFmpeg and ffprobe | Five search candidates, a single authorized download, source metadata, no browser cookies |
| Separate instruments | [Demucs](https://github.com/facebookresearch/demucs) and [FiloSax](https://huggingface.co/xavriley/demucs_v3_saxophone_separation) | Distinct v4 and v3 environments, CPU, one shift, fixed seed, floating-point stems |
| Transcribe a line | [Basic Pitch](https://github.com/spotify/basic-pitch) with ONNX | Minimum note length 80 ms, timed notes and MIDI. Prefer an isolated pitched line. |
| Read an étude | [HOMR](https://pypi.org/project/homr/) | CPU models, full image or PDF, title recognition disabled, MusicXML output |
| Map the band | librosa, pretty_midi, music21 and [Yardbird’s audit](../tools/suno-backing-audit/README.md) | Timed pitch evidence, concert MIDI, explicit part transposition, downbeat and whole-bar checks |

For eligible **noncommercial** work on macOS, use `npm run setup -- --muscriptor` instead of the default install. This also installs CMake and Ninja, builds the [native reader](https://github.com/DamRsn/muscriptor.cpp) against its pinned ggml revision and verifies the [medium weights](https://huggingface.co/DamRsn/muscriptor-gguf) by SHA-256. It needs Apple developer command-line tools and curl. The weights have their own CC BY-NC 4.0 terms. Choose the appropriate route for each studio. Yardbird’s MIT license does not relicense other models or music.

## Connect a band

For a request that needs new music, use the musician’s authorized [direct Suno connection](https://help.suno.com/en/articles/14486145). With permission, `npm run setup -- --codex-suno` adds the official remote server to Codex if missing. The two flags can be combined. In another host use its MCP registration flow with `https://api.suno.com/mcp`. Let the musician complete sign-in. Check the intended account, plan, tools and credit permissions before creating anything. Never copy credentials into a lesson. The installer does not buy credits, log in on someone’s behalf or upload recordings.

Run the chart guide below. Upload the concert MIDI using the connected service's MIDI upload, send and complete operations. Pass the resulting ID to audio creation with the musical brief. Use audio guidance instead when the groove or articulation depends on a rendered guide and the account supports it. Record the take IDs privately. Use an authorized export or a local copy. For a direct export, pass the HTTPS download link on standard input to `npm run studio -- take take-1 -`. Confirm the codec in `audio.json` before giving the file its proper extension. For a playlist archive use [the inventory check](../tools/suno-backing-audit/README.md). Never make a private playlist public without consent.

If no connected generator is available, keep working on the score, guide and exercises. Use an approved recording where available and name the missing performance. A MIDI guide is for steering the band, never a substitute advertised as a finished recording.

## Source and transcription

The following are agent operations. Results go into `.yardbird/work/<run-id>/`, which is ignored by Git and excluded from the demo server. Pick a fresh ID for each attempt. A musician’s plain request is enough to start.

```sh
npm run studio -- find "Hank Mobley Recado Bossa Nova"
# When authorized, replace VIDEO_ID with the selected performance.
npm run studio -- fetch source-1 "https://www.youtube.com/watch?v=VIDEO_ID"
```

For the public example, use the bundled audio directly. Keep the original in stereo. Record actual crop times, including any pickup and release. A nine-second window below demonstrates a single phrase.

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

[Open first-pass](http://127.0.0.1:4194/my-lessons/first-pass/). For a new assignment, write a private plan like [this one](../examples/author/sequence.json). The score and recording paths are relative to the plan. Use a single written part, one measured boundary per bar plus the end, duration in seconds and a cue for each exercise. Set `reviewed` only after checking the music. The compiler builds a vertical sequence. For multiple chapters, combine sequences in `lesson.json` using the [two-topic example](../examples/side-door/lesson.json) and give each chapter its own band. Repeat signs need the actual performance order. Unfold them for the simple compiler.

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
