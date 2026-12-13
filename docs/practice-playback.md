# Practice playback

Choose **Band** for the backing, **Notes** for the written part or **Both** to hear them together. Press **Play** once. Switch sounds while you play, or choose one while paused. A score without a backing has a single **Play notes** button. Choose a guide sound in player settings. The default is vibraphone. The public demo synthesizes a damped mallet when an instrument bank is unavailable.

Press and hold a bar, then drag to the last bar of the phrase. The loop includes both bars and excludes the next downbeat. Clear it to continue through the same recording. You can also use the loop button and tap the two ends of the phrase. A double tap starts playback on a mapped score.

**Band**, **Notes** and **Both** share a clock when a rehearsal has a measured bar map and a matching part. Without a timing map, **Notes** plays separately and **Band** returns to the parked recording. **Both** requires an aligned part or a matching performance. A red note follows the sounding guide. A mapped accompaniment without a lead can follow the bar without claiming you can hear the printed notes. A streaming embed supplies neither a sample clock nor evidence of the harmony.

## Testing a loop

1. Run `npm run dev` and open `/scripts/check-loop-timing.html` on that server. Check the browser console for meter, number of bars, playback rate, attack count, worst error and final error in milliseconds. The test synthesizes its own audio and needs no lesson files.
2. Each case renders 32 repeats with a pickup, rests and a ringing tone, including a deliberately delayed UI frame. Expect 33 attacks and less than 5 ms absolute error after subtracting the first attack.
3. On the instrument, compare the loop with an uninterrupted pass. Test pause, resume, changes to the loop, mix changes, returning to the full track and a system appearance change. Check the pickup and bass attack at the join.

Use measured downbeats with a final boundary. Onsets help cross-check the pulse but cannot tell a syncopated pickup from beat one by themselves. A perfect repeat of the wrong selection is still out of time.

## Hosting

A local recording must be decodable by Web Audio. For AAC recordings on browsers unable to decode AAC into a buffer, the private reader can also use an optional lossless stereo FLAC copy at 32 kHz. Split the **bytes** of that FLAC into two sequential files named by appending `.flac.0` and `.flac.1` to the complete .m4a path. The reader joins those bytes before decoding. The recording is never edited at the split. This keeps individual static files within the host's size limit.
