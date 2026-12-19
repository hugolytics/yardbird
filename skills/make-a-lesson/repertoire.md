# Teach a standard

Apply this to **each tune the player expects to learn**, even in a collection. List those tunes from the brief before choosing bands. A passing reference, listening comparison or named technique étude does not turn another piece into an assigned standard.

## Research and transcribe

1. Search for named players teaching the exact musical problem. Open original teacher lessons, blogs, workshops or videos, including the user’s references. Verify who is teaching and what they actually demonstrate. A recording credit or search snippet alone is insufficient. Prefer two independent methods that suggest different choices on the same phrase. Compare the rhythm, harmony, release and effect of at least two études bar by bar.
2. Keep a private ledger with teacher, work, source URL or ID, page and system or timestamp, printed and sounding keys, exact bars, what was heard, uncertainties, intended change, rehearsal harmony and destination slide. Credit teacher, work and passage in readable text beside each playable example. Separate the musician’s own drill from the new application. Keep links out of the student path.
3. Inspect the printed page visually at adequate resolution. Choose a musically complete passage. Enter pitches, octave, spelling, accidentals, rhythm, pickups, chord positions, ties, articulation and rests in local MusicXML. Check every event back against the original and play the rendered part. Verify key and octave after transposition. Label the transcribed bars, the source harmony and any reharmonization or new material. A screenshot, prose summary or invented exercise alone cannot stand in for the selected score. For verbal instructions with no written music, supply a credited written realization. Keep restricted sources private.
4. Put the excerpt on the stand where the teacher is introduced. Include the sounding model, then vary one decision, write space for an answer and bring the idea back at a hard join in the standard. If another tune intervenes, let the player compare the same gesture over both bass lines and hear the return. Audition each with a measured band. Vary the performance where the musical task benefits. Keep the time and accompaniment fixed for a direct A/B comparison. Use another verified take for transfer or a different feel.
5. On a phone and tablet, open the exact deep link, move down through the example, variation, reply and return, and check the actual staff, paging, guide, mix, chord changes and available shortcuts. Check teacher credits are visible. Close any external browser and confirm the lesson remains self-contained. Record failures and repairs. A tune title, a credit and a playable loop alone cannot establish that the player is learning the tune.

## Before arranging

1. Choose the take and chart version. Identify the tune, writer, player and musical setting. Explain the problem this piece poses. Pin a timed entrance, one defining part of the head or riff, a solo gesture, the difficult change and the return. Check those locations against the performance and a reliable chart or transcription. Record differences, pickups and uncertain pitches. Label source transcriptions, reductions, original études and rehearsal arrangements accurately.
2. Count the **entire** form independently of the available backing. Write out section lengths, repeated bars, split changes, first and last endings and the return. Keep both concert and player keys. An eight-bar cycle can be a whole tune or a fragment of a thirty-two-bar form. Verify which. Make each section and the hard joins visible in an unfolded staff with rehearsal marks and a working guide. Page the score internally. Point to a particular bar in the explanation.
3. Match each practice band in order, key, harmonic rhythm and actual sounding changes. An alternate groove or substitute progression can be a later transfer. Give it its own name and task. Keep the requested tune on its own form. Preserve the full written route if a band is unavailable, state which performance is pending and continue the other work.

## At the stand

- Give the player a musical reason to listen, then let them play an identifying idea. Pair the source with a readable phrase or reduction and position it on the form. A focused listening-only stop is welcome. Lead it into a scored action. If the task is to learn the head or solo, provide that requested music as well.
- Explain what a restriction does to a line. For example, on a Dorian vamp held for sixteen bars, show two answers over a change up a semitone. In one, move the whole cell. In the other, retain a common pitch and change just its neighbour. Name its changed function, explain the audible effect, then ask for a third solution with a fixed rhythm. Show the return home under the same restriction.
- Put research under the fingers. Compare two relevant études by bar for the lesson. Cite the passage and teach the borrowed technique in an actual playable example on the tune. For each tune, develop an original or sourced étude beyond the opening drill. Show how a motif survives the contrasting section or turnaround. Label the model, then vary one thing audibly, supply a counted empty response and set a constrained invention with more than one viable answer.
- Give the player usable sheet music at the point of action. On the independent chorus, show a route through **this** form with targets and rests. Mute the model and specify what can change, what must stay, an audible pass condition and one repair. For delayed recall, name the exact earlier task. Let the player try cold, then see the matching score in one tap, identify the missed join and retry from two bars earlier. Transfer only after that comparison. Avoid a chain of bare prompts or the same short lick relabelled as several studies.

## Save and check each route

Add one entry per assigned standard to `lesson.repertoire` in the finished manifest or top-level `repertoire` in the composition spec. The example uses an original eight-bar cycle. Supply **every written bar**, including repeats, in performance order. Spaces separate equally timed chords within a bar. Each role names a slide ID.

```json
[{
  "title": "Homeward",
  "writtenBars": ["Dm7", "Dm7", "G7", "G7", "Cmaj7", "Cmaj7", "Em7 A7", "Dm7"],
  "source": "hear-homeward",
  "form": "homeward-route",
  "etude": "homeward-line",
  "variation": "homeward-later",
  "reply": "homeward-answer",
  "chorus": "homeward-own",
  "recall": "homeward-cold",
  "teachers": [
    {"teacher":"Teacher A","source":"Workshop A","passage":"04:20","idea":"Delay the third","kind":"video","slide":"homeward-later"},
    {"teacher":"Teacher B","source":"Study B","passage":"bars 1–8","idea":"Keep a common tone","kind":"score","slide":"homeward-line"}
  ]
}]
```

- Replace all placeholders with verified references. Use `video`, `article`, `workshop` or `score`. Use `score` for printed notes, with “Transcription” in the local staff label. Use a written realization for a workshop with verbal directions. The normal check requires two teachers, two works and distinct scored examples in the topic. It checks staff events, visible credits and timing. A reviewer must verify authorship and the printed passage.
- For a collection use one contiguous `topic` per tune, starting with the recording. Keep Contents accessible at the end. For a single tune with several substantial sections, list their unique topic keys in that entry’s `topics` array including the form. Keep each section together with multiple pages.
- Use a timed local listening entry for `source`. Use a visible `engravedExcerpt` on each scored task with a monophonic first part, MusicXML harmony, measured `recordedScore`, matching band changes and an `audioCue` covering the part. Use the printed chord suffix in `kind text` for altered harmonies. Check every arrangement's `first` and written `changes`. For a single band use written `changes` or concert `concertChords`.
- Both `form` and `chorus` must span the whole chart. The full `form` may double as the `etude` if musically developed. The étude needs at least six sounded bars, twelve attacks and three distinct bars. Give `variation` its changed notes and `reply` at least one full bar of written rests. Other roles use distinct slides. For a deliberately hidden page on `chorus` or `recall`, set `keyIntro` directly to the matching scored form or étude so the player can check the attempt immediately. A hidden chorus must reveal the complete form. If a band plays under a hidden page, supply its measured `barTimes` and matching changes. Test the actual link and return path.
- Run `node scripts/repertoire.mjs LESSON-ID` for a focused check and `npm run lesson:check -- LESSON-ID` before delivery. The normal check runs this automatically when the metadata is present. Unrelated material may omit the field. For an unsupported notation or playback format, preserve the chart and record the pending verification. Never delete an entry or shorten a chart to make validation pass.

## Final musical audit

Reconcile the brief against every entry. From a cold link, inspect the **delivered** screens and scores, listen in Band and Both, and follow the source, complete route, contrasting passage, variation, answer, independent and delayed attempts. Save the exact bars, slide IDs, what to listen for, likely error, repair and evidence under the request. Ask whether a player can explain the change, predict the next landing and invent another solution there. If a cue would work unchanged on any vamp, teach the missing decision and show it on the staff. Report unresolved evidence separately.

The automated check compares notation, maps and declared charts. It cannot infer the correct chart from a title, hear the actual changes, judge the explanation or establish that a pupil learned the tune. Perform these reviews separately.
