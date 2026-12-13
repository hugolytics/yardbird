import React,{useEffect,useState} from 'react';

function timestamp(t){
  const n=Math.floor(Math.max(0,t || 0));
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}

// Use the media clock even on iOS, where duration can arrive only after first play.
export function PlaybackLine({audioRef,title,detail,compactDetail,windowStart=0,windowEnd,position}) {
  const [{time,duration},update]=useState({time:0,duration:0});
  useEffect(()=>{
    const a=audioRef.current;
    const sync=()=>update({time:a.currentTime,duration:Number.isFinite(a.duration)?a.duration:0});
    const events=['durationchange','emptied','timeupdate','seeked','loadedmetadata'];
    events.forEach(event=>a.addEventListener(event,sync));
    sync();
    return ()=>events.forEach(event=>a.removeEventListener(event,sync));
  },[audioRef]);
  const start=Math.max(0,windowStart);
  const end=windowEnd && duration ? Math.min(duration,windowEnd) : duration;
  const ready=end>start;
  const now=ready ? Math.max(start,Math.min(time,end)) : start;
  const progress=ready ? (now-start)/(end-start) : 0;
  const seek=e=>{
    const t=Number(e.target.value);
    audioRef.current.currentTime=t;
  };
  return <div className="playback-line">
    <div className="playback-info">
      {title && <strong>{title}</strong>}
      {detail && <span className="playback-detail">
        <span>{detail}</span><span>{compactDetail || detail}</span>
      </span>}
      <span className="playback-time">{ready ? <>{position && <b>{position}</b>} {timestamp(now)}<span> / {timestamp(end)}</span></> : 'Loading…'}</span>
    </div>
    <input type="range" min={start} max={ready?end:start+1} disabled={!ready} step="0.01"
      style={{'--progress':progress*100+'%'}} value={now} aria-label="Playback position"
      aria-valuetext={timestamp(now)+' of '+timestamp(end)} onChange={seek}/>
  </div>;
}
