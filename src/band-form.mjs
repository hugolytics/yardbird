// The exercise starts at a different bar in each performance. Everything
// outside it is a chord chart in the student's written key, never a guess
// that the last phrase of the score repeats indefinitely.
export function validArrangement(take, map) {
  const {times,changes,first,tempo,label} = take ?? {};
  return Boolean(map?.score && map.bars?.length && map.barFollowOnly &&
    typeof label==='string' && label.trim() && Number.isFinite(tempo) && tempo>0 &&
    Array.isArray(times) && times.every((t,i)=>Number.isFinite(t) && t>=0 && (!i || t>times[i-1])) &&
    Array.isArray(changes) && changes.length===times.length-1 &&
    changes.every(bar=>typeof bar==='string' && bar.trim()) &&
    Number.isInteger(first) && first>=1 && first+map.bars.length<=times.length);
}

export function arrangeBand(band,take) {
  if(!take)return band;
  const {times,first,tempo,file,title}=take;
  const score=band.recordedScore;
  const barTimes=times.slice(first-1,first+score.bars.length);
  const end=barTimes.at(-1);
  return {...band,file,label:title,tempo,start:barTimes[0],end,barTimes,form:take,
    recordedScore:{score:score.score,barFollowOnly:true,straight:score.straight,bandOffset:0,end,
      bars:score.bars.map(([n,,beats],i)=>[n,barTimes[i],beats,false])}};
}

export function formPosition({times,changes},time) {
  const i=times.findIndex((t,j)=>t<=time && time<times[j+1]);
  if(i<0)return null;
  const chords=changes[i].trim().split(/\s+/);
  const fraction=(time-times[i])/(times[i+1]-times[i]);
  return {index:i,slot:Math.floor(fraction*chords.length)};
}
