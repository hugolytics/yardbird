# Yardbird · Interactive music lessons

**Play a phrase with the band. Swipe up to try a variation while the groove keeps going. Swipe left for the next topic.**

Yardbird is an open-source music practice app for musicians and teachers. Turn a recording and sheet music into a lesson you can play on a music stand. Build it yourself or ask ChatGPT and a coding agent to write it with you.

**[▶ Play the live lessons](https://hugolytics.github.io/yardbird/)** &nbsp; · &nbsp; [Make a lesson](#make-a-lesson-with-your-own-agent) &nbsp; · &nbsp; [Teach a class](#give-your-pupils-a-lesson) &nbsp; · &nbsp; [Install](#run-it-locally)

[![Yardbird running in three browser sizes. An eight-bar flute score on desktop, a montuno call in dark mode on a tablet and a swing exercise on a phone.](docs/showcase/yardbird-devices.png)](https://hugolytics.github.io/yardbird/)

**One link works on desktop, tablet and phone.** Open a lesson in your browser. The score reflows to fit the screen. On iPad or iPhone, open the full lesson in Safari and choose **Share → Add to Home Screen**. Enable **Open as Web App** when offered.

## Bring your instrument

| Pick a lesson | First pass | Go deeper |
| --- | --- | --- |
| **[Side Door](https://hugolytics.github.io/yardbird/play/)** · E♭ alto sax · 104 BPM | Come in on the “and” of one with a five-note montuno call. | [Answer the horn](https://hugolytics.github.io/yardbird/play/#/the-answer) while the tres keeps playing. |
| **[Corner Pocket Relay](https://hugolytics.github.io/yardbird/play/#/relay)** · the swing chapter · 152 BPM | Loop two bars. Hear the band move from F7 to B♭7. | [Leave beat one empty](https://hugolytics.github.io/yardbird/play/#/late-landing) and make the new chord wait an eighth. |
| **[Half Step](https://hugolytics.github.io/yardbird/flute/)** · concert flute · 152 BPM | Hear the same band on a different instrument. Move from A to A♭ when the bass changes. | [Delay the landing](https://hugolytics.github.io/yardbird/flute/#/offbeat), then [trade four bars](https://hugolytics.github.io/yardbird/flute/#/trade) from memory. |

### A five-minute practice session

[![Yardbird in action. Follow the red notes, move down to the answer without restarting the music, then across to a new band. Open the live player.](docs/showcase/two-ways.gif)](https://hugolytics.github.io/yardbird/)

*Click the preview to play with sound. Both lessons run in the browser without an account.*

1. **Hear it.** Open [Side Door](https://hugolytics.github.io/yardbird/play/), choose **Both** and press **Play**. Sing the pickup once. Use **Notes** to isolate the written rhythm.
2. **Answer it.** Switch to **Band**. Match the first note and invent a different ending. Swipe **up** or press **↓** to see a written answer. The recording keeps its place.
3. **Change the feel.** Swipe **left** or press **→** to reach swing. Press Play for the new band. Hold the first bar on the staff and drag through bar two. On desktop you can drag directly. Double-tap a note on a mapped score to start there.
4. **Test your ear.** Play the same two bars three times. Land on the downbeat, then an eighth late, then choose your own entrance. Clear the loop and see if you can still hear where the change falls.

The examples use short excerpts from real Suno takes. The lesson format also supports full recordings. **Both** needs a matching performance or measured alignment. On an unaligned score, **Notes** plays separately and **Band** returns to the parked recording.

### Watch and listen

https://github.com/user-attachments/assets/e045345b-d1d5-4c2f-a9c0-3495a97c9ebb

[Hear the swing take beside its arrangement](https://hugolytics.github.io/yardbird/#band) · [Compare the montuno mixes](https://hugolytics.github.io/yardbird/#listen) · [Watch the two-bar loop](https://hugolytics.github.io/yardbird/#loop)

<details>
<summary>Two short videos with sound · score following and phrase loops</summary>

**Hear the sax call, then take the three open bars.**

https://github.com/user-attachments/assets/d305891c-d241-4d3d-840f-1a7d6ccb3a3a

**Select a two-bar phrase on the score and play over the change.**

https://github.com/user-attachments/assets/175304ca-26f0-4111-a278-a49b05d34914

The clips show an earlier control layout. The [live player](https://hugolytics.github.io/yardbird/) has the current controls.
</details>

## Make a lesson with your own agent

**Start in ChatGPT with a problem you can hear.** For example, “I keep arriving early when the harmony changes. I play flute. Give me ten minutes of practice, one thing to listen for per exercise, and a way to tell if I’m improving.”

Then give the plan to [Codex](https://developers.openai.com/codex/quickstart/) or another agent that can edit files and run commands. Paste this to go from a fresh machine to a playable lesson.

> Install Yardbird locally from https://github.com/hugolytics/yardbird. Check Git and Node.js 24 first. Reuse an existing checkout if present. Run npm ci and read docs/agent-guide.md. Create my lesson with npm run lesson:new -- hear-the-change half-step. Use the included concert flute score and backing. Keep the timing map. Make the first variation easier by keeping the A to A♭ change and taking out the passing notes. Give me a second variation that displaces the entrance. Check the lesson, run it locally and send me the working URL. Keep my files private.

**[Walk through lesson creation, from a recording or a printed page →](docs/agent-guide.md)**

| What you bring | What the agent can prepare | What Yardbird plays |
| --- | --- | --- |
| A solo recording | Transcribe a phrase with an audio-to-MIDI tool, correct the notes by ear and mark the downbeats. | The original at the right passage, a written line and slower practice loops. |
| A printed étude | Use optical music recognition (sheet music OCR), check repeats and accidentals, then export MusicXML. | Responsive notation with adjustable bars per line and selectable phrases. |
| A chord chart | Arrange a guide, generate a backing with a connected music service and [check the returned harmony](tools/suno-backing-audit/README.md). | The recorded band, a note guide and a combined mix where aligned. |
| A teaching goal | Write a complete sequence of key warm-ups, examples, variations and ear tests. | Horizontal topics with deeper exercises underneath each one. |

Transcription, scanning and new audio generation use **external tools**. The included examples work without an AI account. See the [actual band brief](docs/showcase/relay-brief.json), [lesson files](examples/side-door/lesson.json) and [authoring guidance](skills/author-sax-slide-lessons/SKILL.md).

### Other instruments and styles

The exercise format can teach any instrument or style. Try a singer’s pickup over a pop chorus, muted guitar accents over a funk groove, or two bowings of the same violin étude. Supply the recording, a part in the player’s written key and an accurate timing map. The current guide reads the first MusicXML part. The built-in jazz scale and chord drills still assume E♭ alto. [See the pitch and format notes](docs/agent-guide.md#write-for-the-player).

## Give your pupils a lesson

Imagine a pupil who plays the right pitches but rushes the second bar. Send [this flute phrase](https://hugolytics.github.io/yardbird/flute/#/offbeat) with one assignment. **“Count “one” silently and play A♭ on the “and”. Record two passes, one with the guide and one with just the band. Can you hear the same space before the A♭?”**

For your own studio, copy a starter, edit the cues and music, and build a class library. Deploy it behind Cloudflare Access, then use **Invite → Create invitation → Copy link**. Pupils sign in with their invited email. The owner can edit lessons in the browser. Each invitation covers the whole deployed library.

**[Teacher walkthrough · create, deploy, invite and check student access →](docs/teacher-guide.md)**

## Run it locally

Install [Git](https://git-scm.com/downloads) and [Node.js 24](https://nodejs.org/en/download). The first run downloads and verifies the Verovio notation engine.

```sh
git clone https://github.com/hugolytics/yardbird.git
cd yardbird
npm ci
npm run demo
```

Open [Side Door on this computer](http://127.0.0.1:4194/examples/side-door/). Stop the server with Ctrl-C before starting another lesson.

```sh
npm run lesson:new -- my-flute half-step
npm run lesson:check -- my-flute
npm run demo -- my-flute
```

Open [your copy](http://127.0.0.1:4194/my-lessons/my-flute/). Edit `my-lessons/my-flute/lesson.json` and refresh. Omit `half-step` to start with the alto lesson. Personal folders are ignored by Git. [Prefer an agent to install it?](#make-a-lesson-with-your-own-agent)

## How Yardbird compares

| If your main task is… | A good fit | Where Yardbird fits |
| --- | --- | --- |
| Trying a chart in many keys and styles | [iReal Pro](https://www.irealpro.com/) generates accompaniment from chord charts. | Practice a specific recorded performance and move between written variations. A different recorded key needs a matching take. |
| Writing and engraving a score | [MuseScore Studio](https://handbook.musescore.org/) provides notation editing and [playback tools](https://handbook.musescore.org/sound-and-playback). | Export MusicXML, then teach the phrase through listening, repetition and a challenge. |
| Building a course around synced video, notation or tab | [Soundslice](https://www.soundslice.com/teachers/) offers integrated teaching, notation and scanning tools. | Own the lesson files, let an agent revise them and host the practice sequence yourself. You handle the hosting and external tools. |

## Build with us

[Contributing](CONTRIBUTING.md) · [Playback and loop testing](docs/practice-playback.md) · [Open issues](https://github.com/hugolytics/yardbird/issues) · [Report a problem](https://github.com/hugolytics/yardbird/issues/new)

Reveal.js handles navigation, Verovio engraves MusicXML, Tone.js supports audio playback and BlockNote powers the editor. Run `npm test` and `npm run build:showcase` to check the public examples.

Yardbird’s code is [MIT licensed](LICENSE). Music and third-party dependencies keep their own terms. The public montuno pairs a sax call with accompaniment from a second take. Relay uses a continuous excerpt of a chord-guided Suno recording. Publish only music you have permission to share.
