# Check a lesson backing

Install FFmpeg and Python 3.11 or later, then run `python -m pip install .` here. Keep recordings, library exports and measurement reports in your private lesson directory.

1. Export your lesson recordings. For a numbered public playlist download, save its order at the same time. Run `yardbird-check-export order.json audio/ --out files.json` to match clip IDs to decoded files and hashes. The order file is an array of objects with `n` (one-based), `id`, `title`, and `duration` in seconds. Include `filename` to check an exact name. For a personal library export, [epem/suno-downloader](https://github.com/epem/suno-downloader) can save authorized MP3 URLs with metadata.
2. Write the concert-pitch changes and the actual recording boundaries in seconds. Include the last end time. Use additional boundaries for chords that change mid-bar.

   ```json
   {"concert_chords":["Gm","D7"],"bar_times":[0.18,2.1,4.02,5.94,7.86]}
   ```

3. Run `yardbird-audit take.m4a chart.json --out bars.json`. Read each row alongside the recording. The bass can play a fifth, and lead notes can obscure chord voicings. The report supplies pitch evidence. The lesson author chooses and auditions each practice passage.

To fetch and verify in one command, pass `--playlist URL --downloader /path/to/suno_dl.py --downloader-python /path/to/its/venv/bin/python` to `yardbird-check-export` with an empty output directory.

The [authoring skill](../../skills/checking-suno-backings/SKILL.md) covers remakes, written transpositions, repeat timing and optional sax layers.
