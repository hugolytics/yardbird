"""Build the scale room from the A2 performance, independent of the workshop band."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import numpy as np

app = Path(__file__).resolve().parents[1]
src = app.parent/'montuno-swing-study/suno-control-study/Cover pair/Sax-reduced backing.wav'
rate = 24000
bar = round(rate * 240 / 104)
raw = subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(src),'-ar',str(rate),'-ac','2','-f','f32le','-'])
take = np.frombuffer(raw,'<f4').reshape(-1,2)
# Bar candidates from harmony-check.json for A2: G6, D7, B minor (concert). Use the minor triad so the horn supplies its raised seventh.
families = {'e': ([1,4],7,7), 'b': ([8,12],2,2), 'em': ([3],11,7), 'leading': ([8,12],2,2)}
next_chord = {'e':'b','b':'e','em':'leading','leading':'em'}
def render_key(shift):
    grooves = {}
    for family,(indices,source,concert) in families.items():
        factor = 2 ** (((concert-source+shift+6)%12-6)/12)
        bars = []
        for i in indices:
            start = round((.05144+(i-1)*240/104)*rate)
            clip = take[start:start+bar+2400]
            args = ['ffmpeg','-loglevel','error','-f','f32le','-ar',str(rate),'-ac','2','-i','-','-af',
                    f'asetrate={round(rate*factor)},aresample={rate},atempo={1/factor},apad','-t',str(bar/rate),'-f','f32le','-']
            output = subprocess.run(args,input=clip.tobytes(),stdout=subprocess.PIPE,check=True)
            samples = np.frombuffer(output.stdout,'<f4').reshape(-1,2)[:bar].copy()
            ramp = np.linspace(0,1,120)[:,None]
            samples[:120] *= ramp
            samples[-120:] *= ramp[::-1]
            bars.append(samples)
        grooves[family] = bars
    for family in families:
        for cadence in [False, True]:
            bars = []
            for i in range(16):
                pool = grooves[next_chord[family] if cadence and i%2 else family]
                bars.append(pool[(i//2 if cadence else i)%len(pool)])
            name = f"scale-room-{family}-{'change' if cadence else 'hold'}-{shift}.mp3"
            subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(rate),'-ac','2','-i','-',
                            '-b:a','112k',str(app/'public/media'/name)],input=np.concatenate(bars).tobytes(),check=True)
with ThreadPoolExecutor(4) as pool:
    list(pool.map(render_key,range(-5,7)))
