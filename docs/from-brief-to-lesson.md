# From “teach me that solo” to the music stand

> I love the little saxophone entrance. Teach me to play it, then leave me space to answer.

**[Hear the call](https://hugolytics.github.io/yardbird/#listen) · [Play the score](https://hugolytics.github.io/yardbird/play/) · [Try the answer](https://hugolytics.github.io/yardbird/play/#/the-answer)**

The musician supplies the idea. The agent follows [Yardbird’s lesson instructions](../skills/make-a-lesson/SKILL.md) and runs the tools. Here are three short examples from the public music. We ran the recognition tools back over the published examples so you can compare their output with a known score. These are separate examples, each showing a different part of the process.

## 1. Find the performance and take a phrase apart

A song title rarely identifies a solo. A search for *Recado Bossa Nova* returned both an [8:12 remaster](https://www.youtube.com/watch?v=tmIY3CwAUvA) and an [8:14 release](https://www.youtube.com/watch?v=jnM_zW7JoH0) on Hank Mobley’s channel. The agent checks the edition and the player before putting timestamps on anything. For personal practice, it downloads the take locally with yt-dlp or uses a recording you supply. The example below uses **Side Door**, our public montuno, so you can follow the whole phrase here.

[![Follow the red notes in the opening sax call, then move to an answer over the same groove](showcase/two-ways.gif)](https://hugolytics.github.io/yardbird/play/)

We separated the sax with [FiloSax](https://huggingface.co/xavriley/demucs_v3_saxophone_separation) and ran [MuScriptor](https://github.com/DamRsn/muscriptor.cpp) on both the original and the isolated channel. The isolated reading placed these five attacks in the first bar.

| Onset in the clip | Sounding note | Written for E♭ alto |
| --- | --- | --- |
| 0.30 s | G4 | E5 |
| 0.57 s | B♭4 | G5 |
| 0.85 s | B4 | G♯5 |
| 1.46 s | D5 | B5 |
| 1.84 s | E5 | C♯6 |

**What makes this worth learning?** The sax waits for the “and” of one, then nudges the minor third up a semitone to the major third. Take out that wait and you change the character of the whole call.

The model also suggested a high G at the very start and kept reporting notes in the space reserved for the player. Conditioning a model on sax can make it assign other instruments to the sax part. The agent compares the mix, the isolated track and the phrase before keeping a note. The [edited events](../examples/author/call.json) put the rhythm on a readable grid. The [written part](../examples/side-door/media/side-door.musicxml) adds chord symbols. An isolated stem is useful evidence even if it would make a poor backing.

**Try it.** Play the call with **Both**. Watch the red marker, then switch to **Band** and keep the pickup. Swipe up for a possible answer. Next time keep the rhythm but end on a different chord tone. The band keeps playing. A longer solo works the same way, with a guide to each section and its variations.

## 2. Give the player a band

> My flute student knows the notes. Can we hear what happens when the harmony moves?

For [Corner Pocket Relay](https://hugolytics.github.io/yardbird/#band), the [arrangement brief](showcase/relay-brief.json) asks for F7 and B♭7 at 152 BPM. The installed guide writer makes a four-minute MIDI arrangement with separate bass, piano and drum parts. The agent uses a connected Suno account for the performance. It asks for short piano responses so a player can hear their own entrance. The MIDI is the direction for the band. The public player uses a short excerpt of an existing Suno recording.

**Check what came back.** The pulse estimate was 152 BPM. The strongest bass pitch averaged over each whole bar alternated A and D. Those are the thirds. Checking the first attack separately gave F, B♭, F, B♭ across both four-bar passes. That confirms the root movement in this excerpt. The agent still checks the chord colors, rhythm, space and loop seam. The [timing map](../examples/author/relay-chart.json) follows the actual take.

[Play the flute lesson](https://hugolytics.github.io/yardbird/flute/). Start with A, the third of F7. Drop to A♭, the seventh of B♭7. Now [delay A♭ by an eighth](https://hugolytics.github.io/yardbird/flute/#/offbeat). Finally [trade four bars](https://hugolytics.github.io/yardbird/flute/#/trade) with the band. These three exercises come from [one small lesson plan](../examples/author/sequence.json).

A verified sax overdub can supply the model line. When the backing has no lead, Yardbird plays the written guide on the same downbeats. An unrelated performance needs its own map.

## 3. Start with a printed page

> My pupil has this page for Friday. Can you make the difficult bars playable on a phone?

[![The eight-bar flute exercise used in the recognition check](../examples/author/flute-page.png)](https://hugolytics.github.io/yardbird/flute/#/trade)

We passed this page through [HOMR](https://github.com/liebharc/homr). It returned eight bars and 31 pitched notes. The rhythm and staff positions lined up. It missed E♭ in bars 5 and 7. Both matter because that flat is the sound of F7. The agent checks accidentals, ties, rhythms and endings against the original before building exercises. [Compare the corrected score](../examples/half-step/media/half-step.musicxml) or [open it on a phone](https://hugolytics.github.io/yardbird/flute/#/trade). The notation reflows because the page became editable music.

[Ask for your own lesson](../README.md#make-a-lesson-with-your-own-agent) · [Inspect the tools](agent-guide.md) · [Invite a pupil](teacher-guide.md)
