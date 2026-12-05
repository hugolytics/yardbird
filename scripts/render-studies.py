"""Tempo-match and transpose continuous excerpts from the local Suno study archive."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse
import json
import subprocess

app=Path(__file__).resolve().parents[1]
archive=app.parent/'montuno-swing-study/suno-control-study'
sources={'bells':'A1 pair/Sax-reduced backing.wav','balcony':'C2 pair/Sax-reduced backing.wav',
         'thirds':'Guide length experiment/Four1.mp3','coro':'Guide length experiment/Four2.mp3'}
studies={}
for name in ['montuno','montuno-solo']:
    studies.update(json.loads((app/f'data/{name}.json').read_text())['lesson']['studies'])

def render(job):
    study,key,tempo=job
    factor=2**((study['shift']+key)/12)
    source_bpm=study.get('sourceBpm',104)
    speed=(tempo/source_bpm/factor)**.5
    bars=study.get('playBars',len(study['chart']))
    duration=240/tempo*bars
    path=app/'public/media'/f"study-{study['id']}-{key}-{tempo}.mp3"
    filters=f'aresample=32000,asetrate={round(32000*factor)},aresample=32000,atempo={speed},atempo={speed},apad,afade=t=out:st={duration-.02}:d=.02'
    if factor==1 and tempo==source_bpm:
        filters='aresample=32000'
    inputs=['-ss',str(study.get('sourceOffset',0))]
    limit=['-t',str(duration)]
    if study['id']=='coro':
        # The complete native take keeps playing beyond the scored opening.
        filters=filters.split(',apad')[0]
        limit=[]
    else:
        inputs+=['-t',str(bars*240/source_bpm+.3)]
    temp=path.with_suffix('.tmp.mp3')
    subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error',*inputs,'-i',str(archive/sources[study['id']]),
                    '-map','0:a:0','-af',filters.replace('d=.02','d=0.02'),*limit,'-b:a','112k',str(temp)],check=True)
    temp.replace(path)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--study',choices=sources)
    args=parser.parse_args()
    jobs=[(s,k,t) for s in studies.values() if s['id'] in sources and (not args.study or s['id']==args.study)
          for k in range(-5,7) for t in s['tempos']]
    with ThreadPoolExecutor(4) as pool:list(pool.map(render,jobs))
