import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from intake import checkpoint, youtube_url


class Intake(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.args = SimpleNamespace(action="start", id="new-song", brief="The whole solo",
                                    youtube="https://youtu.be/tmIY3CwAUvA?si=discard", suno=True, probe_only=False)

    def visit(self):
        return checkpoint(self.args, self.home, lambda p: hashlib.sha256(p.read_bytes()).hexdigest())

    def test_validate(self):
        for url in ["https://example.com/watch?v=tmIY3CwAUvA", "https://youtube.com/playlist?list=x"]:
            with self.assertRaises(ValueError):
                youtube_url(url)
        self.args.id = "../foo"
        with self.assertRaises(ValueError):
            self.visit()

    @patch("intake.subprocess.run")
    def test_probe_preserves_request_even_when_unavailable(self, run):
        self.args.probe_only = True
        run.return_value.returncode = 1
        self.assertTrue(self.visit())
        self.assertIn("--simulate", run.call_args.args[0])
        self.assertNotIn("discard", (self.home/"requests/new-song/brief.json").read_text())
        with self.assertRaises(FileExistsError):
            self.visit()
        self.args.action = "resume"
        self.assertTrue(self.visit())
        run.assert_called_once()

    @patch("intake.check_audio")
    @patch("intake.subprocess.check_output")
    @patch("intake.subprocess.run")
    def test_resume_download_only_once(self, run, download, verify):
        def create(cmd, **kwargs):
            self.assertEqual(cmd[-1], "https://www.youtube.com/watch?v=tmIY3CwAUvA")
            audio = Path(cmd[cmd.index("-o")+1]).parent/"tmIY3CwAUvA.webm"
            audio.write_bytes(b"test")
            return str(audio)+"\n"
        download.side_effect = create
        self.visit()
        run.assert_not_called()
        download.assert_called_once()
        self.args.action, self.args.fetch = "resume", False
        self.visit()
        verify.assert_called_once()
        download.assert_called_once()
        verify.call_args.args[0].write_bytes(b"changed")
        with self.assertRaises(ValueError):
            self.visit()

    @patch("intake.fetch", side_effect=ValueError("decode failed"))
    def test_failed_download_keeps_brief(self, fetch):
        with self.assertRaisesRegex(RuntimeError, "resume new-song --fetch"):
            self.visit()
        self.args.action = "resume"
        self.assertTrue(self.visit())
        fetch.assert_called_once()
        self.assertFalse((self.home/"requests/new-song/recording.json").exists())

    @patch("intake.check_audio")
    def test_file_keeps_band_request_pending(self, verify):
        self.args.youtube = None
        self.visit()
        self.args.action, self.args.file, self.args.fetch = "resume", self.home/"input.wav", False
        self.args.file.write_bytes(b"test")
        self.assertTrue(self.visit())
        verify.assert_called_once()


if __name__ == "__main__":
    unittest.main()
