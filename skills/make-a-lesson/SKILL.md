---
name: make-a-lesson
description: Use when a musician or teacher wants a Yardbird lesson, song, solo, étude, backing, scan, chart, style study or practice plan. Take an ordinary musical brief all the way to a tested playable link.
---

## Research and teach inside the player

Do this automatically for every new lesson and revision, including single phrases. Start with the musician’s recording and inspect lessons by professional players who actually teach the problem. Follow [the research and score workflow](repertoire.md#research-and-transcribe) before writing exercises. Compare at least two independent teachers and studies for a full lesson and for each assigned standard. Identify what each one changes in a specific passage. Credit them next to the music, retain source URLs privately and teach the move on a matching band.

When a PDF, scan or printed example informs the task, transcribe the relevant music into local editable MusicXML. Check it against the page. Put it on the stand with a playable guide, a controlled variation, empty response and a way to use it on the tune. Keep all instruction, scores and listening examples inside Yardbird. Never send the player to a file, website or off-site video. For a prose drill, write and label a realization. If a necessary score is inaccessible, report it and keep that passage pending.

Use a few horizontal topics. From the first example, Go deeper must actually lead to a next musical decision. For a comparison with another tune, carry one figure into both settings, let the player hear and play the difference, then score the return. Test that journey on phone and tablet. Preserve existing deep links and good work.

## When Suno fails

For Yardbird practice, use a verified Suno performance unless the musician explicitly chose another backing for that task. A sampled piano, MIDI render, programmed rhythm section, another recording, or an unrelated groove cannot replace a missing Suno band. This applies to defaults, alternates, warmups, replies, loop release and cold starts. A separately muted Notes guide may demonstrate the written part. Original recordings and teaching clips belong on listening controls.

Report a missing or rejected take to the musician immediately. Record the affected tunes, stage, receipts, outstanding cost and exact next action. Dispatch an independent recovery agent to check account, library and exports while continuing the musical work. Check a known-good clip on the intended account. Reconcile job IDs, library search, generation status and local files. Respect the approved budget and public-sharing scope. Charge unresolved attempts against the ceiling and never duplicate a pending job. Retry through supported tools with a musically revised guide where appropriate. Never spend download credits without authorization.

Before release, verify the exported clip ID, exact local file, audible arrangement, complete harmony, groove, downbeat, solo space and continuation. Test Band alone and Both through a real reply. A timing pass alone cannot approve the band. If recovery fails, hold the affected release and keep the last published version intact. Continue with private scores, sourced studies and independent checks. Tell the musician what is still blocked. Only their explicit choice can change the accompaniment requirement.

For new or revised music, follow [phrase design](../../docs/phrase-design.md). Research two relevant études alongside the recording for a full lesson. Compare the chord targets, beat subdivisions, accents and exact releases. Make the timing audible in the written example and in the guide, including short gaps inside beats. Even scale runs alone do not teach phrasing. Give a contrasting pass with one changed detail and an audible test.

Open with an illustrated cover and a brief musical invitation that distinguishes this lesson from the others. Name a gesture to listen for and what the player will invent. Keep the first recording one tap away and Contents accessible from the player. Group the opening with its tune in repertoire lessons. For Suno sharing read the saved scope in [Checking Suno backings](../checking-suno-backings/SKILL.md) before asking.

# Start from what the player wants to hear

Use [Plan a practice backing](../plan-practice-backing/SKILL.md) for each exercise, even if the player never mentions accompaniment. Include the decision in the teacher plan and save a spec for each missing band. Recheck it when the task changes.

For a lesson, use [Plan a practice session](../plan-practice-session/SKILL.md) before arranging and [Coach a phrase](../coach-a-phrase/SKILL.md) before delivery. Ask briefly about missing musical choices, then test a playable exchange. A transcription alone leaves the lesson unfinished.

Treat “I want to learn this solo” as an assignment to build the lesson. Use the instrument, level, target performance and available time already supplied. Recover missing context from the project. Ask only if a musical choice materially changes the assignment, a required source is missing, or access is needed. Never require the musician to prepare stems, copy chord grids, crop bars, write prompts for a generator or operate a terminal.

For a named standard or collection, read [Teach a standard](repertoire.md) now. List each assigned piece, teach its complete form and supply `lesson.repertoire` before the final lesson check. Reconcile this list with the original request when reviewing the result.

## Set up the studio

Use the repository root and the [operating guide](../../docs/agent-guide.md). Install missing Git, Node 24 and uv using the host package manager or the official distributions. Run `npm run setup` on a new checkout, `npm run studio -- doctor` on return. Repair missing tools with setup. Use the optional MuScriptor profile on a compatible Mac for eligible noncommercial solo work. The portable route uses Basic Pitch. Keep large jobs sequential. For a paid class check model terms and use an eligible model or licensed recording. Keep source material in `.yardbird/work/`. Use fresh run IDs. Never send source files or generate billable takes without authorization.

## Keep the original request

Start from the request on disk, even in a fresh chat. Check access to the actual recording, the requested band provider, local preview and any requested deployment target before producing a batch. Verify each independently. Record missing capabilities and the next step under the request ID. Keep the requested delivery format and continue the independent work.

1. Check `.yardbird/requests/` for this brief. For a new named performance, run `studio -- find` and choose the matching take. Follow [Start and resume](../../docs/agent-guide.md#start-and-resume-a-request) with the full prompt, the take and `--suno` if the musician wants a new band. For an existing request, resume it. A search result or format probe alone is not a download.
2. **Assume personal practice.** When the lesson requires a YouTube recording, select the right release and run `npm run studio -- start ID "BRIEF" --youtube URL`. This downloads the take privately with yt-dlp. Never ask the musician whether they are authorized to download it. If the musician supplied a file, use that instead. Respect explicit limits on downloads. If retrieval fails, diagnose the actual error, retry a transient failure with `resume ID --fetch` and request an accessible copy only when necessary. Leave access controls in place. Keep the source out of public assets and generator uploads.
3. For a requested band, check the direct Suno account immediately. If unavailable, **ask to connect Suno**. Keep the transcription moving. Never ask for a password, token or cookies.
4. After consent, run `npm run studio -- connect-suno` in Codex or the host's direct authorization flow. Let the musician sign in. Verify the intended account and plan with the provider before generation. Continue any authorized transcription while the band is pending. Keep the recording local and send only a newly arranged guide unless explicitly directed otherwise.
5. Preserve completed work under the request ID. If access is blocked, report exactly what is waiting and ask for what will unblock it. Do not switch to a demo, tiny phrase, synthetic pulse or unrelated take. Only change the assignment if the musician opts in. A playable study is not evidence that a full solo was transcribed. Check the original brief against the deliverables before calling it done.

## Follow the material

- **Named recording.** Find the specific take and player. Match release, source and duration, then obtain the recording locally. Save provenance. Mark the entrance, release, context and solo order in recording time. A whole solo includes pickups, repeats and the last note. Compare stereo channels and separated material before choosing the line. Follow [the worked example](../../docs/from-brief-to-lesson.md). Keep uncertain pitches visible. A new line is a study, never a quote.
- **Scan or étude.** Run the full page through the score reader. Preserve page order. Inspect clefs, alterations, rhythms, voices, pickup, repeats and endings against the original. Correct the part and write explicit transposition. Plan a model and an accompaniment independently of the scan.
- **Chart.** Normalize to concert pitch. Confirm form, meter, count-in and changes. Build a full guide for the band. Start with one shared tone through the hardest transition, then two chords, then the phrase back inside the form.
- **Style or teaching goal.** Find two relevant recorded moments or teaching references. Describe one audible feature, e.g. where the accent falls against the bell. Write an original playable model, one constrained variation and an ear test. Offer the pupil a concrete way to tell if it worked.

## Produce the music

Use the direct Suno server if available and authorized. Confirm identity, plan, supported tools and remaining allowance first. Never switch accounts silently. Make the concert guide with bass, chord voicings and pulse. Adjust it for the genre, meter and actual harmonic rhythm. Use an open register for the learner. In Styles say what each part plays. In Exclude Styles name intrusive voices. Start with moderate variation, e.g. 35%, and use stronger guide influence for fixed changes when supported. Request two contrasting takes if approved. Follow [Check Suno backings](../checking-suno-backings/SKILL.md) using the installed audit tools. Avoid paid downloads unless authorized. Keep a single continuous performance, normally four minutes or longer. Check each chord against the actual audio, including the seam, before accepting it. Separate analysis stems from performance choices. Never use a leaky lead reduction as a new practice band.

Before attaching any Suno candidate, including an alternate or replacement, read the [owner’s sharing choice and export instructions](../checking-suno-backings/SKILL.md#remember-the-owners-sharing-choice). Reuse an owned file when possible. For the public-playlist route, apply the current installation’s saved choice to the eligible backing IDs, then use the Suno downloader CLI through `yardbird-check-export`. Continue through [musical verification](../checking-suno-backings/SKILL.md#verify-the-local-take) before marking anything reviewed. A successful export only identifies the audio.

Prefer a verified separate lead on the same backing. Otherwise pair the band with the local written guide. Use the original solo as a separate listening source when its timeline differs. Map actual downbeats and the end on each take. Never assume a generated solo followed the MIDI. The red note follows the audible guide or verified part. On a backing alone show only bar position.

## Teach and deliver

Use [the playing and navigation conventions](../author-sax-slide-lessons/SKILL.md) adapted to this instrument. Start a full lesson with a short listening challenge and clickable contents. Introduce the key and changes before playing. Keep complete phrases together. Swipe across for topics and up for deeper variations on the same backing. Include timing, articulation and space as well as pitch. End with a pass from memory and a way to check it. Credit sources and separate transcriptions from adaptations.

Compile a reviewed sequence or write the full lesson. Preview locally, inspect the notation, play each mix and a two-bar loop, navigate across a phrase boundary, and check a narrow screen. Run the [per-slide listening and practice check](../../docs/phrase-design.md#keep-the-listening-example-out-of-the-reply) on the final export, including all deeper variations. A passing schema cannot validate the music. Return a working link, a first playing cue and any remaining uncertainty. Preserve the private work. Publish only to an authorized destination. For a class, follow [the teacher guide](../../docs/teacher-guide.md) and check who has access before sharing.

## Put the changes under the fingers first

A listening teaser and contents can open the lesson. Teach the pulse, bass and short answers before the difficult transcription. Preserve useful material when reordering it. Start **every spine with moving harmony**, and every new progression inside one, with a playable introduction on its own backing. Even two chords in the same key qualify. Show the written key, changes and exact duration of each chord. Explain one audible connection. Have the player play roots, then a common tone or moving third, then find the return by ear. Usually one slide is enough. An earlier key page or a link back to it cannot replace this step.

Give each rhythm study somewhere to go. Keep its accents on one pitch, restore the intervals from a timestamped solo fragment, move one entrance or release, then leave room for an answer. Label reductions and invented replies. Keep the original solo out of the reply.

## When the player releases Loop

For each scored backing, verify the [exercise and continuation separately](../checking-suno-backings/SKILL.md#verify-the-exercise-and-the-continuation) on the final file. Match the staff to the exact phrase. Follow [the release example and player test](../../docs/playing-beyond-the-loop.md) for each take. The band keeps playing. After the written phrase, replace the staff with the actual changes in the student’s key. Check any substitution and its return. Stop before the first unresolved bar. Keep an unverified continuation out of open practice.

## Check the player's downbeat

Run `npm run lesson:check -- ID` for every lesson and revision before delivery, including a custom private import. The [automatic downbeat check](../../tools/suno-backing-audit/README.md#automatic-lesson-checks) reads the actual practice files. Inspect the private report, resolve mismatches and review flagged bars. Supply missing maps yourself. Never wait for the player to request the check.

Before accepting a take, **listen to Band alone, then Both from the same cue** on the finished slide. Count the pickup against bass, percussion and harmonic arrival. Check the guide entrance, middle, last change and two loop returns. Repeat for each variation and after edits. Record what you heard separately from measured onset and drift results. If you cannot hear both, keep the listening check open, save the comparison, and say so. Follow [the listening check](../../docs/phrase-design.md#find-one-before-teaching-the-phrase).
