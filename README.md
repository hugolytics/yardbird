<p align="center"><img src="src/assets/yardbird.svg" alt="" width="90"></p>

# Yardbird

**An interactive practice book for musicians who already play.** Hear a horn call, see where it sits on the staff, then take the horn’s place while the same band keeps playing. Swipe across for a new idea or up for a variation.

[Open the listening room](https://hugolytics.github.io/yardbird/) · [Play the score yourself](#play-the-score-yourself) · [Make a lesson with your own agent](#make-a-lesson-with-your-own-agent)

## Catch the horn call

The tres and piano are already moving when the sax comes in on the **and of one**. Listen for the little shift from minor to major third, written G to G♯ on alto. The horn leaves three bars open. Answer with the same rhythm and give the phrase a different ending.

https://github.com/user-attachments/assets/d305891c-d241-4d3d-840f-1a7d6ccb3a3a

<details>
<summary>Preview the five-note pickup silently</summary>

[![Five notes light up on the alto staff as the horn plays the call](docs/showcase/follow.gif)](https://hugolytics.github.io/yardbird/#follow)

</details>

**Try the two mixes.** Play the sax call once, then switch to **Sax reduced** mid-phrase. Both mixes use the same Suno band at 104 BPM. [Switch mixes in the listening room](https://hugolytics.github.io/yardbird/#listen) · [Read the alto part](examples/side-door/media/side-door.musicxml)

## Loop the quick change

A different band, a different feel. *Corner Pocket Relay* swings between concert F7 and B♭7 at 152 BPM. Tap the first two bars on the staff. On alto, let F♯ slip down to F as the chord changes. Once that feels good, delay the F by an eighth note. The moving bar shows where the band is. The written line is yours to play.

https://github.com/user-attachments/assets/175304ca-26f0-4111-a278-a49b05d34914

<details>
<summary>See where to tap on the staff</summary>

[![Selecting bars one and two on the score and playing through the loop](docs/showcase/loop.gif)](https://hugolytics.github.io/yardbird/#loop)

</details>

[Play eight bars with the swing band](https://hugolytics.github.io/yardbird/#loop) · [Read the alto part](examples/side-door/media/relay.musicxml)

## Play the score yourself

With Node.js 24 or later, run these commands to open the same score and controls shown above.

```sh
git clone https://github.com/hugolytics/yardbird.git
cd yardbird
npm ci
npm run demo
```

Open [the local practice book](http://127.0.0.1:4194/examples/side-door/). Press **Play bars 1–4**. Switch mixes on the horn call, or move right to Relay and use **Select loop** to tap both ends of a phrase. The first run downloads Verovio, the library that engraves the score.

## Make a lesson with your own agent

Give a coding agent access to your local Yardbird checkout. It can write a lesson using ordinary files. The starter includes two scores, two bands and working bar timings, so you can try this with just your instrument.

**Paste this into your agent:**

> Make me a ten-minute E♭ alto lesson on hearing the quick change. Run `npm run lesson:new -- quick-change`. Work in `my-lessons/quick-change/`. Use the included Relay band. Start by having me play the thirds of D7 and G7 in two bars. Write that on the staff. Then give me a four-bar call and response, and a harder variation where I land on the new third an eighth note late. Show the concert changes alongside the alto key. Give each exercise a clear listening target and a loop I can select. The band leaves the sax part to me, so follow the bars. Run the lesson check, open it locally, try the loop, and give me the link.

**Bring your own music.** Drop your recording and MusicXML in the new lesson’s `media/` folder. Tell your agent which instrument you play, what you want to hear or play differently, and which passage to use. For example, “Use my rehearsal take. Give me the two bars before the bridge, first with just the guide tones, then with the rhythm our trumpet player used.”

| In your new lesson | What your agent changes |
| --- | --- |
| `lesson.json` | Groups slides into topics and deeper variations. Each slide holds a cue, its score excerpt and the range to play. |
| `media/*.musicxml` | Holds the notes you read. Write for the player’s instrument and label the backing in concert pitch. |
| `media/*.mp3` and `spineBands` in the manifest | Connect a recording to its measured bar starts. Use bar-follow for backing alone. Add note timings when the recorded lead matches the score. |

Run `npm run lesson:check -- quick-change` to validate the lesson structure. Stop the previous demo with Ctrl-C, then run `npm run demo -- quick-change` and open [your new lesson](http://127.0.0.1:4194/my-lessons/quick-change/). Personal lessons stay in a Git-ignored folder. The listening check is musical: play through each change and loop the join by ear.

## Under the hood

Reveal.js handles sideways and deeper navigation, Verovio engraves MusicXML, and BlockNote powers the editor in the authoring app. Start from the [playable lesson manifest](examples/side-door/lesson.json) or explore the [desktop and iOS agent-pairing proposal](https://github.com/hugolytics/yardbird/issues/7).

See [Contributing](CONTRIBUTING.md) for the branch and pull-request workflow.

## Credits and license

Yardbird’s code is [MIT licensed](LICENSE). The listening examples are excerpts of Suno recordings. The montuno pairs a sax call from one take with the rhythm section from another. Relay uses a continuous excerpt of a chord-guided swing performance. Verovio and the other dependencies retain their respective licenses.
