"""Prepare the local publisher études and chord-room audio used in the blues reader."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import argparse
import shutil
import subprocess
import numpy as np

app=Path(__file__).resolve().parents[1]
media=app/'public/media'
library=app.parent/'Essential Jazz Etudes'
pipeline=Path(os.environ.get('JAZZ_PRACTICE_PIPELINE',Path.home()/'VScode-projects/jazz-practice-pipeline'))
charts=pipeline/'data/whole-book-refinement/experiments/reviewed-book'
rate=24000
form=[0,5,0,0,5,5,0,0,7,5,0,7]
def ff(args,pcm=None):
    return subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y',*args],input=pcm,stdout=subprocess.PIPE,check=True).stdout
def prepare_sources():
    for slug,title in [('slo-mo-blues',"Slo' Mo' Blues"),('beboppin-alice',"BeBoppin' Alice")]:
        shutil.copyfile(next((charts/slug).glob('*corrected draft.musicxml')),media/(slug+'.musicxml'))
        for role,track in [('band','Backing track'),('demo','Demonstration')]:
            shutil.copyfile(library/title/'audio'/(track+'.mp3'),media/(slug+'-'+role+'.mp3'))
    ff(['-i',str(app.parent/'hummin-audio/source/Hummin - Country Preacher.wav'),'-b:a','160k',str(media/'blues-hummin-live.mp3')])
    for i in range(1,4):
        path=(pipeline/'data/hummin-study/alto-e')/f'phrase-{i}.musicxml'
        shutil.copyfile(path,media/f'blues-hummin-phrase-{i}.musicxml')

def shifted(stem,k):
    src=media/(stem+'.mp3')
    if not k:return src
    dest=media/f'{stem}-key-{k}.mp3'
    pitch=2**(k/12)
    ff(['-i',str(src),'-af',f'aresample=32000,asetrate={round(32000*pitch)},aresample=32000,atempo={1/pitch}', '-b:a','112k',str(dest)])
    return dest
def render(k, rooms_only):
    if rooms_only:
        suffix=f'-key-{k}' if k else ''
        bed=media/f'blues-sunday-backing{suffix}.mp3'
    else:
        for stem in ['blues-news-publisher-band','blues-news-publisher-demo','beboppin-alice-band','beboppin-alice-demo','slo-mo-blues-band','slo-mo-blues-demo','blues-sunday-trades']:
            shifted(stem,k)
        bed=shifted('blues-sunday-backing',k)
    pcm=np.frombuffer(ff(['-i',str(bed),'-ar',str(rate),'-ac','2','-f','f32le','-']),'<f4').reshape(-1,2)
    bar=round(2.5*rate)
    for name,root,destination in [('i',0,5),('iv',5,0),('v',7,5)]:
        for cadence in [False,True]:
            out=[]
            for j in range(96):
                chord=destination if cadence and j%2 else root
                options=[n+1 for n,r in enumerate(form*8) if r==chord]
                n=options[(j*3+j//2)%len(options)]
                b=pcm[n*bar:(n+1)*bar].copy()
                ramp=np.linspace(0,1,160)[:,None];b[:160]*=ramp;b[-160:]*=ramp[::-1];out.append(b)
            dest=media/f"blues-room-{name}-{'change' if cadence else 'hold'}-{k}.mp3"
            ff(['-f','f32le','-ar',str(rate),'-ac','2','-i','-','-b:a','112k',str(dest.with_suffix('.tmp.mp3'))],np.concatenate(out).tobytes())
            dest.with_suffix('.tmp.mp3').replace(dest)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--rooms-only',action='store_true',help='Use the existing keyed Sunday shuffle recordings')
    args=parser.parse_args()
    if not args.rooms_only:prepare_sources()
    with ThreadPoolExecutor(4) as pool:list(pool.map(lambda k:render(k,args.rooms_only),range(-5,7)))
