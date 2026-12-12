<p align="center"><img src="src/assets/yardbird.svg" alt="" width="90"></p>

# Yardbird

**Swipe up and the band keeps playing. Swipe left and you’re in a different groove.** Yardbird is a practice book you can play through with a horn in your hands. You can also give your own agent a musical problem and have it build the lesson, from the backing arrangement to the notes on the staff.

**[Play Side Door in your browser →](https://hugolytics.github.io/yardbird/)** · [Make a lesson with your own agent](#make-a-lesson-with-your-own-agent)

https://github.com/user-attachments/assets/e045345b-d1d5-4c2f-a9c0-3495a97c9ebb

<details>
<summary>Preview the two swipe directions silently</summary>

[![Swipe up to answer the horn, then left to play with the swing band](docs/showcase/two-ways.gif)](https://hugolytics.github.io/yardbird/)

</details>

### Pick a place to start

| | Montuno · 104 BPM | Swing · 152 BPM |
| --- | --- | --- |
| **First pass** | [Catch the horn’s five-note pickup](https://hugolytics.github.io/yardbird/play/#/the-pickup) | [Play across the quick change](https://hugolytics.github.io/yardbird/play/#/relay) |
| **One swipe deeper** | [Answer on the same offbeat](https://hugolytics.github.io/yardbird/play/#/the-answer) | [Make the third land an eighth late](https://hugolytics.github.io/yardbird/play/#/late-landing) |

Start the montuno and swipe **up** while the tres is playing. The next page gives you a written answer, and the band stays exactly where it was. Swipe **left** when you’re ready for swing. Start the new band and try the same trick of changing where a note lands. On a keyboard use **↓** and **→**.

### Where did that swing band come from?

The agent wrote a 152 BPM guide with one bar of F7 and one of B♭7, with walking bass, piano voicings and swung ride. Suno generated the performance from the guide. The agent checked the bass movement and marked the downbeats on the returned take. Those marks are what let you loop the change by tapping the staff. [Hear the result beside its band brief](https://hugolytics.github.io/yardbird/#band) · [Use the brief with your agent](docs/showcase/relay-brief.json)

<details>
<summary>Watch the sax follow-along and the two-bar loop</summary>

**Follow the sax.** The five-note call lights up on the alto staff, then leaves three bars for your reply. [Switch between the sax and sax-reduced mixes](https://hugolytics.github.io/yardbird/#listen).

https://github.com/user-attachments/assets/d305891c-d241-4d3d-840f-1a7d6ccb3a3a

**Choose a loop on the score.** Land on F as written G7 arrives, then try it an eighth late.

https://github.com/user-attachments/assets/175304ca-26f0-4111-a278-a49b05d34914

</details>

## Run it locally

For local playback or authoring, start with Node.js 24 or later.

```sh
git clone https://github.com/hugolytics/yardbird.git
cd yardbird
npm ci
npm run demo
```

Open [the local practice book](http://127.0.0.1:4194/examples/side-door/). Press **Play bars 1–4**. Switch mixes on the horn call, or move right to Relay and use **Select loop** to tap both ends of a phrase. The first run downloads Verovio, the library that engraves the score.

## Make a lesson with your own agent

Give a coding agent access to your local Yardbird checkout. It can write a lesson using ordinary files. The starter includes written variations, two bands and working bar timings, so you can try this with just your instrument.

**Paste this into your agent:**

> Make me a ten-minute E♭ alto lesson on hearing the quick change. Run `npm run lesson:new -- quick-change`. Work in `my-lessons/quick-change/`. Use the included Relay band. Start by having me play the thirds of D7 and G7 in two bars. Write that on the staff. Then give me a four-bar call and response, and a harder variation where I land on the new third an eighth note late. Show the concert changes alongside the alto key. Give each exercise a clear listening target and a loop I can select. The band leaves the sax part to me, so follow the bars. Run the lesson check, open it locally, try the loop, and give me the link.

**Ask for a backing, too.** Give an agent that has access to a music generator the [Relay brief](docs/showcase/relay-brief.json). Ask it to change the chord pair, key or groove, render a guide, generate a take and check the recorded changes before mapping a loop. The public lesson plays the finished recordings locally. Generating new Suno audio requires your own connected account.

**Bring your own music.** Drop your recording and MusicXML in the new lesson’s `media/` folder. Tell your agent which instrument you play, what you want to hear or play differently, and which passage to use. For example, “Use my rehearsal take. Give me the two bars before the bridge, first with just the guide tones, then with the rhythm our trumpet player used.”

| In your new lesson | What your agent changes |
| --- | --- |
| `lesson.json` | Groups slides into topics and deeper variations. Each slide holds a cue, its score excerpt and the range to play. |
| `media/*.musicxml` | Holds the notes you read. Write for the player’s instrument and label the backing in concert pitch. |
| `media/*.mp3` and `spineBands` in the manifest | Connect a recording to its measured bar starts. Use bar-follow for backing alone. Add note timings when the recorded lead matches the score. |

Run `npm run lesson:check -- quick-change` to validate the lesson structure. Stop the previous demo with Ctrl-C, then run `npm run demo -- quick-change` and open [your new lesson](http://127.0.0.1:4194/my-lessons/quick-change/). Personal lessons stay in a Git-ignored folder. Finish by playing through each change and listening to the loop join.

## Under the hood

Reveal.js handles sideways and deeper navigation, Verovio engraves MusicXML, and BlockNote powers the editor in the authoring app. Start from the [playable lesson manifest](examples/side-door/lesson.json) or explore the [desktop and iOS agent-pairing proposal](https://github.com/hugolytics/yardbird/issues/7).

See [Contributing](CONTRIBUTING.md) for the branch and pull-request workflow.

## Credits and license

Yardbird’s code is [MIT licensed](LICENSE). The listening examples are excerpts of Suno recordings. The montuno pairs a sax call from one take with the rhythm section from another. Relay uses a continuous excerpt of a chord-guided swing performance. Verovio and the other dependencies retain their respective licenses.
