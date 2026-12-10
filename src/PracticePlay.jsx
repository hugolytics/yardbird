import React,{useEffect,useState} from 'react';
import {Pause,Play} from 'lucide-react';

export function PracticePlay({audioRef, label, onStart, disabled=false}) {
  const [playing,setPlaying]=useState(false);
  useEffect(()=>{
    const audio=audioRef.current;
    if (!audio) return;
    const sync=()=>setPlaying(!audio.paused && !audio.ended);
    const events=['play','pause','ended','emptied','error'];
    sync();
    events.forEach(event=>audio.addEventListener(event,sync));
    return ()=>events.forEach(event=>audio.removeEventListener(event,sync));
  },[audioRef]);
  const Icon=playing?Pause:Play;
  return <button type="button" className="practice-play" disabled={disabled}
    aria-label={playing?'Pause playback':label} title={playing?'Pause playback':label}
    onClick={()=>{const audio=audioRef.current;if (!audio) return;if (audio.paused) onStart();else audio.pause();}}>
    <Icon size={28} fill="currentColor" strokeWidth={1.5} aria-hidden="true"/>
  </button>;
}
