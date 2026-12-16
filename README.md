# Yardbird · Music lessons from a single request

> “I play alto. I want to learn Hank Mobley’s solo on *Recado Bossa Nova*. Help me get the phrasing right, then give me a band to play it with.”

**Start with that one request.** Yardbird gives your coding agent the tools and teaching instructions to turn a song, a score or a practice goal into an interactive music lesson. The agent handles setup, finds the take, separates the instruments, transcribes the solo and builds exercises around the phrases you want to play. With your Suno account connected, it also makes and checks a backing track.

**[▶ Try the live lessons](https://hugolytics.github.io/yardbird/)** &nbsp; · &nbsp; [See how a recording becomes a lesson](docs/from-brief-to-lesson.md) &nbsp; · &nbsp; [Get started](#make-a-lesson-with-your-own-agent) &nbsp; · &nbsp; [Teach a class](#give-your-pupils-a-lesson)

[![Yardbird running in three browser sizes. An eight-bar flute score on desktop, a montuno call in dark mode on a tablet and a swing exercise on a phone.](docs/showcase/yardbird-devices.png)](https://hugolytics.github.io/yardbird/)

**One link works on desktop, tablet and phone.** Open a lesson in your browser. The score reflows to fit the screen. On iPad or iPhone, open the full lesson in Safari and choose **Share → Add to Home Screen**. Enable **Open as Web App** when offered.

## Make a lesson with your own agent

Give [Codex](https://developers.openai.com/codex/quickstart/) or your preferred file-capable agent this first message. Substitute whatever you want to learn.

> Install Yardbird from https://github.com/hugolytics/yardbird and make me a lesson. I play flute. I want to improvise over a Cuban montuno without losing the “and” of two.

After setup, just ask for music. In ChatGPT, use a coding agent with access to your computer for installation, audio processing and a playable preview. The [instructions travel with the repository](AGENTS.md). You choose the musical goal and sign in to any services you want to use. The agent chooses the tools and runs them.

| Tell your agent | What it will prepare |
| --- | --- |
| “Teach me this solo.” | The right take from your files or YouTube, a separated lead, a checked MusicXML transcription in your written key and phrases to loop and vary. |
| “Turn this photo of my étude into a lesson.” | Sheet music recognition, a check against the page and a reflowing score with a playable note guide. |
| “Give me a band for these changes.” | A concert-pitch MIDI arrangement, a Suno backing with space for your part, and a check of the actual bass movement and downbeats. |
| “My pupil always rushes the chorus.” | A listening test, a simpler line, a rhythmic variation and a final pass from memory. You get a link to the exact exercise. |

**[Look inside a real run →](docs/from-brief-to-lesson.md)** Hear the five-note call, see the pitches the model found and try the answer. Follow a second example from a chord chart to a swing recording. See which two accidentals the score reader missed.

[What installs and how it works](docs/agent-guide.md) · [Manual setup](#run-it-locally) · [What needs a sign-in](docs/agent-guide.md#connect-a-band)

### What happens on the first request?

For *Recado*, the agent finds the release and downloads its audio locally with yt-dlp for personal practice. If you ask for a new band and Suno is missing, expect a question like this.

> I’m working on the 2005 remaster. Can we connect Suno for your backing band?

Sign in directly with Suno when prompted. The agent checks the account and generation allowance before sending a new accompaniment guide. Your reference recording stays local. If you already have a backing, you can supply that instead.

**How will you practise it?** Try the [two-bar teaching example](docs/teaching-examples.md). Keep the first two attacks, write your own ending, then try the chorus with the guide off. Your agent uses a [short planning conversation](skills/plan-practice-session/SKILL.md) and [four teaching techniques](docs/teaching-lab.md#pick-a-technique-from-what-the-player-says) to choose the next challenge.

Yardbird saves your request in the private checkout. After sign-in, say **“Continue my Recado lesson.”** The agent picks up the same recording and goal. A full solo and a band stay on the list until each is ready. [How the handoff works](docs/agent-guide.md#start-and-resume-a-request)

## Bring your instrument

| Pick a lesson | First pass | Go deeper |
| --- | --- | --- |
| **[Side Door](https://hugolytics.github.io/yardbird/play/)** · E♭ alto sax · 104 BPM | Come in on the “and” of one with a five-note montuno call. | [Answer the horn](https://hugolytics.github.io/yardbird/play/#/the-answer) while the tres keeps playing. |
| **[Corner Pocket Relay](https://hugolytics.github.io/yardbird/play/#/relay)** · the swing chapter · 152 BPM | Loop two bars. Hear the band move from F7 to B♭7. | [Leave beat one empty](https://hugolytics.github.io/yardbird/play/#/late-landing) and make the new chord wait an eighth. |
| **[Half Step](https://hugolytics.github.io/yardbird/flute/)** · concert flute · 152 BPM | Hear the same band on a different instrument. Move from A to A♭ when the bass changes. | [Delay the landing](https://hugolytics.github.io/yardbird/flute/#/offbeat), then [trade four bars](https://hugolytics.github.io/yardbird/flute/#/trade) from memory. |

### A five-minute practice session

[![Yardbird in action. Follow the red notes, move down to the answer without restarting the music, then across to a new band. Watch Two Ways with sound.](docs/showcase/two-ways.gif)](https://hugolytics.github.io/yardbird/#two-ways)

[▶ Watch Two Ways with sound](https://hugolytics.github.io/yardbird/#two-ways) · [Try it yourself without signing in](https://hugolytics.github.io/yardbird/play/)

1. **Hear it.** Open [Side Door](https://hugolytics.github.io/yardbird/play/), choose **Both** and press **Play**. Sing the pickup once. Use **Notes** to isolate the written rhythm.
2. **Answer it.** Switch to **Band**. Match the first note and invent a different ending. Swipe **up** or press **↓** to see a written answer. The recording keeps its place.
3. **Change the feel.** Swipe **left** or press **→** to reach swing. Press Play for the new band. Hold the first bar on the staff and drag through bar two. On desktop you can drag directly. Double-tap a note on a mapped score to start there.
4. **Test your ear.** Play the same two bars three times. Land on the downbeat, then an eighth late, then choose your own entrance. Clear the loop and see if you can still hear where the change falls.

The examples use short excerpts from real Suno takes. The lesson format also supports full recordings. **Both** needs a matching performance or measured alignment. On an unaligned score, **Notes** plays separately and **Band** returns to the parked recording.

### Watch and listen

| [▶ Follow the Score](https://hugolytics.github.io/yardbird/#follow) | [▶ Loop the Change](https://hugolytics.github.io/yardbird/#loop) |
| --- | --- |
| [![A red marker follows the flute part in dark mode. Watch with sound.](docs/showcase/follow.gif)](https://hugolytics.github.io/yardbird/#follow) | [![Select two bars on the staff and switch between Both and Band. Watch with sound.](docs/showcase/loop.gif)](https://hugolytics.github.io/yardbird/#loop) |
| Listen for the move from A to A♭ as the bass changes. | Hear the guide, play the same two bars alone with the band, then check your entrance. |

[Hear the swing take beside its arrangement](https://hugolytics.github.io/yardbird/#band) · [Compare the montuno mixes](https://hugolytics.github.io/yardbird/#listen)

### Other instruments and styles

The exercise format can teach any instrument or style. Try a singer’s pickup over a pop chorus, muted guitar accents over a funk groove, or two bowings of the same violin étude. Your agent prepares the recording, a part in the player’s written key and a timing map. The current guide reads the first MusicXML part. The built-in jazz scale and chord drills still assume E♭ alto. [See the pitch and format notes](docs/agent-guide.md#write-for-the-player).

## Give your pupils a lesson

Imagine a pupil who plays the right pitches but rushes the second bar. Send [this flute phrase](https://hugolytics.github.io/yardbird/flute/#/offbeat) with one assignment. **“Count “one” silently and play A♭ on the “and”. Record two passes, one with the guide and one with just the band. Can you hear the same space before the A♭?”**

Ask your agent to build a private studio and deploy your assignments behind Cloudflare Access. Once you approve the deployment, use **Invite → Create invitation → Copy link**. Pupils sign in with their invited email. The owner can edit lessons in the browser. Each invitation covers the whole deployed library.

**[Teacher walkthrough · create, deploy, invite and check student access →](docs/teacher-guide.md)**

## Run it locally

The agent takes care of this by default. For a manual authoring install, start with Git, Node.js 24 and [uv](https://docs.astral.sh/uv/). Use macOS or Linux. The full install downloads several gigabytes into isolated environments. The Apple Silicon workflow has been tested on a Mac.

```sh
git clone https://github.com/hugolytics/yardbird.git
cd yardbird
npm run setup
npm run lesson:compose -- first-pass examples/author/sequence.json
npm run demo -- first-pass
```

Open [your first lesson](http://127.0.0.1:4194/my-lessons/first-pass/). This example runs from the public music without a generator account. To try the player alone, use `npm ci` and `npm run demo`, then [open Side Door](http://127.0.0.1:4194/examples/side-door/).

The [authoring guide](docs/agent-guide.md) covers the optional noncommercial MuScriptor model, direct Suno connection, source permissions and musical review. The free public demos need no login.

## How Yardbird compares

| If your main task is… | A good fit | Where Yardbird fits |
| --- | --- | --- |
| Trying a chart in many keys and styles | [iReal Pro](https://www.irealpro.com/) generates accompaniment from chord charts. | Practice a specific recorded performance and move between written variations. A different recorded key needs a matching take. |
| Writing and engraving a score | [MuseScore Studio](https://handbook.musescore.org/) provides notation editing and [playback tools](https://handbook.musescore.org/sound-and-playback). | Export MusicXML, then teach the phrase through listening, repetition and a challenge. |
| Building a course around synced video, notation or tab | [Soundslice](https://www.soundslice.com/teachers/) offers integrated teaching, notation and scanning tools. | Start with one musical brief. Your agent runs the local recognition tools, builds the lesson and can deploy it on your own account. |

## Build with us

[Contributing](CONTRIBUTING.md) · [Playback and loop testing](docs/practice-playback.md) · [Open issues](https://github.com/hugolytics/yardbird/issues) · [Report a problem](https://github.com/hugolytics/yardbird/issues/new)

Reveal.js handles navigation, Verovio engraves MusicXML, Tone.js supports audio playback and BlockNote powers the editor. Run `npm test` and `npm run build:showcase` to check the public examples.

Yardbird’s code is [MIT licensed](LICENSE). Music and third-party dependencies keep their own terms. The public montuno pairs a sax call with accompaniment from a second take. Relay uses a continuous excerpt of a chord-guided Suno recording. Publish only music you have permission to share.
