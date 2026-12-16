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
    def test_prevent_wrong_band(self):
        spec = json.loads((SHOW/"relay-brief.json").read_text())
        spec.update(action="generate",writtenToConcert=-9,writtenBars=["D7","G7"],
                    goal="Answer over IV",form="I then IV",instrument="Alto",beatUnit=4,
                    targetSeconds=300,concertKey="F",writtenKey="D",loopBars=[1,2],
                    callBars=[1],replyBars=[2],countInBars=0,
                    guide="Play the call on one, rest on two",exclude="horn and vocal leads",
                    check="Check the third and the repeat",slides=["trade"],variationPercent=35)
        with TemporaryDirectory() as tmp:
            root=Path(tmp)
            def run(**patch):
                (root/"spec.json").write_text(json.dumps({**spec,**patch}))
                guide(root/"spec.json",root)
            for bad in [dict(action="reuse"),dict(writtenBars=["D7","Gm7"]),
                        dict(replyBars=[1]),dict(loopBars=[1,1]),dict(concertKey="G"),
                        dict(beatUnit=8),dict(targetSeconds=30),dict(variationPercent=0),
                        dict(guide=""),dict(check="")]:
                with self.subTest(bad=bad), self.assertRaises(ValueError):
                    run(**bad)
            run()
            request=json.loads((root/"suno.json").read_text())
            self.assertGreaterEqual(request["targetSeconds"],300)
            self.assertEqual(request["cycles"],95)
            self.assertEqual(request["chords"],["F7","Bb7"])
            self.assertNotIn("slides",request)

    def test_review_crop_and_marks(self):
        from compare import reconcile
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = [{"on":0,"off":.3,"midi":55},{"on":1,"off":1.5,"midi":57}]
            (root/"a.json").write_text(json.dumps(data))
            (root/"b.json").write_text(json.dumps(data[:1]))
            spec = dict(primary="a.json",comparison="b.json",cropStart=10,bar_times=[10,12,14],
                        instrument="Alto",meter="4/4",writtenFifths=1,writtenToConcert=-9,
                        writtenChords=["Em7","F#m7b5"],rehearsals={"2":"You"})
            (root/"spec.json").write_text(json.dumps(spec))
            reconcile(root/"spec.json",root)
            draft = json.loads((root/"draft.json").read_text())
            self.assertEqual([x["on"] for x in draft["notes"]],[10,11])
            self.assertEqual([x["uncertain"] for x in draft["notes"]],[False,True])
            score(root/"draft.json",root)
            part = ET.parse(root/"part.musicxml")
            self.assertEqual(part.findtext(".//rehearsal"),"You")
            self.assertEqual(part.findtext(".//root-alter"),"1")
            self.assertEqual(part.findall(".//kind")[1].text,"half-diminished")
            self.assertEqual(len(part.findall(".//note[@color]")),1)

    def test_dry_run_and_account_guard(self):
        from band import prepare, create
        from argparse import Namespace
        from unittest.mock import Mock, patch
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            chart=json.loads((SHOW/"relay-brief.json").read_text())
            chart.update(feel="bossa",variationPercent=35)
            (root/"chart.json").write_text(json.dumps(chart))
            guide(root/"chart.json",root)
            midi,request=prepare(root,"My study","test")
            self.assertEqual(request["controls"]["weirdness"],.35)
            self.assertGreaterEqual(request["duration"],240)
            args=Namespace(handle="wrong",plan="Pro",title="My study",model="test")
            call=Mock()
            user=dict(handle="player",plan="Pro",credits=20)
            with self.assertRaises(ValueError):
                create(call,user,args,root,midi,request)
            call.assert_not_called()
            args.handle="player"
            call.side_effect=[{"clips":[]},{"clip_ids":["x","y"]}]
            with patch("band.upload",return_value="midi"),patch("band.account"):
                create(call,user,args,root,midi,request)
                with self.assertRaises(FileExistsError):
                    create(call,user,args,root,midi,request)
            self.assertEqual(call.call_count,2)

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
