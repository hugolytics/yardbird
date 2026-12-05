import React,{useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';
import {createPortal} from 'react-dom';
import {pauseLessonAudio,interruptTransport} from './transport.js';

export function MediaDialog({label,children}) {
  const ref=useRef(null);
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    if(open && !ref.current.open)ref.current.showModal();
  },[open]);
  return <><button className="media-button" onClick={()=>{interruptTransport();pauseLessonAudio();setOpen(true);}}>{label}</button>
    {open && createPortal(<dialog className="lesson-media-dialog" ref={ref} aria-label={label} onClose={()=>setOpen(false)}>
      <header><strong>{label}</strong><button autoFocus aria-label="Close and return to slide" onClick={()=>ref.current.close()}><X size={20}/></button></header>
      {children}
    </dialog>,document.body)}</>;
}
