// A/B takes have different downbeats. Preserve the bar and fractional beat, never raw seconds.
export function matchingTime(oldTimes,newTimes,at) {
  if(!oldTimes || !newTimes || newTimes.length<2) return;
  const bar=oldTimes.findIndex((t,i)=>at>=t && at<oldTimes[i+1]);
  if(bar<0)return;
  const phase=(at-oldTimes[bar])/(oldTimes[bar+1]-oldTimes[bar]);
  const i=bar%(newTimes.length-1);
  return newTimes[i]+phase*(newTimes[i+1]-newTimes[i]);
}
export function positionLabel(band,time) {
  if (band.playingAt) return band.playingAt(time);
  const times=band.changeTimes ?? band.barTimes;
  const index=times?.findIndex((t,i)=>time>=t && time<times[i+1]);
  if (index==null || index<0) return '';
  const chart=band.chartBarNumbers;
  if(chart?.length) return 'Bar '+chart[index%(band.changeTimes ? 2 : chart.length)];
  const count=band.changeTimes ? 2 : band.scoreCycle;
  return 'Bar '+(1+(count ? index%count : index));
}

// A staff loop has exact downbeats. Carry its length to the other take,
// or clear it if the new take ends before the selected phrase does.
export function matchingLoop(oldTimes,newTimes,loop) {
  const first=oldTimes?.indexOf(loop.start);
  const last=oldTimes?.indexOf(loop.end);
  if (!(first>=0 && last>first && newTimes?.length>1)) return null;
  const i=first%(newTimes.length-1), j=i+last-first;
  return j<newTimes.length ? {...loop,start:newTimes[i],end:newTimes[j]} : null;
}
