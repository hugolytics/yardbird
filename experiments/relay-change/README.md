# The quick change

Local listening experiment at http://127.0.0.1:4193. The exercise code lives here. Audio, score data and the two-chord MIDI guide live in the private Music workspace under `Lesson audio review/Blues News/Relay change lab`. With that folder populated, serve it with `python3 -m http.server 4193 --bind 127.0.0.1`. Its HTML, CSS and JS link to this directory.

The original rhythm section uses the existing first-chorus bar map. The dedicated Suno take uses a 32-bar MIDI guide alternating concert F7 and B♭7 at 152 BPM. The first 150 downbeats matched alternating F and B♭ in an independent bass and chord-profile check, from 0.019 s to the boundary at 236.851 s. Shell voicings are less certain. The two-bar score follows each consecutive pair in the recording. A selected single bar loops that occurrence. The second take streams on demand and has no score sync. The optional pitched cue is a locally synthesized electric-piano sound.

The étude uses the publisher’s demo and backing with their separate offsets. Source notes come from the existing Blues News score. The four Montuno clips compare the same opening on the original and separated takes, then the groove slide with and without its added guide. The latter pair follows the lesson’s reordered form. Levels are normalized to the same loudness target.

The source site and this lab have separate entry points. Use the existing private `data/` and `public/media/` folders to build the full app on a new local checkout. Those files include book recordings and live reader data.
