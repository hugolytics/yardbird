---
name: plan-practice-backing
description: Use when planning, creating or revising a musical exercise, warm-up, ear test, solo, groove, trade or recall test that may require accompaniment, even if the musician never asks for a backing track.
---

## When Suno fails

For Yardbird practice, use a verified Suno performance unless the musician explicitly chose another backing for that task. A sampled piano, MIDI render, programmed rhythm section, another recording, or an unrelated groove cannot replace a missing Suno band. This applies to defaults, alternates, warmups, replies, loop release and cold starts. A separately muted Notes guide may demonstrate the written part. Original recordings and teaching clips belong on listening controls.

Report a missing or rejected take to the musician immediately. Record the affected tunes, stage, receipts, outstanding cost and exact next action. Dispatch an independent recovery agent to check account, library and exports while continuing the musical work. Check a known-good clip on the intended account. Reconcile job IDs, library search, generation status and local files. Respect the approved budget and public-sharing scope. Charge unresolved attempts against the ceiling and never duplicate a pending job. Retry through supported tools with a musically revised guide where appropriate. Never spend download credits without authorization.

Before release, verify the exported clip ID, exact local file, audible arrangement, complete harmony, groove, downbeat, solo space and continuation. Test Band alone and Both through a real reply. A timing pass alone cannot approve the band. If recovery fails, hold the affected release and keep the last published version intact. Continue with private scores, sourced studies and independent checks. Tell the musician what is still blocked. Only their explicit choice can change the accompaniment requirement.

# Match the band to the task

At planning and after edits, decide what the musician needs to hear during each turn. Output one **backing decision per exercise**, grouped by shared take. Keep production details off the slide.

| Need | Decision and handoff |
| --- | --- |
| Source comparison, a cappella or intentional silence | **source** or **none**. Identify the source or reason. |
| A checked take fits the task | **reuse**. Record file, covered bars, measured boundaries, key, tempo and layer. Unknown evidence means verify first. |
| Only the written example changes | **reuse + guide**. Score a separate timed part. Keep the band running. |
| Wrong harmony, meter, tempo, missing arrival, intrusive lead or no suitable band | **generate** the missing material. Keep useful existing passages. |

A source solo belongs only with its matching transcription or an explicit listening comparison. When the pupil changes the lick, the rhythm or the reply, check the lead is gone. Supply an independent continuous band, or a verified lead-free section. Keep the source available separately. A common key or the same tune title cannot establish a match.

For a standard, compare the proposed band with the [independently verified full form](../make-a-lesson/repertoire.md), including bridge, split changes, ending and return. Label substitute changes as a separate transfer after the player has learned the requested tune.

## Required output

For each new performance save a private JSON file following [the complete guide example](../../examples/author/backing.json). For a text-only handoff give the same concrete values compactly. Include both ordered charts, signed transposition, goal, slide IDs, pulse unit, feel, instrument roles, exclusions, duration and complete cycles, count-in, loop, model and reply bars, variation, checks and fallback. Identify what the band plays during the pupil’s silence.

**REQUIRED SUB-SKILL:** Use [checking-suno-backings](../checking-suno-backings/SKILL.md) for generated takes. Follow [generation and review](../../docs/agent-guide.md#backing-decisions). In a build, prepare the original concert guide, generate through the authorized direct account, audit the result, attach the checked recording and test playback. For a planning request stop at the brief. If unavailable, keep the brief pending with the specific blocker.

## Common mistakes

- **Ear test.** Match accompaniment on the changing and unchanged pair. Hide the answer. Preserve a whole destination bar for a cadence.
- **Groove.** Keep pulse and accents stable. Fit the full displaced cycle across the seam.
- **Trade.** Keep the lead out of the backing. Make separate worked, calls-only and band-only passes. Confirm the guide releases before the reply.
- **Recall.** Reuse the same take with aids removed. A new performance adds a variable.

## Plan two different amounts of space

For a harmony or improvisation task, plan a sparse take first. Write the bass arrivals and give the comping instrument the third and seventh where they distinguish the chords. Plan a second performance with a short answer in a specified gap. Leave the student's reply bars empty of foreground melody on both. A different tempo can be useful but does not count as a different musical role. Keep percussion-only takes for rhythm or deliberate internal-hearing tests.

Write out each beat in a split bar. For example, a descending chord on beats 1, 2, 3 and 4 followed by a whole bar of dominant is an eight-beat cell. Record the precise phrase start, the release point and the subsequent written changes for each take. Include two fields in the private handoff for each slide and take.

- **Exercise** — which occurrence fits the staff, the entry bar, pickup, split changes, phrase end and space to answer.
- **Loop off** — what the player should hear and see next, which substitutions are acceptable after the phrase and where playback must stop. Mark this pending until the exported performance is measured and heard.

Before delivery, replace predictions with the observed written chart and boundaries. Use [the player contract](../../docs/playing-beyond-the-loop.md) to check both paths. A correct phrase alone never clears a full performance.

## Check the player's downbeat

Prepare the [automatic downbeat check](../../tools/suno-backing-audit/README.md#automatic-lesson-checks) for every recorded backing, regardless of provider. Give each take its own playback file, full bar grid including the end, meter and chart. For written arrangements include the instrument’s written-to-concert interval. Keep pickups and intro time on the recording clock. Run `npm run lesson:check -- ID` again after changing the band or map.

Before accepting a take, **listen to Band alone, then Both from the same cue** on the finished slide. Count the pickup against bass, percussion and harmonic arrival. Check the guide entrance, middle, last change and two loop returns. Repeat for each variation and after edits. Record what you heard separately from measured onset and drift results. If you cannot hear both, keep the listening check open, save the comparison, and say so. Follow [the listening check](../../docs/phrase-design.md#find-one-before-teaching-the-phrase).
