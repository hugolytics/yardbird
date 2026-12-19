// A lesson chapter is a navigation label. It is not a playback session.
// Use the recording clock for scored performances across chapter boundaries.
export function playerKey(band, takeGroup) {
  if (band.kind==='recording' && !band.guide) return 'recording-session';
  return takeGroup ?? band.group;
}

export function cueWhilePlaying(player, pending, at) {
  if (!Number.isFinite(at)) return pending;
  if (pending) return {...pending,at};
  if (player.readyState>=1) player.currentTime=at;
  return pending;
}

// Independent practice passages have their own cue. Browsing a long
// transcription must instead leave the performance at its current position.
export function needsCue(old,band,time) {
  return Boolean(old && old.file===band.file && band.cueWhilePaused &&
    band.recordedScore?.barFollowOnly && !band.recordedScore.melodyFile &&
    old.recordedScore?.score!==band.recordedScore.score &&
    (old.start!==band.start || old.end!==band.end) &&
    (time<band.start || time>=band.end));
}

// A running tap is a cue for the same point in the bar. A downbeat lands
// on the next one, a pickup keeps its placement. No timer for unmapped time.
export function cueBoundary(times,now,target) {
  if(!times?.length || !Number.isFinite(now) || !Number.isFinite(target))return;
  const visit=t=>times.findIndex((a,i)=>a<=t && t<times[i+1]);
  const from=visit(now),to=visit(target);
  if(from<0 || to<0)return;
  const phase=(target-times[to])/(times[to+1]-times[to]);
  const bar=times[from+1]-times[from];
  const point=times[from]+phase*bar;
  // Do not wait a full bar for a beat the player just caught.
  if(Math.abs(point-now)<.04)return;
  if(point>now)return point;
  if(from+2>=times.length)return;
  return times[from+1]+phase*(times[from+2]-times[from+1]);
}

export function queueCue(player,times,target) {
  if(!Number.isFinite(target))return;
  const edge=!player.paused && cueBoundary(times,player.currentTime,target);
  if(!edge || (player.region && (edge>=player.region.end || target<player.region.start || target>=player.region.end))) {
    player.currentTime=target;
    return;
  }
  let frame,cancelled=false;
  function cancel(){
    if(cancelled)return;
    cancelled=true;
    cancelAnimationFrame(frame);
    for(const event of ['pause','seeking','ended','emptied'])player.removeEventListener(event,cancel);
    player.dispatchEvent(new Event('yardbird-cue-clear'));
  }
  function check(){
    const delta=player.currentTime-edge;
    if(player.paused || delta>.15)return cancel();
    if(delta<0){frame=requestAnimationFrame(check);return;}
    cancel();
    player.currentTime=target+delta;
  }
  for(const event of ['pause','seeking','ended','emptied'])player.addEventListener(event,cancel);
  frame=requestAnimationFrame(check);
  return cancel;
}
