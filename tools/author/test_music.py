"""Run after setup with .yardbird/audio/bin/python tools/author/test_music.py."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import xml.etree.ElementTree as ET

import pretty_midi
from yardbird_audio.audit import measure
from music import guide, score

ROOT = Path(__file__).resolve().parents[2]
EXAMPLES = ROOT / "examples/author"
SHOW = ROOT / "docs/showcase"


class Authoring(unittest.TestCase):
    def test_arrange_complete_cycles(self):
        with TemporaryDirectory() as out:
            guide(SHOW / "relay-brief.json", Path(out))
            midi = pretty_midi.PrettyMIDI(str(Path(out) / "concert.mid"))
            self.assertEqual(len(midi.instruments), 3)
            self.assertTrue(midi.instruments[2].is_drum)
            self.assertAlmostEqual(midi.get_end_time(), 240, delta=.25)
            bass = midi.instruments[0].notes
            self.assertEqual([x.pitch % 12 for x in bass[:16:4]], [5, 10, 5, 10])

    def test_written_alto_with_space_to_answer(self):
        with TemporaryDirectory() as out:
            score(EXAMPLES / "call.json", Path(out))
            part = ET.parse(Path(out) / "part.musicxml")
            self.assertEqual(part.findtext(".//transpose/chromatic"), "-9")
            self.assertEqual(part.findtext(".//pitch/step"), "E")
            self.assertEqual(part.findtext(".//pitch/octave"), "5")
            self.assertEqual(len(part.findall(".//pitch")), 5)
            self.assertEqual(len(part.findall(".//measure")), 4)

    def test_walking_bass_attack(self):
        chart = json.loads((EXAMPLES / "relay-chart.json").read_text())
        audit = measure(SHOW / "relay.mp3", chart["bar_times"], chart["concert_chords"])
        self.assertEqual(audit["onset_root_hits"], 8)
        self.assertGreater(audit["onset_root_hits"], audit["root_hits"])


if __name__ == "__main__":
    unittest.main()
