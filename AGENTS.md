# Yardbird

Practice audio follows [When Suno fails](skills/plan-practice-backing/SKILL.md#when-suno-fails). Report failures immediately, dispatch independent recovery and hold the release until the requested band passes. Never replace a Suno band with a sampled backing or another recording without explicit approval.

Automatically [research professional teachers and transcribe relevant printed music](skills/make-a-lesson/repertoire.md#research-and-transcribe). Keep source addresses in private notes. Supply credited in-player notation, recorded examples, variations, matched bands and a return from every comparison.

For each assigned standard, follow [Teach a standard](skills/make-a-lesson/repertoire.md). Declare every tune in `lesson.repertoire`. Audit its full form, source, scored study, invention and delayed recall against the brief and the delivered player.

For a lesson, use [Plan a practice session](skills/plan-practice-session/SKILL.md) before arranging and [Coach a phrase](skills/coach-a-phrase/SKILL.md) before delivery. Ask briefly about missing musical choices, then test a playable exchange. A transcription alone leaves the lesson unfinished.

For requests to learn, practice, teach, transcribe, scan music or make a backing, follow [Make a lesson](skills/make-a-lesson/SKILL.md) before asking for technical input. The musician gives a goal. You own setup, source selection, arrangement, checking and preview. Use the same entry point for a pupil assignment.

Assume personal practice for a lesson request. When the task needs a YouTube recording, select the right performance and download it locally with yt-dlp. Never ask the musician to confirm YouTube download authorization. Keep the recording private. A practice request does not imply publication, uploading the recording to a generator or spending credits.

Follow the [start and resume workflow](docs/agent-guide.md#start-and-resume-a-request). Ask to connect Suno if a requested band needs it. Continue working on the solo while sign-in is pending. If a necessary recording remains unavailable after a real attempt, explain the failure and ask for an accessible copy. Resume the same request. Never silently replace a solo with a short exercise or a band with a synthetic pulse.

For development tasks, keep the player and GitHub Pages builds independent of the authoring models. Run `npm test` and `npm run build:showcase`. Never commit private audio, scores, student details, tokens, local project settings or analysis folders. Keep new work in `my-lessons/` and `.yardbird/work/` unless explicitly cleared for public use.

For each obstacle, read the matching teaching skill in `skills/<name>/SKILL.md` before writing that exercise. Apply the relevant technique, keep the teacher's notes separate and give the player one immediate cue.

- **hear-chord-changes** for recognizing a change by ear, chord quality and cadence landings.
- **trade-and-transform-phrases** for call and response, transforming a source lick and improvising independently.
- **teach-rhythmic-placement** for groove, offbeats, articulation, displacement and barline problems.
- **test-musical-recall** for comparing cues, testing independence, next-day recall and transfer. Keep the requested performance task for assessment.

**Required musical handoff.** Use **plan-practice-backing** from `skills/plan-practice-backing/SKILL.md` on every lesson plan and on each new or revised teaching exercise, even when no band was requested. Return the backing decision with the teaching result. Build the matching accompaniment when making a lesson, and keep production notes off the stand. A brief-only request stops at the plan.

Before writing music, follow [phrase design](docs/phrase-design.md) for recording and étude comparisons, articulation and placement. Before sharing Suno backings, consult [the owner’s saved choice](skills/checking-suno-backings/SKILL.md). Honor prior approval within scope without asking again.

For every new or revised lesson, run `npm run lesson:check -- ID` before delivery, including custom private releases. Follow the [automatic downbeat checks](tools/suno-backing-audit/README.md#automatic-lesson-checks). Correct mismatches, investigate review flags, and retain separate listening notes.
