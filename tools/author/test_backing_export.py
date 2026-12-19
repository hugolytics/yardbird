"""Public sharing should be confined to identified, generated practice bands."""
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch
from uuid import uuid4

import backing_export as export
import band
from band import prepare


class ExportTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        home = patch.object(export, "HOME", self.home)
        home.start()
        self.addCleanup(home.stop)
        self.cfg = self.home / "sharing.json"
        self.cfg.write_text(json.dumps(dict(sunoBackingHandle="owner", sunoBackingPublication="allow",
                                            downloaderPython="python", downloader="cli")))
        self.folder = self.home / "work" / "guide"
        self.folder.mkdir(parents=True)
        self.midi = self.folder / "concert.mid"
        self.midi.write_bytes(b"MThd0000")
        self.spec = self.folder / "suno.json"
        self.data = dict(styles="swing", exclude="lead", cycles=1, chords=["C"], bpm=100, targetSeconds=240,
                         originalBackingSha256=hashlib.sha256(self.midi.read_bytes()).hexdigest())
        self.spec.write_text(json.dumps(self.data))
        midi, request = prepare(self.folder, "Study", "test")
        key = hashlib.sha256(midi + json.dumps(["owner", request], sort_keys=True).encode()).hexdigest()
        self.ids = [str(uuid4()), str(uuid4())]
        (self.folder / ("pair-" + key[:16] + ".json")).write_text(json.dumps(
            dict(key=key, title="Study", model="test", clip_ids=self.ids)))
        self.call = Mock()

    def run_export(self, handle="owner"):
        return export.publish(self.call, self.folder, handle, prepare)

    def test_requires_saved_owner_and_unchanged_guide(self):
        with self.assertRaises(ValueError):
            self.run_export("reader")
        self.midi.write_bytes(b"MThd1111")
        with self.assertRaises(ValueError):
            self.run_export()
        self.cfg.write_text('{"sunoBackingPublication":"deny","sunoBackingHandle":"owner"}')
        self.assertIsNone(export.settings("owner"))
        self.cfg.unlink()
        self.assertIsNone(export.settings("owner"))
        self.call.assert_not_called()

    def test_no_arbitrary_clip_or_unmarked_input(self):
        self.spec.write_text(json.dumps(dict(self.data, exportClipIds=[str(uuid4())])))
        with self.assertRaises(ValueError):
            self.run_export()
        self.data.pop("originalBackingSha256")
        self.spec.write_text(json.dumps(self.data))
        with self.assertRaises(ValueError):
            self.run_export()
        self.call.assert_not_called()

    @patch("requests.get")
    @patch("backing_export.subprocess.run")
    def test_public_originals_only_and_snapshot_order(self, run, get):
        clips = [dict(id=i, title="Study", status="complete", metadata={"duration":250}) for i in self.ids]
        self.call.side_effect = clips + [dict(id=str(uuid4()), visibility="public"), dict(added=self.ids)]
        get.return_value.json.return_value = {"playlist_clips":list(reversed(clips))}
        target = self.run_export()
        self.assertEqual(self.call.call_args_list[-2].kwargs["visibility"], "public")
        self.assertEqual(self.call.call_args_list[-1].kwargs["clip_ids"], self.ids)
        self.assertEqual(json.loads((target / "order.json").read_text())[0]["id"], self.ids[-1])
        self.assertIn("--playlist",run.call_args.args[0])
        (target / "audio").mkdir()
        rows = []
        for cid in self.ids:
            audio = target / "audio" / (cid + ".m4a")
            audio.write_bytes(cid.encode())
            rows.append(dict(file=audio.name, id=cid, sha256=hashlib.sha256(audio.read_bytes()).hexdigest()))
        (target / "files.json").write_text(json.dumps(rows))
        self.run_export()
        audio.write_bytes(b"changed")
        with self.assertRaises(ValueError):
            self.run_export()
        self.assertEqual(self.call.call_count,4)

    @patch("backing_export.publish")
    @patch("band.review")
    @patch("band.account", return_value={"handle":"owner"})
    @patch("band.session")
    def test_auto_export_only_on_review_of_matching_original(self, session, account, review, publish):
        args = ["review", str(self.folder), self.ids[0]]
        band.main(args)
        publish.assert_not_called()
        cfg = json.loads(self.cfg.read_text())
        self.cfg.write_text(json.dumps(dict(cfg, autoExportOriginalBackings=True)))
        band.main(args[:-1]+[str(uuid4())])
        publish.assert_not_called()
        band.main(args)
        publish.assert_called_once_with(session.return_value.__enter__.return_value,
                                        self.folder, "owner", prepare)
        account.return_value = {"handle":"other"}
        band.main(args)
        self.assertEqual(publish.call_count,1)

    @patch("backing_export.subprocess.run")
    def test_unready_no_publication(self, run):
        self.call.return_value = dict(id=self.ids[0], title="Study", status="queued")
        with self.assertRaises(ValueError):
            self.run_export()
        self.assertEqual(self.call.call_count,1)
        self.assertEqual(self.call.call_args.args[0],"audio-retrieve")


if __name__ == "__main__":
    unittest.main()
