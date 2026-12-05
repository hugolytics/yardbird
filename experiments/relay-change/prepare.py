"""Prepare the local playback examples from the lesson recordings and the checked vamp grid."""
from pathlib import Path
import json, subprocess, xml.etree.ElementTree as ET
import numpy as np
from scipy.io.wavfile import write
root=Path(__file__).resolve().parents[2]
lab=root.parent/'Lesson audio review/Blues News/Relay change lab'
media=root/'public/media'
lesson=json.loads((root/'data/blues-news.json').read_text())['lesson']
def clip(src,out,start,end,volume=None):
 cmd=['ffmpeg','-loglevel','error','-y','-i',str(src),'-ss',str(start),'-t',str(end-start)]
 if volume:cmd+=['-af',volume]
 subprocess.run(cmd+['-ar','44100',str(lab/out)],check=True)
study=lesson['spineBands']['first-etude']
booktimes=[x[1] for x in study['recordedScore']['bars'][:7]]
for key,offset in [('file',study['recordedScore']['bandOffset']),('guide',0)]:
 clip(root/'public'/study[key],'book-'+key+'.wav',booktimes[0]+offset,booktimes[-1]+offset)
book=[]
for m in ET.parse(media/'blues-news-book.musicxml').findall('.//part/measure')[:6]:
 notes=[]
 for n in m.findall('note'):
  p=n.find('pitch');value=None if p is None else p.findtext('step')+{'1':'#','-1':'b','0':''}[p.findtext('alter','0')]+p.findtext('octave')
  notes.append([value,int(n.findtext('duration'))/12])
 book.append(notes)
relay=json.loads((lab/'exercise-notes.json').read_text())
a=lesson['spineBands']['fresh-relay']['recordings'][0]['barTimes']
v=json.loads((lab/'vamp-times.json').read_text())
def piano(name,bars,grid):
 sr=22050;y=np.zeros(round((grid[-1]+.06)*sr))
 for i,(l,r) in enumerate(zip(grid,grid[1:])):
  beat=0
  for note,dur in bars[i%len(bars)]:
   def sec(b):return l+(r-l)*(int(b)+(2/3 if b%1 else 0))/4
   if note:
    n={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[note[0]]+(12*(int(note[-1])+1))+note.count('#')-9
    start=round(sec(beat)*sr); length=round((sec(beat+dur)-sec(beat))*.94*sr)
    t=np.arange(length)/sr; phase=t*2*np.pi*440*2**((n-69)/12)
    env=np.minimum(1,t/.006)*np.exp(-2.2*t)*np.minimum(1,(length/sr-t)/.045)
    y[start:start+length]+=.24*env*np.sin(phase+.85*np.exp(-6*t)*np.sin(2*phase))
   beat+=dur
 write(str(lab/name),sr,np.int16(y*32767))
piano('relay-guide.wav',relay,a);piano('vamp-guide.wav',relay[:2],v)
mont=root.parent/'montuno-swing-study/suno-control-study'
for src,out,start in [(mont/'Tres and piano.mp3','mont-original',.108),(mont/'B2 pair/Sax-reduced backing.wav','mont-reduced',.108),(media/'montuno-major-room-band.mp3','mont-cut',19.03825),(media/'montuno-major-room-alto.mp3','mont-guide',19.03825)]:
 clip(src,out+'.mp3',start,start+14.27869,'loudnorm=I=-18:LRA=9:TP=-1.5')
manifest=dict(relay=relay,book=book,chorus=a,vamp=v,bookGrid=[t-booktimes[0] for t in booktimes])
if (lab/'alternate.json').exists(): manifest.update(json.loads((lab/'alternate.json').read_text()))
(lab/'music.json').write_text(json.dumps(manifest))
