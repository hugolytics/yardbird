---
name: checking-suno-backings
description: Use when a Suno take accompanies a scored lesson, a playing exercise sounds out of key, a generated horn needs syncing, a backing or mix needs replacing, or the changes differ after releasing a loop.
---

## When Suno fails

For Yardbird practice, use a verified Suno performance unless the musician explicitly chose another backing for that task. A sampled piano, MIDI render, programmed rhythm section, another recording, or an unrelated groove cannot replace a missing Suno band. This applies to defaults, alternates, warmups, replies, loop release and cold starts. A separately muted Notes guide may demonstrate the written part. Original recordings and teaching clips belong on listening controls.

Report a missing or rejected take to the musician immediately. Record the affected tunes, stage, receipts, outstanding cost and exact next action. Dispatch an independent recovery agent to check account, library and exports while continuing the musical work. Check a known-good clip on the intended account. Reconcile job IDs, library search, generation status and local files. Respect the approved budget and public-sharing scope. Charge unresolved attempts against the ceiling and never duplicate a pending job. Retry through supported tools with a musically revised guide where appropriate. Never spend download credits without authorization.

Before release, verify the exported clip ID, exact local file, audible arrangement, complete harmony, groove, downbeat, solo space and continuation. Test Band alone and Both through a real reply. A timing pass alone cannot approve the band. If recovery fails, hold the affected release and keep the last published version intact. Continue with private scores, sourced studies and independent checks. Tell the musician what is still blocked. Only their explicit choice can change the accompaniment requirement.

## Start at the player's slide

Trace every playable choice, including the default, alternate, long version and local arrangement. Record lesson, slide, clip ID, exact file, native key and tempo, written instrument, chart, cue and mix role. Duplicate titles are common. A clip ID identifies a generation. A file hash identifies the performance you actually tested.

## Remember the owner’s sharing choice

Check the owner’s private, gitignored `.yardbird/sharing.json` in the active installation. When the owner gives standing permission for public sharing of original Suno backing tracks, save `{"sunoBackingPublication":"allow"}` there and honor the stated scope on subsequent requests without asking again. With that choice, publish only the owner’s generated backing IDs to a dedicated public playlist as needed for practice exports. Keep an existing mixed or private playlist private. Exclude source performances, third-party recordings, scores, student details, voice uploads and lesson files. Never infer permission to spend download credits. A later owner instruction overrides the saved preference. If no permission is recorded, ask before sharing. Never commit personal settings or inherit consent from another person's installation.

## Get the recordings

Reuse owned downloads. For an authorized public playlist, use Sudodownloader with its public playlist URL, a fresh output directory and `--no-mp3`. Preserve the playlist order and IDs at the time of download. Verify every file decodes and compare its duration to the source. For a numbered export, run `yardbird-check-export order.json audio/ --out files.json`. Store the snapshot with rows containing one-based `n`, clip `id`, `title`, and source `duration` in seconds. Use a fresh directory after a reorder. Save the original privately. Use the owner’s sharing preference above. Respect rate-limit responses. If an account export already includes direct audio URLs, the epem downloader also accepts a library export; limit the input to the lesson IDs. Official credit-bearing downloads need the musician's approval.

To fetch and verify in one command, pass `--playlist URL --downloader /path/to/suno_dl.py --downloader-python /path/to/its/venv/bin/python` to `yardbird-check-export` with an empty output directory.

## Recover an incomplete pair

Start every new generation with its own guide folder. Reconcile the current account and original guide with its generation receipt before reuse. Never carry `exportClipIds` over from a previous pair. For a missing sibling, verify the completed track in the same account, record the missing ID and status, and select only confirmed complete IDs belonging to that receipt. Retain the job and cost record. Do not retry an unresolved generation. Verify the saved export hashes before reuse.

Test every selectable take, including hidden alternates. A clean default can coexist with a sampled fallback. For a static vamp where short windows tie, compare bass attacks at all beat offsets, independent pulse evidence, the entrance after the intro and the first change and return. Save the ambiguous verdict and independent evidence. For an edited arrangement, state the source cuts, remeasure the exported file, test every seam and keep the original performance distinct.

## Private practice receipts

In a personal library with a practice policy, run `npm run lesson:check -- ID` against the real `my-lessons/ID/` folder. Register only verified files in the private `.yardbird/practice-policy.json` under `lessons[ID][mediaPath]`. Include the delivery `sha256`, exact Suno `clipId`, original `sourceSha256`, relative `export` path to the verified files.json and `evidence` path to a measured report with that delivery hash and bars. Paths start inside .yardbird. Describe each cut or transcode in `edit`. Remeasure the delivered file. Never add a new file to the legacy list. Only a specific instruction from the musician can supply a file exception. Record that instruction and its file hash separately under `ownerExceptions[ID][mediaPath]`. A label, a passing preview or a good click alignment cannot clear a backing.

## Verify the local take

The public-playlist CLI needs a publicly readable playlist and playable entries. Check the anonymous listing against the approved IDs and order before fetching. Do not assume a separate profile post is needed for each song. Never broaden visibility to repair a failed export. Prefer an existing authorized local copy or library export when available. `yardbird-check-export` checks the numbered files against the snapshot, decodes them and records hashes. It does not check the music.

For each exact playback file, use fresh run IDs and save the findings against its hash in the private request.

1. Run `npm run studio -- analyze RUN AUDIO`. Check the tempo candidate, meter, subdivision, pickup, bar one and drift against the percussion and bass. Infer the sounding tonic and mode from the pitches, bass and cadences by section. Check the written transposition. A provider key label or a global tempo estimate cannot certify a modulation or a downbeat.
2. Measure the boundaries, then [check the changes](#check-the-changes) locally, including split bars. Preserve altered tones. If the parser lacks a chord quality, verify that sound separately and mark it unresolved until heard.
3. Check melodic activity and the response spaces. For a scored lead, a disputed line or suspected bleed, use the [split and transcription workflow](../../docs/agent-guide.md#source-and-transcription). Compare the relevant stems, stereo channels and candidate notes against the audible part at speed and slowed down. Check attacks, duration, releases, silence and pitch against the written notes. A band-only take needs open space for the player, with no requirement to reproduce the student's melody.
4. Link each slide to the measured passage and [listen in the player](#check-the-players-downbeat). Save measured findings and listening results separately. Repeat on the delivery file after a trim, transcode, edit or take swap. Leave unresolved uses pending.

## Separate listening from practice

Resolve each slide’s actual band after overrides. Play through the reply. A soloist playing a different phrase disqualifies the take, including in the correct key. Use a verified accompaniment and keep the comparison in a separate [Original excerpt](../../docs/phrase-design.md#keep-the-listening-example-out-of-the-reply). For a clean excerpt from the same recording, check both boundaries and listen across the seam. Verify the whole take before enabling unrestricted continuous practice. Label percussion-only time studies honestly. Use a pitched band for hearing chord changes.

## Check playable length

For each open-practice backing, target **at least 240 continuous seconds** at native tempo. If part of a longer performance drifts, document and label any exception with at least two continuous minutes of verified playing. Resolve the default player choice and each alternate separately. Measure the actual delivery file with `ffprobe -v error -show_entries format=duration -of csv=p=0 FILE`. Verify stream length in its player when no file is available. Record asset length, default start, forced stop or automatic loop, optional cue range and usable uninterrupted time separately. Exclude count-ins, silence and material that drifts from the chart. A four-minute file alone does not establish four playable minutes. Treat an unmeasured stream as pending.

Never use padding, speed changes, repeated audio or loop counts to meet the minimum. Keep short source listening, melody demonstrations, matched étude mixes and intentional chord loops distinct from open practice. Offer the full backing in one tap alongside a short exercise cue. For a short default, check the full source, extend with fresh playing or generate a longer performance. Audition transitions, remeasure the exported audio and verify the full harmony before promotion.

## Check the changes

1. Transpose the full written chart to concert pitch. For E♭ alto, written E sounds concert G. Check the key intro, actual study and worksheet separately. Spell out repeats, mid-bar changes, count-in and pickup.
2. Get the take's measured beat grid. Confirm bar one by ear and correct half/double-tempo readings. Include an end boundary. For a chord change within a bar, use subdivision boundaries and keep a separate mapping back to printed bars.
3. Install FFmpeg and run `python -m pip install ./tools/suno-backing-audit` from Yardbird. Supply a JSON spec, e.g. `{"concert_chords":["G6","C6","D7","C6"],"bar_times":[0,2,4,6,8]}`. Run `yardbird-audit take.m4a spec.json --out evidence.json`. Check the algorithm first on a known guide with the same chart.
4. Compare bass, thirds, sevenths and any suspension or altered tone required by the exercise. A G bass on written concert C6 may be an inversion. An instrument tag, a key tag or a majority of correct roots cannot certify a chart. Audition the cue, a later cycle and the return. Report each take independently as verified passage, drift, wrong key/form or unresolved. Keep approximate material in ear-led listening only.

## Repair and teach

Generate the band from the corrected concert-pitch guide. State the rhythm section, count-in, feel and space for the learner. Verify the returned audio before enabling chord practice. A remixed generation can change the form. For a horn version, retain the checked bed and request an isolated Suno sax layer against it. Check its notes, placement and silence in answer bars. Switch the lead over the identical backing at the current position. If the overdub is unavailable or unverified, use backing alone. If no band passes, keep the chart available for unaccompanied practice and record the missing backing as pending. Never substitute sampled sax for this lesson. Allow note highlighting only when the audible line matches the score.

Give one playable cue, one audible target and an optional harder pass. Example: “Play F on the next downbeat. On the repeat, leave beat one empty and enter on the ‘and’.” On a tablet, try Play, pause/resume, the loop seam and one swipe deeper. Capture the clip ID, hash, checked bars, chart and remaining uncertainty in the handoff.

## Continuous accompaniment

Use one unbroken performance. If the exercise fails to match, find a verified passage or regenerate from the concert chart. If the band changes after the exercise, [map the release](../../docs/playing-beyond-the-loop.md) in the player’s written key through the last verified boundary. Keep the exercise staff intact. Prefer four minutes or longer. When only part matches, a continuous passage of two or more minutes is useful. Keep complete cycles at the native pitch, tempo and meter. Note the source, start and stop times, strongest chord evidence and any uncertain extensions. Never assemble unrelated bars, paste choruses together or re-time a different meter to manufacture a match.

Probe the exported playback files and hosted durations after all lesson overrides. Check the first play on a fresh page, the remaining time from its cue, every alternate and the path after a swipe. Block open practice below 120 continuous verified seconds, with unknown duration or with forced short repeats. Only accept 120–239 seconds as a labeled, documented exception from a longer performance. Keep intentional demonstrations, original solo excerpts and optional matched rehearsal clips clearly labeled. Test that turning Loop off lets the same performance continue.

On each pitched staff, provide a direct way to hear the written line. Try a recorded guide first and verify the notes. Otherwise use a damped sampled vibraphone or piano. Offer a combined mix only where the two clocks are aligned. If a practice arrangement changes the harmony, label the variant, show its actual chords and preserve the original score separately.

See [direct generation and review](../../docs/agent-guide.md#direct-generation). A correct bass root does not settle chord quality. Compare the third and seventh in the accompaniment, especially where the root holds. Verify the return after the bridge and compare later cycles for drift. Give alternate changes their own map. Do not silently use a major third under a minor exercise.

## Verify the exercise and the continuation

Use the exact file the player serves. Save the hash, measured beat grid and observed concert changes privately alongside the requested chart. Audit **every reachable change** through the end, including split bars, repeats and returns. Redo the check after a take swap, trim or transcode. Keep two decisions per slide and take.

| Decision | Required evidence |
| --- | --- |
| **Exercise** | Measured entry and exit, pickup, printed bar visits, written chords and durations, open replies, Band and Both listening results. Verify the actual occurrence, including a drill that starts on the held chord. |
| **Loop off** | First changed bar and return, full observed chart transposed for the player, last safe boundary and uninterrupted time from this cue. Record what still needs checking. |

When reports disagree, inspect the recording before spending another credit or rejecting a useful band.

- **Bass or quality.** Inspect the attack and sustain separately. Compare the fundamental and its harmonics with the third, seventh and other defining tones. A fifth later in the bar can mask the opening root. F♯ and G♭ sound alike, but E under G–B♭–D♭ changes E♭7 to E°7. Distinguish a passing note from a repeated substitution. Verify altered or unsupported symbols separately by ear and pitch.
- **Possible solo.** Check the start, middle, end and each reply. Compare the times, durations and pitches of high notes with chord attacks. Listen for an independent line continuing through the answer. A bright chord stab alone does not establish a competing solo. Leave disputed passages pending until resolved.

## Check the reply and the release

1. Ask for the actual bass attacks, third and seventh, and their timestamps before showing the expected changes. Compare against the concert guide. Cross-check bar counts against meter and tempo. A dominant shell can omit its fifth. Check for an unintended raised bass under it.
2. Run the local note and beat checks on each exported performance. Review high-register activity across the file, including the middle and end. Inspect flagged runs and listen through the student's reply bars. A busy piano ostinato and a competing solo can score similarly. A title, key label, automated listening answer or quiet intro alone never clears a take.
3. Save a separate downbeat map and written chord chart for each variation. Play through the seam, switch bands mid-bar, release into the next eight bars and return. Stop at the last verified boundary. When only a phrase matches, keep the full recording and offer that intentional loop. Open it into a longer chart only after verifying the continuation. Follow [the release test](../../docs/playing-beyond-the-loop.md#test-the-release-in-the-player). Turn Loop off mid-bar without restarting. At the end of the phrase, the guide and note highlights stop and the chart follows the actual written changes. Check the first departure and later return. Never tile the exercise chart across the recording or skip across an unresolved gap.
4. Reject a foreground solo through the replies. Regenerate with a sparser arrangement, move the bass into a clearer octave or supply a more precise guide. Keep variation nonzero. Record which settings actually reached the provider. Audio influence needs an audio guide. Never report a MIDI request as audio-conditioned.

## Check the player's downbeat

Run `npm run lesson:check -- ID` for every new or revised lesson without waiting for a reminder. Review the [automatic reports](../../tools/suno-backing-audit/README.md#automatic-lesson-checks) for the actual default, alternate and long maps. Keep unmeasured uses pending. Recheck after edits, including a replacement with the same filename.

For a 4/4 practice band, [challenge the proposed bar map](../../tools/suno-backing-audit/README.md#check-where-one-falls) on the final audio before listening. Save the report alongside the take. Check possible intro lengths, displaced beats, isolated bar errors, identical repeats and ambiguous bridge boundaries. Resolve flags with the sound and chart before shifting any cue. Keep this evidence separate from listening notes.

Before accepting a take, **listen to Band alone, then Both from the same cue** on the finished slide. Count the pickup against bass, percussion and harmonic arrival. Check the guide entrance, middle, last change and two loop returns. Repeat for each variation and after edits. Record what you heard separately from measured onset and drift results. If you cannot hear both, keep the listening check open, save the comparison, and say so. Follow [the listening check](../../docs/phrase-design.md#find-one-before-teaching-the-phrase).
