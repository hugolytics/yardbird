"""Build the Montuno play-alongs from locally owned Suno takes. Run from the app root.
Requires numpy and ffmpeg. Original lesson media are inputs and are never overwritten.
"""
import json
import subprocess
from pathlib import Path
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import numpy as np

MEDIA = Path('public/media')
STUDY = Path('../montuno-swing-study/suno-control-study')
RATE = 24000
SOURCE_BAR = 240/104
# Measured bar identities are in the study's Chord checks by bar.csv.
# The dominant supplies the shell under the player's flat ninth.
# The diminished triad supplies the shell under the player's half-diminished seventh.
SOURCES = {'six':('Tres pair',7,(1,13)), 'dom':('Tres pair',2,(3,7)),
           'minor':('B2 pair',7,(9,13)), 'dim':('C1 pair',11,(5,5))}
QUALITIES = ['six','dom','minor','dim']
TEMPOS = [60,72,80,84,96,120]
p = Path('data/montuno.json')
project = json.loads(p.read_text())
lesson = project['lesson']

def ffmpeg(args, data=None):
    return subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*args],
                          input=data,stdout=subprocess.PIPE,check=True).stdout

def raw_file(path):
    data = ffmpeg(['-i',str(path),'-ar',str(RATE),'-ac','2','-f','f32le','-'])
    return np.frombuffer(data,'<f4').reshape(-1,2)

def encode(name,samples):
    ffmpeg(['-f','f32le','-ar',str(RATE),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','112k',str(MEDIA/name)],
           np.asarray(samples,dtype='<f4').tobytes())

def suppress_seventh(clip):
    # The source Gm7 recording also accompanies G harmonic minor. Attenuate its
    # F pitch class and keep the performed minor triad, percussion and room sound.
    size,hop=2048,512
    window=np.hanning(size)
    data=np.pad(clip,((size,size),(0,0)))
    result=np.zeros_like(data)
    weights=np.zeros(len(data))
    hz=np.fft.rfftfreq(size,1/RATE)
    mask=np.ones(len(hz))
    for midi in range(41,90,12):
        freq=440*2**((midi-69)/12)
        mask*=1-.96*np.exp(-.5*((hz-freq)/max(5,freq*.028))**2)
    for i in range(0,len(data)-size,hop):
        spec=np.fft.rfft(data[i:i+size]*window[:,None],axis=0)
        result[i:i+size]+=np.fft.irfft(spec*mask[:,None],axis=0)*window[:,None]
        weights[i:i+size]+=window**2
    return (result/np.maximum(weights[:,None],.01))[size:size+len(clip)]

@lru_cache(None)
def extract(quality,side,compound):
    folder,root,bars=SOURCES[quality]
    at=(bars[side]-1)*SOURCE_BAR
    length=SOURCE_BAR*(.75 if compound else 1)
    # Include a little more of the recorded tail for the tempo filter.
    clip=ffmpeg(['-ss',str(at),'-i',str(STUDY/folder/'Sax-reduced backing.wav'),'-t',str(length+.11),
                 '-ar',str(RATE),'-ac','2','-f','f32le','-'])
    clip=np.frombuffer(clip,'<f4').reshape(-1,2)
    if quality=='minor':clip=suppress_seventh(clip)
    return clip,root,length

@lru_cache(None)
def phrase(quality,root,side,seconds,compound=False):
    clip,source,source_len=extract(quality,side,compound)
    step=(root-source+6)%12-6
    factor=2**(step/12)
    tempo=source_len/(seconds*factor)
    filters=f'asetrate={round(RATE*factor)},aresample={RATE},atempo={tempo**.5:.9f},atempo={tempo**.5:.9f},apad'
    output=ffmpeg(['-f','f32le','-ar',str(RATE),'-ac','2','-i','-','-af',filters,
                   '-frames:a',str(round(seconds*RATE)),'-t',str(seconds),'-f','f32le','-'],clip.astype('<f4').tobytes())
    n=round(seconds*RATE)
    result=np.zeros((n,2),'f4')
    values=np.frombuffer(output,'<f4').reshape(-1,2)[:n]
    result[:len(values)]=values
    edge=round(.008*RATE)
    result[:edge]*=np.linspace(0,1,edge)[:,None]
    result[-edge:]*=np.linspace(1,0,edge)[:,None]
    rms=np.sqrt(np.mean(result**2))
    assert rms>.003,(quality,root,side,seconds,rms)
    return result*min(.145/rms,.85/max(.001,np.max(abs(result))))

def atlas(job):
    quality,pc=job
    chunks=[phrase(quality,pc,side,240/bpm) for bpm in TEMPOS for side in range(2)]
    encode(f'suno-montuno-{quality}-{pc}.mp3',np.concatenate(chunks))

CHART={'E6':('six',7),'A6':('six',0),'B7':('dom',2),'Em6':('minor',7),'Am':('minor',0),
       'B7(♭9)':('dom',2),'F♯ø7':('dim',9)}
def revised(old):
    return {role:'media/suno-'+Path(filename).name.removeprefix('suno-') for role,filename in old.items()}

def build_pair(job):
    key,slow,tracks=job
    speed=.75 if slow else 1
    old={role:raw_file(MEDIA/Path(path).name.removeprefix('suno-')) for role,path in tracks.items()}
    names=revised(tracks)
    bed=old['backing'].copy()
    guide=old['demonstration'][:len(bed)]-old['backing']
    for group in ('major','minor','compound'):
        part=[m for m in lesson['measures'] if m['group']==group]
        if not part:continue
        duration=(part[0]['end']-part[0]['start'])/speed
        for rep in range(2):
            for i,m in enumerate(part):
                quality,pc=CHART[m['chord']]
                t=m['start']/speed+rep*duration*len(part)
                start=round(t*RATE)
                stop=round((t+duration)*RATE)
                audio=phrase(quality,(pc+key)%12,(i+rep)%2,round(duration,8),group=='compound')
                bed[start:stop]=audio[np.minimum(np.arange(stop-start),len(audio)-1)]
    gain=min(1,.96/max(.01,np.max(abs(bed+guide))))
    encode(Path(names['backing']).name,bed*gain)
    encode(Path(names['demonstration']).name,(bed+guide)*gain)
    print('Timed score',key,speed,flush=True)

if __name__=='__main__':
    jobs=[(k['semitones'],slow,k[field]) for k in lesson['practiceKeys'] for slow,field in ((False,'tracks'),(True,'slowTracks'))]
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(atlas,[(q,pc) for q in QUALITIES[:3] for pc in range(12)]))
        list(pool.map(build_pair,jobs))
    # Re-read the current lesson so unrelated authoring edits survive a render.
    project=json.loads(p.read_text());lesson=project['lesson']
    for entry in [lesson,*lesson['practiceKeys']]:
        for field in ('tracks','slowTracks'):entry[field]=revised(entry[field])
    bank_files=[f'media/suno-montuno-{q}-{pc}.mp3' for q in QUALITIES[:3] for pc in range(12)]
    lesson['practiceBanks']=list(dict.fromkeys([*lesson.get('practiceBanks',[]),*bank_files]))
    project['revision']+=1;p.write_text(json.dumps(project,indent=2,ensure_ascii=False)+'\n')
