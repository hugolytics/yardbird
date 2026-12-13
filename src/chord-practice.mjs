import {localMedia} from './model.mjs';

// Each measured interval belongs to a chord. Two changes in the same bar
// share a printed number but have independent starts and ends.
export function chartSlots(bars,first=1) {
  return bars.flatMap((bar,i)=>bar.map((symbol,j)=>({
    symbol,bar:first+i,beat:1+4*j/bar.length,split:bar.length>1
  })));
}

// Score coordinates start at 1 even when an excerpt starts later in the book.
// Keep them intact for the staff and use the printed numbers on the transport.
export function staffSpan(slots,range,vamp=false) {
  const offset=slots[0].bar-1;
  const first=range.first+offset,last=range.last+offset;
  const label=first===last ? 'Bar '+first : 'Bars '+first+'–'+last;
  if (vamp) return {...range,label,index:0,endIndex:1,vamp:true};
  return {...range,label,index:slots.findIndex(s=>s.bar===first),endIndex:slots.findLastIndex(s=>s.bar===last)};
}

export function changeWindow(slots,anchor,count) {
  if (!slots[anchor] || count<1 || count>slots.at(-1).bar-slots[0].bar+1) return null;
  const first=Math.min(slots[anchor].bar,slots.at(-1).bar-count+1);
  const last=first+count-1;
  return {index:slots.findIndex(s=>s.bar===first),endIndex:slots.findLastIndex(s=>s.bar===last),
    label:'Bars '+first+'–'+last};
}

const validGrid=times=>Array.isArray(times) && times.length>1 &&
  times.every((t,i)=>Number.isFinite(t) && t>=0 && (!i || t>times[i-1]));

export function validVamp(vamp) {
  return Boolean(vamp?.file && localMedia(vamp.file) && validGrid(vamp.barTimes) &&
    vamp.barTimes.length>=5 && vamp.barTimes.length%2===1);
}

export function timedChart(band,slotCount) {
  if (!slotCount || !validGrid(band?.barTimes)) return false;
  const intervals=band.barTimes.length-1;
  return intervals===slotCount || Boolean((band.repeatBacking || band.fromStart) && intervals%slotCount===0);
}

// A chart loop is stored by slot so a new recording can bring its own timing.
// A score loop already has exact times and must survive passing through here.
export function chartBand(band,props,practiceKey=0) {
  if (!props?.changes || !band.barTimes) return band;
  const bars=props.changes.split('|').map(bar=>bar.trim().split(/\s+/));
  const chartBarNumbers=chartSlots(bars,props.firstBar||1).map(slot=>slot.bar);
  if (timedChart(band,chartBarNumbers.length)) band={...band,chartBarNumbers};
  const range=band.staffLoop;
  if (!range || !Object.hasOwn(range,'index')) return band;
  const {index,endIndex=index}=range;
  const vamp=props.changeStudy?.vamp;
  if (range.vamp && (!band.keys || !practiceKey) && index===0 && endIndex===1 && validVamp(vamp)) {
    const start=vamp.barTimes[0],end=vamp.barTimes.at(-1);
    return {...band,file:vamp.file,tempo:vamp.tempo,label:vamp.label || 'Two-chord vamp',recordings:null,
      guide:null,start,end,changeTimes:vamp.barTimes,
      staffLoop:range.first ? range : {...range,start,end}};
  }
  // A staff selection already chose the pass nearest playback. Only remap
  // from logical slots if those boundaries are absent in the new recording.
  if (range.first && !range.vamp && band.barTimes.includes(range.start) &&
      band.barTimes.includes(range.end)) return band;
  const start=band.barTimes[index ?? 0];
  const end=index==null ? band.barTimes.at(-1) : band.barTimes[endIndex+1];
  return {...band,staffLoop:end>start ? {...range,vamp:false,start,end} : null};
}

// These are practice notes over a rhythm section. The recording establishes
// the beat and bar only, never evidence that a particular pitch is sounding.
export function changeMap(study,band,bars) {
  if (study?.file && !localMedia(study.file)) return null;
  const times=band.changeTimes ?? band.barTimes;
  const written=band.changeTimes ? bars.slice(0,2) : bars;
  const slots=chartSlots(written);
  if (!validGrid(times) || !slots.length || (times.length-1)%slots.length) return null;
  const visits=[];
  for(let i=0;i<times.length-1;i++){
    const slot=slots[i%slots.length];
    if(slot.beat===1) visits.push([slot.bar,times[i],4,false]);
  }
  return {score:study?.file ?? 'inline-changes',straight:!study?.swing,barFollowOnly:true,bandOffset:0,bars:visits,end:times.at(-1)};
}
