import {scoreToRecording} from './recorded-score.mjs';

// A bar can have multiple visits (repeats and endings). Keep the recorded
// order and its measured boundaries, even when only part of the score is shown.
export function scoreLayer(plan,map) {
  if(!map?.bars?.length) return {...plan,independent:true};
  const printed=new Map(plan.measures.map((m,i)=>[m.number,plan.bars[i]]));
  const visits=map.bars;
  const first=visits.findIndex(([n])=>printed.has(n));
  const last=visits.findLastIndex(([n])=>printed.has(n));
  if(first<0)return {...plan,independent:true};
  const bars=[], times=[];
  for(let i=first;i<=last;i++){
    const [bar,t]=visits[i];
    bars.push(printed.get(bar) ?? {notes:[]});
    times.push(scoreToRecording(map,t,true));
    if(map.answers?.[bar]!=null){
      bars.push({notes:[]});
      times.push(scoreToRecording(map,map.answers[bar],true));
    }
  }
  times.push(scoreToRecording(map,visits[last+1]?.[1] ?? map.end,true));
  if(times.some((t,i)=>!Number.isFinite(t) || t<0 || (i && t<=times[i-1])))return {...plan,independent:true};
  return {bars,times};
}

export function practiceLayer(band,score) {
  if(band.guideTimes && band.bars)return {bars:band.bars,times:band.timeline ?? band.guideTimes};
  if(band.layer)return band.layer;
  if(score && !score.independent)return score;
  if(band.bars?.length && band.allowSynthHorn!==false && band.tempo>0 && band.rate>0 && Number.isFinite(band.start)){
    const step=240*band.rate/band.tempo;
    return {bars:band.bars,times:Array.from({length:band.bars.length+1},(_,i)=>band.start+i*step)};
  }
  return score;
}
