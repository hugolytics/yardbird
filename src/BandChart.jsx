import React,{useEffect,useState} from 'react';
import {formPosition} from './band-form.mjs';
import './band-chart.css';

// Keep the staff mounted so returning to the loop also restores the same
// notation zoom and score guide. The chart replaces it only outside the cue.
export function BandChart({audioRef,form,start,end}) {
  const [position,setPosition]=useState(null);
  useEffect(()=>{
    const a=audioRef.current;
    if(!a)return;
    const sync=()=>{
      const t=a.currentTime;
      const next=a.dataset.looping==='true' || (t>=start && t<end) ? null : formPosition(form,t);
      setPosition(old=>old?.index===next?.index && old?.slot===next?.slot ? old : next);
    };
    sync();
    const events=['timeupdate','seeked','loadedmetadata'];
    events.forEach(event=>a.addEventListener(event,sync));
    return ()=>events.forEach(event=>a.removeEventListener(event,sync));
  },[audioRef,form,start,end]);
  if(!position)return null;
  const {index,slot}=position;
  const offset=Math.max(0,Math.min(Math.floor(index/4)*4,form.changes.length-8));
  return <div className="band-chart" role="group" aria-label="Written changes">
    <strong>{form.title} · Bar {index+1} of {form.changes.length}</strong>
    <div>{form.changes.slice(offset,offset+8).map((bar,i)=>
      <button key={offset+i} onClick={()=>{audioRef.current.currentTime=form.times[offset+i];}}
        aria-current={index===offset+i ? 'step':undefined}>
        <small>{offset+i+1}</small>
        {bar.trim().split(/\s+/).map((chord,j)=>
          <span key={j} className={index===offset+i && slot===j?'sounding':''}>{chord}</span>)}
      </button>)}</div>
    <button onClick={()=>{audioRef.current.currentTime=start;}}>Back to the phrase</button>
  </div>;
}
