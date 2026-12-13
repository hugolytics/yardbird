// Play the first written staff, independent of the recording's clock.
// Durations in MusicXML are already adjusted for dots and tuplets.
const steps={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const intervals=['-P4','-M3','-A2','-M2','-A1','','m2','M2','m3','d4','P4','d5'];
const value=(el,selector,fallback=0)=>Number(el.querySelector(selector)?.textContent ?? fallback);

export function pianoPlan({xml,from=1,to,transpose='',measures=[],tempo,loop,swing=false}){
  const part=new DOMParser().parseFromString(xml,'application/xml').querySelector('score-partwise > part');
  if(!part)throw new Error('No written part in this score.');
  const shift=intervals.indexOf(transpose)-5;
  if(shift < -5)throw new Error('Cannot read this transposition.');
  const printed=[...part.querySelectorAll(':scope > measure')];
  const last=to ?? printed.length;
  const selected=loop?.first>=from && loop.last>=loop.first && loop.last<=last;
  const firstBar=selected ? loop.first : from, lastBar=selected ? loop.last : last;
  const timing=new Map(measures.map(m=>[m.number,m]));
  const ties=new Map();
  const bars=[], times=[0], timeline=[];
  // Older Yardbird alto charts omit MusicXML transpose information.
  let writtenToConcert=-9;
  let divisions=1, beats=4, bpm=96, count=0;
  for(let n=1;n<=lastBar && n<=printed.length;n++){
    const m=printed[n-1];
    divisions=value(m,'attributes > divisions',divisions);
    const meter=m.querySelector('attributes > time');
    if(meter)beats=value(meter,'beats',4)*4/value(meter,'beat-type',4);
    bpm=Number(m.querySelector('sound[tempo]')?.getAttribute('tempo')) || bpm;
    const transposition=m.querySelector('attributes > transpose');
    if(transposition?.querySelector('chromatic')){
      writtenToConcert=value(transposition,'chromatic')+12*value(transposition,'octave-change');
    }
    if(n<firstBar)continue;
    const marks=[];
    let cursor=0,onset=0,endBeat=0;
    for(const node of m.children){
      const dur=value(node,'duration')/divisions;
      if(node.localName==='backup'){cursor-=dur;continue;}
      if(node.localName==='forward'){cursor+=dur;endBeat=Math.max(endBeat,cursor);continue;}
      if(node.localName!=='note')continue;
      if(!node.querySelector('chord')){onset=cursor;cursor+=dur;}
      endBeat=Math.max(endBeat,cursor,onset+dur);
      const pitch=node.querySelector('pitch');
      if(!pitch)continue;
      const midi=12*(value(pitch,'octave')+1)+steps[pitch.querySelector('step').textContent]+value(pitch,'alter')+shift;
      const articulation=node.querySelector('staccato')?'staccato':node.querySelector('accent,strong-accent')?'accent':undefined;
      const tied=type=>Boolean(node.querySelector('tie[type="'+type+'"],tied[type="'+type+'"]'));
      marks.push({midi,articulation,grace:Boolean(node.querySelector('grace')),beat:onset,end:onset+dur,attack:!tied('stop'),held:tied('start')});
    }
    const span=endBeat || beats;
    const ref=timing.get(n);
    const reference=ref && ref.end>ref.start && ref.notes?.length===marks.length;
    const duration=reference ? ref.end-ref.start : span*60/(Number(tempo)>0 ? tempo : bpm);
    const unit=duration/4, start=times.at(-1), end=start+duration;
    const notes=[], events=[];
    const phrasing=t=>swing && Math.abs(t%1-.5)<.001 ? t+1/6 : t;
    // A slashed grace note borrows a short part of the next attack. Leave
    // both the following release and the downbeat of the next bar in place.
    for(let i=0;i<marks.length-1;i++){
      if(!marks[i].grace)continue;
      let j=i+1;
      while(marks[j]?.grace)j++;
      if(j===marks.length)break;
      const main=marks[j], startBeat=main.beat;
      const step=Math.min(.055*span/duration,(main.end-main.beat)*.35/(j-i));
      for(let k=i;k<j;k++){
        marks[k].beat=startBeat+(k-i)*step;
        marks[k].end=startBeat+(k-i+1)*step;
      }
      main.beat=startBeat+(j-i)*step;
      i=j;
    }
    for(const [index,mark] of marks.entries()){
      const {midi,articulation}=mark;
      const note=reference && ref.notes[index];
      const attack=note ? note.start-ref.start : phrasing(mark.beat)*duration/span;
      const release=note ? note.end-ref.start : phrasing(mark.end)*duration/span;
      if(!(release>attack && Number.isFinite(midi)))continue;
      const event={index,start:start+attack,end:start+release};
      events.push(event);
      const tied=!mark.attack && ties.get(midi);
      if(tied)tied.note.length=(event.end-tied.start)/tied.unit;
      else {
        const sound={midi,beat:attack/unit,length:(release-attack)/unit,articulation};
        notes.push(sound);
        if(mark.held)ties.set(midi,{note:sound,start:event.start,unit});
        count++;
      }
      if(!mark.held)ties.delete(midi);
    }
    bars.push({notes,writtenToConcert});
    times.push(end);
    timeline.push({number:n,start,end,events});
  }
  if(!count || !Number.isFinite(times.at(-1)))throw new Error('No pitched notes in these bars.');
  return {bars,times,measures:timeline,looping:Boolean(selected)};
}
