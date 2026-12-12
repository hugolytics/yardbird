import React,{useRef} from 'react';
import {Info,X} from 'lucide-react';

// Keep credits and longer listening notes available without resizing the score or pausing the band.
export function SongInfo({name,detail,notes}){
  const dialog=useRef(null);
  const title=[name,detail].filter(Boolean).join(' · ');
  return <div className="song-info">
    <span title={title}><strong>{name}</strong>{detail && ' · '+detail}</span>
    <button aria-label="Song details" aria-haspopup="dialog" onClick={()=>dialog.current.showModal()}><Info size={19}/></button>
    <dialog ref={dialog} aria-label="Song details" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      <div>
        <button aria-label="Close song details" onClick={()=>dialog.current.close()}><X size={21}/></button>
        <strong>{name}</strong>
        {detail && <p>{detail}</p>}
        {notes && <p>{notes}</p>}
      </div>
    </dialog>
  </div>;
}
