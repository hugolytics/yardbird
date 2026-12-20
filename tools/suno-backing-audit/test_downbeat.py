"""Known-time controls independent of provider labels and MIDI grids."""
from pathlib import Path
import tempfile
import unittest

import numpy as np
from scipy.io.wavfile import write

from yardbird_audio.downbeat import attacks, inspect, profiles


class DownbeatTest(unittest.TestCase):
    chart = ["C", "F G", "D", "Bb", "Eb", "A", "G", "F"]
    roots = [[36], [41,43], [38], [34], [39], [33], [43], [41]]

    def recording(self, intro, delay=0, drone=False):
        sr = 12000
        rng = np.random.default_rng(42)
        samples = np.zeros(round((intro+34+delay)*sr))
        def add(at, values):
            i = round(at*sr)
            samples[i:i+len(values)] += values
        # A loud initial scrape and an off-grid pitched pickup.
        add(0,rng.normal(0,.15,900))
        if intro > .4:
            add(intro-.4, .4*np.sin(2*np.pi*196*np.arange(3600)/sr))
        for bar, roots in enumerate(self.roots*2):
            start = intro + 2*bar + (delay if bar >= 8 else 0)
            for beat in range(4):
                add(start+.5*beat, rng.normal(0,.06 if beat%2==0 else .10,500))
            if drone:
                roots = [36]
            for j, root in enumerate(roots):
                t = np.arange(round(sr*(2/len(roots)-.06)))/sr
                f = 440*2**((root-69)/12)
                wave = sum(amp*np.sin(2*np.pi*t*f*ratio) for amp,ratio in
                           [(.44,1),(.12,4),(.10,5),(.10,6)])
                add(start+j*2/len(roots),wave*np.exp(-1.1*t))
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"backing.wav"
            write(path,sr,samples.astype("float32"))
            return profiles(path),attacks(path)

    def test_pickup_intro_and_wrong_beat(self):
        intro = 5.37
        features = self.recording(intro)
        times = np.arange(17)*2.0
        correct = inspect(times+intro,self.chart,*features)
        self.assertAlmostEqual(correct["candidate_start"],intro,delta=.065)
        self.assertEqual(correct["decision"],"supported")
        for guess in [0, intro-.5, intro+.25, intro+.5, intro+1, intro+1.5, intro+2]:
            result = inspect(times+guess,self.chart,*features)
            self.assertNotEqual(result["decision"],"supported")
            self.assertAlmostEqual(result["candidate_start"],intro,delta=.065)

    def test_inserted_beat_after_eight_bars(self):
        result = inspect(np.arange(17)*2.,self.chart,*self.recording(0,delay=.5))
        self.assertEqual(result["windows"][0]["decision"],"supported")
        self.assertEqual(result["windows"][1]["decision"],"mismatch")
        self.assertEqual(result["windows"][1]["strongest_alternative_beats"],1)
        self.assertEqual(result["decision"],"mismatch")

    def test_isolated_bar_line(self):
        grid = np.arange(17)*2.
        grid[11] += .5
        result = inspect(grid,self.chart,*self.recording(0))
        self.assertNotEqual(result["decision"],"supported")
        self.assertEqual(result["review_bars"],[11,12])

    def test_vamp_does_not_prove_bar_numbers(self):
        result = inspect(np.arange(17)*2.,["C"],*self.recording(0,drone=True))
        self.assertEqual(result["decision"],"ambiguous")

    def test_counted_pedal_on_two_requires_review(self):
        ticks = np.arange(0., 40., .01)
        attacks = np.zeros_like(ticks)
        for t in [1, 2, 3, 3.5, 4, *np.arange(5, 37, .5)]:
            attacks[abs(ticks-t)<.04] = 1
        low = np.zeros((12, len(ticks)))
        low[0, ((ticks-5)%2 > .5) & ((ticks-5)%2 < .9)] = 1
        features = (ticks, [low, np.zeros_like(low)], 40)
        bars = np.arange(17)*2. + 5
        result = inspect(bars, ["C"], features, (ticks, attacks))
        self.assertIsNotNone(result["count_in"])
        self.assertEqual(result["decision"], "ambiguous")
        for guess in [bars-.5, bars+1, bars+np.r_[np.zeros(8), np.ones(9)*.5]]:
            self.assertIsNone(inspect(guess, ["C"], features, (ticks, attacks))["count_in"])
        attacks[ticks<4.5] = 0
        self.assertEqual(inspect(bars, ["C"], features, (ticks, attacks))["decision"], "mismatch")

    def test_silence_never_passes(self):
        t = np.arange(0.,35.,.01)
        result = inspect(np.arange(17)*2.,self.chart,(t,[np.zeros((12,len(t)))]*2,35),
                         (t,np.zeros(len(t))))
        self.assertEqual(result["decision"],"ambiguous")


if __name__ == "__main__":
    unittest.main()
