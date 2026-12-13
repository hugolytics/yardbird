import React,{useEffect,useRef,useState} from 'react';
import {Play,Square,LoaderCircle} from 'lucide-react';
import {startTransport} from './transport.js';
import {renderPiano,preloadPiano,voice} from './piano.mjs';
import {pianoPlan} from './hear-plan.mjs';
import './hear-part.css';

export function usePianoPart({source,from,to,transpose,measures,band}){
  const [sound,setSound]=useState(voice);
  useEffect(()=>{
    function changed(){reset();setSound(voice());}
    window.addEventListener('yardbird-voice',changed);
    return ()=>window.removeEventListener('yardbird-voice',changed);
  },[]);
  const [event,setEvent]=useState(null);
  const [error,setError]=useState('');
  const cancel=useRef(null);
  const loop=band?.staffLoop;
  function reset(){
    cancel.current?.();cancel.current=null;
    setEvent(null);
  }
  useEffect(()=>{
    reset();setError('');
    return ()=>{cancel.current?.();cancel.current=null;};
  },[source,from,to,transpose,band?.file,band?.tempo,loop?.first,loop?.last]);
  function toggle(){
    if(cancel.current){reset();return;}
    setError('');
    try {
      const phrase=pianoPlan({xml:source.xml,from,to,transpose,measures,tempo:band?.tempo,
        loop,swing:band?.recordedScore?.straight===false || band?.kind==='chorus'});
      const {bars,times,measures:timeline,looping}=phrase;
      const byNumber=new Map(timeline.map(m=>[m.number,m]));
      setEvent({loading:true});
      const plan={measures:timeline,start:0,end:times.at(-1),speed:1,countIn:0,countSeconds:0,
        async renderAudio(){
          const sampleRate=24000;
          const pcm=await renderPiano(bars,times,sampleRate);
          const buffer=new AudioBuffer({numberOfChannels:1,sampleRate,length:pcm.length});
          buffer.copyToChannel(pcm,0);
          return buffer;
        }};
      cancel.current=startTransport(plan,looping,({phase,trackTime,bar})=>{
        if(phase==='done'){reset();return;}
        const note=byNumber.get(bar)?.events.find(e=>e.start<=trackTime && trackTime<e.end)?.index ?? -1;
        setEvent(prev=>prev?.bar===bar && prev.note===note ? prev : {bar,note});
      },()=>{reset();setError('Could not play the part. Try again.');},reset);
    }catch(e){reset();setError(e.message);}
  }
  const enabled=source;
  const label=event?'Stop '+sound:loop?.first?'Play selected bars on '+sound:'Play written notes on '+sound;
  const Icon=event?.loading?LoaderCircle:event?Square:Play;
  const button=enabled && <button className="piano-part" type="button" onClick={toggle}
    onPointerDown={()=>{void preloadPiano().catch(()=>{});}}
    aria-label={label} title={label} aria-pressed={Boolean(event)}>
    <Icon aria-hidden="true" size={13} fill={event?.loading?'none':'currentColor'}/>
    <span>{event?'Stop':<>Play<br/>notes</>}</span>
  </button>;
  return {button,event,error};
}
