<p align="center"><img src="src/assets/yardbird.svg" alt="" width="90"></p>

# Yardbird

**An interactive practice book for musicians who already play.** Pick up your horn, hear a phrase over the band, and stay on the two bars that need another pass. Swipe sideways for a new topic or up to explore another way to play the same idea.

[Watch and listen to *Side Door*](https://hugolytics.github.io/yardbird/) · [Run the interactive demo](#play-it-yourself) · [What's in development](https://github.com/hugolytics/yardbird/issues)

[![Yardbird follows the alto part through four bars of Side Door. Click to watch with sound.](docs/showcase/follow.gif)](https://hugolytics.github.io/yardbird/#follow)

## Four bars to try on your horn

*Side Door* is an original miniature for this release. The organ plays the written alto line over walking bass, comping keys and brushed percussion. Enter on the **and of one**. In the third bar the pickup returns. Keep its rhythm and give the last bar your own ending.

| Try it | Listen or watch |
| --- | --- |
| Follow the **written alto** through Am7 → D7 → Am7 → E7. The concert changes are Cm7 → F7 → Cm7 → G7. | [Watch the eight-second performance](https://hugolytics.github.io/yardbird/#follow) |
| Select the last two bars on the staff. Hear the band come back around while you try another ending. | [Watch the loop selection](https://hugolytics.github.io/yardbird/#loop) |
| Hear the phrase once, then take the lead yourself. Both mixes use the same backing performance at 120 BPM. | [Compare guide and backing](https://hugolytics.github.io/yardbird/#listen) · [Alto MusicXML](examples/side-door/media/side-door.musicxml) |

## Play it yourself

With Node.js 24 or later installed:

```sh
git clone https://github.com/hugolytics/yardbird.git
cd yardbird
npm ci
npm run demo
```

Open [the local demo](http://127.0.0.1:4194/examples/side-door/). Choose **Play bars 1–4**, switch to **Band only**, or choose **Select loop** and tap the first and last bars. The first run downloads the pinned Verovio engraving library.

## Inside the practice book

- **Lesson paths.** Reveal.js lays out topics horizontally and variations vertically. Arrow keys, touch gestures and on-screen controls follow the same lesson structure.
- **Scores that play along.** Verovio engraves MusicXML at reading time. Recording maps tie the staff to specific performances, including pickups and repeat visits.
- **Lesson authoring.** A BlockNote editor and local agent tools work with lesson blocks, listening cues and practice tasks. The optional Cloudflare reader handles authenticated access and owner edits.
- **Experiments.** A local study explores expanding a two-bar chord transition back into a chorus. The [desktop and iOS app proposal](https://github.com/hugolytics/yardbird/issues/7) tracks the longer-term goal of pairing your own agent to author exercises.

For an existing private library, supply its manifests in `data/`, scores and recordings in `public/media/`, and local mappings in `private-config/`. Run `npm run dev` for the authoring app. The original book recordings, personal transcriptions, reader feedback and production settings stay with their owners.

For the branch, test and pull-request workflow, see [Contributing](CONTRIBUTING.md).

## License

[MIT](LICENSE) covers the Yardbird code and the original *Side Door* example. Verovio and other dependencies retain their respective licenses.
