import {cueWhilePlaying,needsCue,queueCue} from './continuity.mjs';
import {mountClock} from './loop-clock.mjs';
import {preloadPiano,chooseVoice,voice} from './piano.mjs';
import {locate} from './follow.mjs';
import {practiceLayer} from './score-layer.mjs';
import {recordingToScore,scoreToRecording} from './recorded-score.mjs';
import {PlaybackLine} from './PlaybackLine.jsx';
import {matchingTime,positionLabel} from './band-position.mjs';
import {LocateFixed,SkipBack,Repeat2,SlidersHorizontal,X} from 'lucide-react';
import React,{createContext,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {PracticePlay} from './PracticePlay.jsx';
import {sourceCycleTime} from './spine-band.mjs';
import {localMedia} from './model.mjs';
import {interruptTransport,pauseLessonAudio} from './transport.js';

export const BandContext=createContext(null);
export function useBandClock(active,measures,repeatChorus=false) {
  const band=useContext(BandContext);
  const [position,setPosition]=useState(null);
  const current=useRef(measures);
  current.current=measures;
  useEffect(()=>{
    if (!active || !band || band.scoreCycle) return;
    let frame;
    function tick(){
      const a=band.ref.current;
      if (a && !a.paused) {
        let t=a.currentTime;
        if(band.kind==='chorus') {
          if(repeatChorus && t>=2.5 && t<242.5)t=2.5+(t-2.5)%30;
        }
        else if(band.kind==='workshop') t*=band.scale;
        else {
          t=sourceCycleTime(band,t);
          t=(t-band.start)/band.rate;
          const duration=current.current.at(-1)?.end;
          if(band.kind==='scale' && duration) t=(t%duration+duration)%duration;
        }
        const bar=current.current.find(m=>m.start<=t && t<m.end);
        setPosition(bar?{trackTime:t,bar:bar.number,phase:'play',soundsScore:(a.dataset.layer==='on' && (a.dataset.keys!=='Trade' || locate(band,a.currentTime)?.n<4)) || a.dataset.soundsScore==='true' && !a.muted && a.volume>0}:null);
      } else setPosition(null);
      frame=requestAnimationFrame(tick);
    }
    tick();return ()=>cancelAnimationFrame(frame);
  },[active,band?.scoreCycle,band?.file,band?.start,band?.end,band?.rate,band?.scale,band?.cycleSeconds,band?.cycleOrigin,band?.formEnd,repeatChorus]);
  return {band:active?band:null,position:active?position:null};
}
function PracticeStep({label,values,current,onChange,previous,next}) {
  const at=values.indexOf(current);
  return <div className="practice-step" role="group" aria-label={label}>
    <button aria-label={previous} disabled={at<=0} onClick={()=>onChange(values[at-1])}>−</button>
    <span>{label}</span>
    <button aria-label={next} disabled={at<0 || at===values.length-1} onClick={()=>onChange(values[at+1])}>+</button>
  </div>;
}
export function SpinePlayer({band,score,onSolo,soloLoop,clearSoloLoop,audioRef,setKey,setTempo,setRecording,playAt,cueAt,takes,takeIndex,onTake}) {
  const [loop,setLoop]=useState(Boolean(band.loopRange));
  const [clock,setClock]=useState(0);
  const [instrument,setInstrument]=useState(voice);
  const [mix,setMix]=useState('Band');
  const guide=Boolean(band.guide && mix==='Both');
  const trade=mix==='Trade';
  const baseLayer=React.useMemo(()=>practiceLayer(band,score),
    [score,band.layer,band.bars,band.guideTimes,band.timeline,band.rate,band.tempo,band.start,band.allowSynthHorn]);
  const layer=React.useMemo(()=>trade && baseLayer ? {...baseLayer,trade:true}:baseLayer,[baseLayer,trade]);
  const solo=Boolean(layer?.independent && mix==='Notes');
  const selection=solo ? soloLoop : band.staffLoop;
  const [speed,setSpeed]=useState(1);
  const rate=solo ? 1 : band.rate*(band.guideTimes?1:speed);
  const [error,setError]=useState('');
  const bindAudio=React.useCallback(el=>{
    if(el)audioRef.current=mountClock(el,setError);
    else {audioRef.current?.dispose();audioRef.current=null;}
  },[audioRef]);
  const pending=useRef(null);
  const previous=useRef(null);
  const queued=useRef(null);
  function cancelCue() {
    queued.current?.();
    queued.current=null;
  }

  const mixMap=band.recordedScore ?? band.mixMap;
  const start=solo ? selection?.start ?? 0 : scoreToRecording(mixMap,selection?.start ?? band.start,!guide) ?? 0;
  const end=solo ? selection?.end ?? layer.times.at(-1) : scoreToRecording(mixMap,selection?.end ?? band.end,!guide);
  const range=selection?.label ?? (solo ? 'Written part' : band.range) ?? 'Backing';
  const looping=Boolean(selection) || loop;
  useLayoutEffect(()=>{if(selection)setLoop(false);},[selection]);
  const selectedFile=guide && band.guide ? band.guide : band.file;
  const src=localMedia(selectedFile);
  useLayoutEffect(()=>cancelCue,[src,band.group,band.recordedScore?.score,start,end,looping,solo]);
  useLayoutEffect(()=>{
    const a=audioRef.current;
    const old=previous.current;
    if(old?.selectedFile!==selectedFile){
      // A new key or tempo retains the musical position. A different arrangement starts at its cue.
      const sameBacking=old?.file===band.file;
      const sameArrangement=sameBacking || old?.kind===band.kind && (['study','form-study','workshop','repertoire','chorus'].includes(band.kind) ||
        (band.kind==='scale' && old.file.replace(/-[-\d]+\.mp3$/,'')===band.file.replace(/-[-\d]+\.mp3$/,'')));
      let at=band.fromStart && !looping ? 0 : start;
      if(sameArrangement){
        const ratio=band.kind==='study'?old.tempo/band.tempo:band.kind==='workshop'?old.scale/band.scale:1;
        const source=recordingToScore(old.mixMap,pending.current?.at ?? a.currentTime,!old.guideActive);
        if (source!=null) at=scoreToRecording(mixMap,source*ratio,!guide) ?? start;
      }
      const switchingVamp=Boolean(old?.staffLoop?.vamp)!==Boolean(band.staffLoop?.vamp);
      if (!sameBacking && old && !switchingVamp && (old.group===band.group || band.kind!=='recording' || takes?.some(t=>t.id===old.group))) {
        at=matchingTime(old.barTimes,band.barTimes,pending.current?.at ?? a.currentTime) ?? at;
      }
      pending.current={at:switchingVamp?start:at,play:(switchingVamp && Boolean(band.staffLoop)) || (pending.current?.play ?? Boolean(old && !a.paused))};
      a.src=src; a.load();
      setError('');
    }
    if(!a.paused && !pending.current && needsCue(old,band,a.currentTime)) a.currentTime=start;
    a.playbackRate=rate;
    previous.current={...band,selectedFile,mixMap,guideActive:guide};
  },[src,rate,band.tempo,band.start,band.end,band.recordedScore?.score]);
  useEffect(()=>{
    const a=audioRef.current;
    if (band.cueWhilePaused && a.paused && !pending.current && a.readyState>=1) a.currentTime=start;
  },[band.cueWhilePaused,band.start]);
  useEffect(()=>{
    const a=audioRef.current;
    return ()=>{a.pause();};
  },[]);
  const original=band.recordedScore?.melodyFile===band.file;
  const canMix=Boolean(layer && !layer.independent && !original && (looping || rate===1));
  const rendered=guide ? 'Band':mix;
  const activeLayer=layer?.independent || canMix || original ? layer:undefined;
  useLayoutEffect(()=>{
    const a=audioRef.current;
    a.setGuide(activeLayer);
    return ()=>a.setGuide(undefined);
  },[activeLayer,instrument,src]);
  useLayoutEffect(()=>{
    onSolo(solo);
    const a=audioRef.current;
    if(!guide && !activeLayer && mix!=='Band') {
      // A new staff registers after engraving. Preserve Both while it loads.
      if(mix!=='Both' || !band.recordedScore || band.recordedScore.melodyFile) setMix('Band');
      return;
    }
    a.dataset.keys=mix;
    if(activeLayer)void a.mix(rendered).catch(()=>{
      if(audioRef.current===a){setError('Could not open the written part.');setMix('Band');}
    });
  },[activeLayer,src,instrument,mix,guide,rendered,solo,onSolo]);
  useLayoutEffect(()=>{
    audioRef.current.select(looping ? start:null,looping ? end:null);
  },[looping,start,end,src,solo]);
  useEffect(()=>{
    if(looping || !activeLayer || rendered==='Band')return;
    const a=audioRef.current;
    const finish=()=>{
      if(!a.paused && a.dataset.layer==='on' && a.currentTime>=activeLayer.times.at(-1)){
        if(rendered==='Notes' || band.guideTimes) {
          a.pause();a.currentTime=activeLayer.times[0];
        } else setMix('Band');
      }
    };
    a.addEventListener('timeupdate',finish);
    return ()=>a.removeEventListener('timeupdate',finish);
  },[looping,activeLayer,rendered,band.guideTimes]);
  const play=()=>audioRef.current.play().catch(e=>{if(e.name!=='AbortError')setError(e.message || 'Tap Play in the audio controls to start.');});
  useLayoutEffect(()=>{
    playAt.current=at=>{
      cancelCue();
      if (!solo && pending.current) pending.current={at,play:true};
      if (audioRef.current.readyState>=1) audioRef.current.currentTime=at;
      void play();
    };
    cueAt.current=at=>{
      const a=audioRef.current;
      cancelCue();
      if(!pending.current && !a.paused && !solo && !band.guide && Number.isFinite(at)){
        const map=band.recordedScore;
        const times=band.form?.times ?? band.barTimes ?? (map?.bars && [...map.bars.map(b=>b[1]),map.end].map(t=>scoreToRecording(map,t,true)));
        queued.current=queueCue(a,times,at);
        return Boolean(queued.current);
      }
      if(solo) a.currentTime=at;
      else pending.current=cueWhilePlaying(a,pending.current,at);
    };
    return ()=>{playAt.current=null;cueAt.current=null;};
  });
  useEffect(()=>setLoop(Boolean(band.loopRange)),[band.loopRange,band.start,band.end]);
  useEffect(()=>{
    if(!band.form || looping)return;
    const a=audioRef.current;
    const finish=()=>{
      if(a.currentTime>=band.form.times.at(-1) && !a.paused){
        a.pause();
        a.currentTime=band.start;
      }
    };
    a.addEventListener('timeupdate',finish);
    return ()=>a.removeEventListener('timeupdate',finish);
  },[band.form,looping,band.start]);
  function startHere(){playAt.current(start);}
  function resumeRange(){
    const a=audioRef.current;
    if (!solo && pending.current) playAt.current(pending.current.at);
    else if (a.ended || (looping && (a.currentTime < start || a.currentTime >= end))) startHere();
    else void play();
  }
  const settings=useRef(null);
  const tempo=band.tempo ? Number((band.tempo*speed).toFixed(1))+' BPM' : speed!==1 ? Math.round(speed*100)+'%' : '';
  const detail=[band.keyName,tempo].filter(Boolean).join(' · ');
  const writtenKey=band.keyName?.match(/alto [^·]+/i)?.[0].trim();
  const compactDetail=[writtenKey,tempo].filter(Boolean).join(' · ');
  function chooseMix(value){
    setError('');
    if(value!=='Band')void preloadPiano().catch(()=>{});
    setMix(value);
  }
  function toggleLoop(){
    if(selection)solo ? clearSoloLoop() : band.setStaffLoop(null);
    if (!looping && (audioRef.current.currentTime<start || audioRef.current.currentTime>=end)) audioRef.current.currentTime=start;
    setLoop(!looping);
  }
  return <aside className="chapter-track spine-band" aria-label="Backing for this spine">
    <div className="band-controls">
      <PracticePlay audioRef={audioRef} label={'Play '+(range || 'backing').toLowerCase()} onStart={resumeRange}/>
      <button className="band-restart" onClick={startHere} aria-label={'Restart '+range.toLowerCase()} title="Restart"><SkipBack size={20} fill="currentColor"/></button>
      {end && <button className="band-loop" aria-label={'Loop '+range.toLowerCase()} title={'Loop '+range} aria-pressed={looping} onClick={toggleLoop}>
        <Repeat2 size={21}/><span>{selection ? range : 'Loop'}</span>
      </button>}
      <PlaybackLine audioRef={audioRef} title={solo ? 'Written part' : !guide && band.backingTitle || (band.recordings ? band.label.split(' · ')[0] : band.label)} detail={detail} compactDetail={compactDetail} position={solo ? undefined : band.timeline && trade && locate(band,clock) ? (locate(band,clock).n<4?'Listen':'Your turn')+' · '+(locate(band,clock).n+1) : positionLabel(band,clock)}
        windowStart={looping || (band.guideTimes && mix!=='Band') ? start:band.form?.times[0] ?? 0} windowEnd={looping ? end : band.form?.times.at(-1) ?? (band.guideTimes && mix!=='Band' ? band.timeline?.at(-1) ?? end : undefined)}/>
      <audio ref={bindAudio} data-looping={looping} data-sounds-score={Boolean((guide && band.guide && (band.recordedScore || band.kind==='workshop' || band.kind==='chorus')) || band.recordedScore?.melodyFile===selectedFile)} data-score-mix={guide ? "sax" : "backing"} hidden loop={Boolean(band.repeatBacking) && !looping} data-lesson-audio preload="metadata" aria-label={band.label}
        onLoadedMetadata={()=>{const a=audioRef.current;const p=pending.current;if(!p)return;pending.current=null;if(solo)return;a.currentTime=Math.max(0,Math.min(p.at,a.duration));a.playbackRate=rate;if(p.play)void play();}}

        onTimeUpdate={e=>setClock(audioRef.current?.currentTime??0)} onPlay={e=>{interruptTransport();pauseLessonAudio(e.currentTarget);}} onError={()=>setError('Could not open this local recording.')} />
      {takes.length>1 && <div className="band-mixes" role="group" aria-label="Choose accompaniment">
        {takes.map((take,i)=><button key={take.id ?? 'default'} aria-pressed={takeIndex===i}
          onClick={()=>onTake(take.id)}>{take.label}</button>)}
      </div>}
      {band.recordings?.length>1 && <div className="band-mixes" role="group" aria-label="Relay recordings">{band.recordings.map(take=>
        <button key={take.file} aria-pressed={band.file===take.file} onClick={()=>setRecording(take.file)}>{take.label}</button>)}</div>}
      {(layer || band.guide) && <div className="band-mixes score-mix" role="group" aria-label="Score and backing">
        {['Band',...(layer ? ['Notes']:[]),'Both',...(band.guideTimes && band.timeline ? ['Trade']:[])].map(value=>{
          const disabled=value==='Both' && !canMix && !band.guide || value==='Notes' && !activeLayer;
          const hint=disabled ? (layer?.independent || original ? 'This recording has no separate, aligned backing.' : 'Use normal speed or loop a phrase.') :
            value==='Trade' ? 'Hear four bars, then answer for four.' : value==='Both' ? band.guideLabel : undefined;
          return <button type="button" key={value} aria-pressed={mix===value} aria-disabled={disabled}
            title={hint} onClick={()=>disabled ? setError(hint) : chooseMix(value)}>
            {value==='Band' && original ? 'Recording' : value}</button>;
        })}
      </div>}
      {band.returnToScore && <button type="button" className="band-locate" aria-label="Return to playing bar"
        title="Return to playing bar" disabled={!band.canReturnAt(clock,!guide)}
        onClick={band.returnToScore}><LocateFixed size={21}/></button>}
      <button type="button" className="band-options" aria-label="Playback settings" aria-haspopup="dialog"
        onClick={()=>settings.current.showModal()}><SlidersHorizontal size={21}/></button>
    </div>
    <dialog ref={settings} className="playback-options" aria-label="Playback settings" onClick={e=>{if(e.target===settings.current)settings.current.close();}}>
      <div>
        <header><strong>{band.label}</strong><button aria-label="Close settings" onClick={()=>settings.current.close()}><X size={21}/></button></header>
        <div className="practice-step" role="group" aria-label="Score sound">
          <strong>Score sound</strong>
          {['Vibes','Piano'].map(v=><button type="button" key={v} aria-pressed={instrument===v} onClick={()=>{
            chooseVoice(v);setInstrument(v);setMix('Band');
            void preloadPiano().catch(()=>setError('Could not load the instrument.'));
          }}>{v}</button>)}
        </div><p>{detail}</p><small><a href="./media/grand-credits.txt" target="_blank" rel="noreferrer">Instrument credits · Versilian and Alexander Holm</a></small>
        {band.returnToScore && <p>Tap the crosshair to return to the playing bar without moving the audio.</p>}
        <p>{band.chords}{band.mixNote && guide ? " · "+band.mixNote : ""}</p>
      {band.keys?.length>1 && <PracticeStep label="Key" values={band.keys.map(([n])=>n)} current={band.key}
        onChange={setKey} previous="Lower key one semitone" next="Raise key one semitone"/>}
      {band.tempos?.length>1 && <PracticeStep label="Tempo" values={[...band.tempos].sort((a,b)=>a-b)} current={band.tempo}
        onChange={setTempo} previous="Slower tempo" next="Faster tempo"/>}
        {!solo && !band.tempos?.length && !band.bars && <PracticeStep label={'Speed · '+Math.round(speed*100)+'%'}
          values={[.5,.6,.7,.75,.8,.85,.9,.95,1,1.05,1.1,1.15,1.2,1.25]} current={speed}
          onChange={setSpeed} previous="Slower playback" next="Faster playback"/>}
        {band.scoreCycle || band.recordedScore ? <p>Double-tap a note or rest to play from there. Drag across bars to loop. On touchscreens, hold the first bar until it lights up.</p> : null}
      </div>
    </dialog>
    {error && <p role="alert">{error}</p>}
  </aside>;
}
