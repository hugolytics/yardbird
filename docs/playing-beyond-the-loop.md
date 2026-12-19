# Playing beyond the loop

Start on the exercise. Switch performances on the same beat, or turn Loop off to keep playing. The staff remains visible until the last written note or rest passes. The chord chart then follows the performance in the player's key. Tap a bar to move there. Tap Loop to return to the exercise.

## Author a mapped take

Use a scored practice band with a straight, bar-timed recording map and one visit per printed bar. Set its default cue and file to the first take. Give the band an `arrangements` array with one entry per performance. Each entry supplies its own recorded times. The following miniature illustrates a two-bar exercise starting at bar two of a longer take.

```json
{
  "id": "space",
  "label": "Space",
  "title": "After the break",
  "file": "media/after-the-break.m4a",
  "tempo": 120,
  "first": 2,
  "times": [0.02, 2.01, 4.03, 6.01, 8.04],
  "changes": ["Am7", "Dm7", "G7", "Cmaj7 A7"]
}
```

- Use one measured downbeat per bar and a final end time in seconds. Include every verified bar, even repeated changes. The example's exercise occupies 2.01–6.01 seconds.
- Use the student's written chord symbols. Space-separated symbols divide a bar equally. Use a separate score for uneven splits.
- Compare the exercise bars to the score before assigning the file. The second take can enter at a different bar and tempo. Its exercise must still have the same written chords and meter.
- Keep the original file intact. Verify the entire playable window, including lead activity, the transition out of the phrase and the final chord. Leave uncertain material out of the window.
- Check Band, Both and Notes. The written part ends with the exercise. A chord chart never implies a transcribed solo. Listen to the trade without the guide and make sure a player can answer.
