import React,{useEffect,useState} from 'react';
import {interruptTransport} from './transport.js';

// The trade is the same performance with four bars of space for the reply.
// Rendering it on the band's clock keeps loop boundaries sample-aligned.
export function KeyboardPreview({band,audioRef,onMode}){
  const [mix,setMix]=useState('Band');
  const [error,setError]=useState('');
  const grid=band.timeline || band.guideTimes;
  const trade=mix==='Trade';
  useEffect(()=>{
    const a=audioRef.current;
    a.setGuide({bars:band.bars,times:grid,trade:false});
    setMix('Band');
    return ()=>{a.setGuide(undefined);delete a.dataset.keys;};
  },[band.blockId,band.file,grid]);
  useEffect(()=>{
    audioRef.current.dataset.keys=mix;
    onMode(mix);
  },[mix,band.blockId,band.file,grid]);
  async function change(next){
    const a=audioRef.current;
    const trading=next==='Trade';
    interruptTransport();
    setError('');
    if(trading!==trade){
      a.setGuide({bars:band.bars,times:grid,trade:trading});
    }
    setMix(next);
    try{
      await a.mix(next==='Part'?'Notes':next);
    }catch(e){
      if(e.name!=='AbortError'){setError('Tap Play to hear the part.');setMix('Band');}
    }
  }
  return <div className="band-mixes" role="group" aria-label="Score and band">
    {(band.timeline?['Part','Band','Both','Trade']:['Part','Band','Both']).map(t=><button title={t==='Trade'?'Hear bars 1–4, then play your answer in bars 5–8':undefined} key={t} aria-pressed={t===mix} onClick={()=>change(t)}>{t}</button>)}
    {error && <span role="alert">{error}</span>}
  </div>;
}
