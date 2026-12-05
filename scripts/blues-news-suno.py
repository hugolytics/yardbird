"""Arrange the downloaded Sunday organ shuffle on the lesson clock. Requires numpy and ffmpeg."""
import json
import subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np

APP=Path(__file__).resolve().parents[1]
MEDIA=APP/'public/media'
SOURCE=APP.parent/'Lesson audio review/Blues News/Suno tempo set/Sunday organ shuffle.m4a'
RATE=24000
TEMPOS=[60,72,80,84,96,120]
FORM=[9,2,9,9,2,2,9,9,4,2,9,4]

def ff(args,data=None):
    return subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*args],input=data,stdout=subprocess.PIPE,check=True).stdout
def read(path):
    return np.frombuffer(ff(['-i',str(path),'-ar',str(RATE),'-ac','2','-f','f32le','-']),'<f4').reshape(-1,2)
def encode(name,a):
    ff(['-f','f32le','-ar',str(RATE),'-ac','2','-i','-','-b:a','144k',str(MEDIA/name)],a.astype('<f4').tobytes())

audio=read(SOURCE)
mono=audio.mean(axis=1)
# Follow the recording's beat, allowing local drift. Score bass at the start
# of each bar and upper chord tones through its interior independently.
hop=120
frames=np.lib.stride_tricks.sliding_window_view(mono,960)[::hop]
on=np.zeros(len(frames))
last=None
for i in range(0,len(frames),1024):
    spectra=np.log1p(12*np.abs(np.fft.rfft(frames[i:i+1024]*np.hanning(960))))
    previous=spectra[:1] if last is None else last
    on[i:i+len(spectra)]=np.maximum(np.diff(np.concatenate([previous,spectra]),axis=0),0).mean(axis=1)
    last=spectra[-1:]
time=(np.arange(len(on))*hop+480)/RATE
# Track an onset-rich quarter-note grid near 98 BPM, avoiding half-beat jumps.
beat=.613
grid=[.045]
for _ in range(398):
    target=grid[-1]+beat
    idx=np.flatnonzero(abs(time-target)<.068)
    if not len(idx):break
    score=on[idx]/max(.015,on[idx].max())-.68*((time[idx]-target)/.067)**2
    measured=time[idx[score.argmax()]]
    grid.append(float(measured))
    beat=np.clip(.92*beat+.08*(grid[-1]-grid[-2]),.59,.65)
edges=np.asarray(grid[::4])
notes=np.arange(28,85)
hz=440*2**((notes-69)/12)
freq=np.fft.rfftfreq(16384,1/RATE)
bands=[np.flatnonzero(abs(freq-f)<max(2,f*.024)) for f in hz]
def chroma(start,span,lo,hi):
    times=np.linspace(start,start+span,7)
    frames=[mono[round(t*RATE):round(t*RATE)+4096] for t in times]
    spect=np.abs(np.fft.rfft(np.stack(frames)*np.hanning(4096),n=16384)).mean(axis=0)
    peaks=np.array([spect[idx].max() for idx in bands]);p=peaks.copy()
    for delta,factor in [(12,.35),(19,.18),(24,.09)]:p[delta:]-=factor*peaks[:-delta]
    p=np.maximum(p,0)
    return np.array([p[(notes%12==i)&(notes>=lo)&(notes<=hi)].sum() for i in range(12)])
candidates=[]
for i,(start,end) in enumerate(zip(edges,edges[1:])):
    low=chroma(start+.045,.48,28,51);high=chroma(start+.11,end-start-.43,48,80)
    root=int(low.argmax())
    if root not in FORM:continue
    tones=[(root+x)%12 for x in [4,10]]
    strength=min(high[j]/(np.mean(high)+.0001) for j in tones)
    if strength>1.0 and low[root]/low.sum()>.18:
        candidates.append((i,root))
pools={pc:[i for i,r in candidates if r==pc] for pc in set(FORM)}
assert all(len(p)>=2 for p in pools.values()),pools
print('Recorded bars passing bass-root, major-third and flat-seventh checks:',pools,flush=True)
def bar(i,pc,tempo,shift=0):
    # A short post-roll keeps atempo from dropping a transient at the cut.
    start,end=edges[i:i+2]
    segment=audio[round(start*RATE):round((end+.12)*RATE)]
    factor=2**(shift/12);length=240/tempo
    speed=((end-start)/(length*factor))**.5
    filters=f'asetrate={round(RATE*factor)},aresample={RATE},atempo={speed},atempo={speed},apad'
    out=np.frombuffer(ff(['-f','f32le','-ar',str(RATE),'-ac','2','-i','-','-af',filters,'-t',str(length),'-f','f32le','-'],segment.tobytes()),'<f4').reshape(-1,2).copy()
    edge=round(.007*RATE);out[:edge]*=np.linspace(0,1,edge)[:,None];out[-edge:]*=np.linspace(1,0,edge)[:,None]
    return out

def bank(target):
    # Pick the closest actually recorded root to keep pitch shifting modest.
    source=min(pools,key=lambda pc:abs((target-pc+6)%12-6))
    shift=(target-source+6)%12-6
    choices=pools[source]
    pair=[choices[0],choices[len(choices)//2]]
    encode(f'suno-shuffle-dom-{target}.mp3',np.concatenate([bar(i,source,bpm,shift) for bpm in TEMPOS for i in pair]))
with ThreadPoolExecutor(4) as pool:list(pool.map(bank,range(12)))

old=read(MEDIA/'blues-news-band-96.mp3');front=read(MEDIA/'blues-news-echo-96.mp3')
guide=front-old;bed=np.zeros_like(old);bed[:int(2.5*RATE)]=old[:int(2.5*RATE)]
choices=[]
for j,root in enumerate(FORM*8):
    # Prefer the same position in the actual recording. Reassemble a bar where
    # the generated take departs from the chart or its voicing is ambiguous.
    i=min(pools[root],key=lambda k:abs(k-j))
    choices.append(i+1)
    at=round((2.5+j*2.5)*RATE);bed[at:at+60000]=bar(i,root,96)
end=round(242.5*RATE)
ending=bar(pools[9][-1],9,96)[:RATE].copy()
ending*=np.exp(-np.linspace(0,7,len(ending)))[:,None]
bed[end:end+len(ending)]=ending
gain=min(1,.95/np.abs(bed+guide).max())
encode('blues-sunday-backing.mp3',bed*gain);encode('blues-sunday-trades.mp3',(bed+guide)*gain)
encode('blues-sunday-opening.mp3',audio[:round(edges[4]*RATE)]*np.minimum(1,np.maximum(0,(edges[4]*RATE-np.arange(round(edges[4]*RATE)))/800))[:,None])
ff(['-i',str(SOURCE),'-b:a','160k',str(MEDIA/'blues-sunday-full.mp3')])
for mode in ['backing','trades']:
    ff(['-i',str(MEDIA/f'blues-sunday-{mode}.mp3'),'-af','atempo=0.75','-b:a','128k',str(MEDIA/f'blues-sunday-{mode}-72.mp3')])
print('Quick change opening seconds',edges[:5].round(3),'distinct bars across eight guided choruses',len(set(choices)),flush=True)
for label,step,bpm in [('bb-slow',1,72),('g-fast',-2,120)]:
    pitch=2**(step/12)
    speed=(bpm/96/pitch)**.5
    filters=f'aresample=32000,asetrate={round(32000*pitch)},aresample=32000,atempo={speed},atempo={speed}'
    for mode in ('backing','trades'):
        ff(['-t','34','-i',str(MEDIA/f'blues-sunday-{mode}.mp3'),'-af',filters,'-b:a','144k',str(MEDIA/f'blues-sunday-{mode}-{label}.mp3')])
