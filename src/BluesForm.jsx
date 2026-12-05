import React, {useEffect, useRef, useState} from 'react';
import {Headphones, Play, Square} from 'lucide-react';
import {useBandClock} from './SpineBand.jsx';
import {startTransport} from './transport.js';

import {transposeChord as shifted} from './spine-band.mjs';

export function BluesForm({lesson,props,active}) {
  const [choice,setChoice]=useState(0);
  const versions=lesson.chorusVersions;
  const version=versions?.[choice];
  const clock=useBandClock(active,lesson.measures,true);
  const bpm=clock.band?.tempo ?? version?.bpm ?? lesson.bpm;
  const shift=clock.band?.key ?? version?.shift ?? 0;
  const tracks=version?.tracks ?? lesson.tracks;
  const [position,setPosition] = useState(null);
  const [error,setError] = useState('');
  const stopRef = useRef(null);
  function stop() {stopRef.current?.();stopRef.current=null;setPosition(null);}
  useEffect(()=>{
    if (!active) stop();
    return ()=>stopRef.current?.();
  },[active]);
  function play(guide) {
    const beat = 60/bpm;
    setError('');
    setPosition({phase:'loading'});
    const plan = {measures:lesson.measures,beat,speed:bpm/lesson.bpm,countIn:4,accentEvery:4,countSeconds:beat*4,
      start:lesson.measures[0].start,end:lesson.measures.at(-1).end,file:tracks[guide?'demonstration':'backing']};
    stopRef.current = startTransport(plan,true,p=>setPosition(p),err=>{stop();setError(err.message);},stop);
  }
  return <div className="blues-form">
    <p>{props.cue}</p>
    {!clock.band && versions && <div className="practice-settings"><label>Band <select value={choice} onChange={event=>{stop();setChoice(Number(event.target.value));}}>
      {versions.map((v,i)=><option key={v.label} value={i}>{v.label}</option>)}
    </select></label></div>}
    <div className="chorus-grid">{lesson.measures.map(m=><div key={m.number} className={(clock.band?clock.position:position)?.bar===m.number?'current':''}>
      <small>{m.number}</small><strong>{shifted(m.chord,shift)}</strong><span>{shifted(m.concert,shift)} concert</span>
    </div>)}</div>
    {!clock.band && <><div className="transport-actions">
      <button className="play-button" disabled={!active} onClick={()=>play(false)}><Play size={17}/> Loop chorus</button>
      <button disabled={!active} onClick={()=>play(true)}><Headphones size={17}/> Trade with sax</button>
      <button className="icon-control" aria-label="Stop playback" disabled={!position} onClick={stop}><Square size={16}/></button>
    </div>
    <div className="transport-clock"><span>{position?.phase==='count'?'Count in':position?.bar?'Bar '+position.bar:'Four clicks in'}</span><span>Written {shifted('F♯7',shift).slice(0,-1)} · Concert {shifted('A7',shift).slice(0,-1)} · {bpm} BPM</span></div></>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
