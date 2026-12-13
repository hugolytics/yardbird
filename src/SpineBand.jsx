import {mountClock} from './loop-clock.mjs';
import {playPianoNote,preloadPiano,chooseVoice,voice} from './piano.mjs';
import {locate} from './follow.mjs';
import {KeyboardPreview} from './KeyboardPreview.jsx';
import {recordingToScore,scoreToRecording} from './recorded-score.mjs';
import {PlaybackLine} from './PlaybackLine.jsx';
import {matchingTime,positionLabel} from './band-position.mjs';
import {LocateFixed,SkipBack,Repeat2,SlidersHorizontal,X} from 'lucide-react';
import React,{createContext,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {PracticePlay} from './PracticePlay.jsx';
import {sourceCycleTime} from './spine-band.mjs';
import {playedBeat,playedLength} from './practice-ideas.mjs';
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
export function SpinePlayer({band,audioRef,setKey,setTempo,setRecording,playAt,cueAt,takes,takeIndex,onTake}) {
  const [loop,setLoop]=useState(Boolean(band.loopRange));
  const [clock,setClock]=useState(0);
  const [instrument,setInstrument]=useState(voice);
  const [mix,setMix]=useState('Band');
  const [keysMode,setKeysMode]=useState('Band');
  useEffect(()=>{if(!band.guideTimes)setKeysMode('Band');},[Boolean(band.guideTimes)]);
  const [speed,setSpeed]=useState(1);
  const rate=band.rate*(band.guideTimes?1:speed);
  const [error,setError]=useState('');
  const [guide,setGuide]=useState(Boolean(band.startWithGuide));
  const [writtenGuide,setWrittenGuide]=useState(false);
  const bindAudio=React.useCallback(el=>{
    if(el)audioRef.current=mountClock(el,setError);
    else {audioRef.current?.dispose();audioRef.current=null;}
  },[audioRef]);
  const context=useRef(null);
  const pending=useRef(null);
  const previous=useRef(null);

  const mixMap=band.recordedScore ?? band.mixMap;
  const start=scoreToRecording(mixMap,band.staffLoop?.start ?? band.start,!guide) ?? 0;
  const end=scoreToRecording(mixMap,band.staffLoop?.end ?? band.end,!guide);
  const range=band.staffLoop?.label ?? band.range ?? 'Backing';
  const looping=Boolean(band.staffLoop) || loop;
  useLayoutEffect(()=>{if(band.staffLoop)setLoop(false);},[band.staffLoop]);

  const selectedFile=guide && band.guide ? band.guide : band.file;
  const src=localMedia(selectedFile);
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
      if (!sameBacking && old && !switchingVamp) {
        at=matchingTime(old.barTimes,band.barTimes,pending.current?.at ?? a.currentTime) ?? at;
      }
      pending.current={at:switchingVamp?start:at,play:(switchingVamp && Boolean(band.staffLoop)) || (pending.current?.play ?? Boolean(old && !a.paused))};
      a.src=src; a.load();
      setError('');
    }
    a.playbackRate=rate;
    previous.current={...band,selectedFile,mixMap,guideActive:guide};
  },[src,rate,band.tempo]);
  useEffect(()=>{
    const a=audioRef.current;
    if (band.cueWhilePaused && a.paused && !pending.current && a.readyState>=1) a.currentTime=start;
  },[band.cueWhilePaused,band.start]);
  useEffect(()=>{
    const a=audioRef.current;
    return ()=>{a.pause();};
  },[]);
  useLayoutEffect(()=>{
    audioRef.current.select(looping ? start:null,looping ? end:null);
  },[looping,start,end,src]);
  useEffect(()=>{
    if(looping || !band.guideTimes)return;
    const a=audioRef.current;
    function finish(){
      if(a.dataset.keys && a.dataset.keys!=='Band' && !a.paused && a.currentTime>=(band.timeline?.at(-1) ?? end)){
        a.pause();a.currentTime=start;
      }
    }
    a.addEventListener('timeupdate',finish);
    return ()=>a.removeEventListener('timeupdate',finish);
  },[looping,start,end,src,band.guideTimes,band.timeline]);
  const play=()=>audioRef.current.play().catch(e=>{if(e.name!=='AbortError')setError(e.message || 'Tap Play in the audio controls to start.');});
  // The recorded band supplies the clock. Add the written line only when requested.
  useEffect(()=>{
    const ctx=context.current;
    if(!writtenGuide || !band.bars || !ctx) return;
    const a=audioRef.current;
    const voices=new Set();
    const beat=60/band.tempo;
    const total=band.bars.length*4*beat;
    const events=band.bars.flatMap((bar,i)=>bar.notes.map(n=>({
      at:(i*4+playedBeat(n))*beat,duration:playedLength(n)*beat*(n.articulation==='staccato'?.52:1),midi:n.midi-9,
      peak:n.articulation==='accent'?.23:.17
    })));
    let last=null,frame;
    function silence(){for(const voice of voices)voice.stop();voices.clear();last=null;}
    function tick(){
      if(a.paused || a.seeking){if(last!==null)silence();}
      else {
        const sourceTime=sourceCycleTime(band,a.currentTime);
        const pos=(sourceTime-band.start)/band.rate;
        const cycle=band.kind==='scale' ? Math.floor(pos/total) : 0;
        const t=pos-cycle*total;
        if(last===null || t<last || t-last>.25)last=t-.025;
        if(pos>=0 && t<total)for(const e of events){
          if(e.at<=last || e.at>t)continue;
          const source=playPianoNote(ctx,e.midi,e.duration,e.peak*4);
          voices.add(source);source.addEventListener('ended',()=>voices.delete(source));
        }
        last=t;
      }
      frame=requestAnimationFrame(tick);
    }
    tick();return ()=>{cancelAnimationFrame(frame);silence();};
  },[writtenGuide,src,band.blockId,band.start,band.tempo]);
  useEffect(()=>()=>{void context.current?.close();},[]);
  async function hearScore(){
    const enable=band.bars ? !writtenGuide : !guide;
    if(band.bars){
      if(enable){
        context.current??=new AudioContext();
        try{await Promise.all([context.current.resume(),preloadPiano()]);}
        catch{setError('Could not load the piano.');return;}
        if(!audioRef.current)return;
      }
      setWrittenGuide(enable);
    } else setGuide(enable);
    if(enable && audioRef.current.paused) void play();
  }
  useLayoutEffect(()=>{
    playAt.current=at=>{
      if (pending.current) pending.current={at,play:true};
      if (audioRef.current.readyState>=1) audioRef.current.currentTime=at;
      void play();
    };
    cueAt.current=at=>{
      const a=audioRef.current;
      a.pause();
      if (pending.current) pending.current={at,play:false};
      if (a.readyState>=1) a.currentTime=at;
    };
    return ()=>{playAt.current=null;cueAt.current=null;};
  });
  useEffect(()=>setLoop(Boolean(band.loopRange)),[band.loopRange,band.start,band.end]);
  function startHere(){playAt.current(start);}
  function resumeRange(){
    const a=audioRef.current;
    if (pending.current) playAt.current(pending.current.at);
    else if (a.ended || (looping && (a.currentTime < start || a.currentTime >= end))) startHere();
    else void play();
  }
  const settings=useRef(null);
  const hasMix=(band.recordedScore || band.guideLabel) && band.guide;
  const selectable=(band.bars && band.allowSynthHorn!==false) || (!hasMix && band.guide);
  const tempo=band.tempo ? Number((band.tempo*speed).toFixed(1))+' BPM' : speed!==1 ? Math.round(speed*100)+'%' : '';
  const detail=[band.keyName,tempo].filter(Boolean).join(' · ');
  const writtenKey=band.keyName?.match(/alto [^·]+/i)?.[0].trim();
  const compactDetail=[writtenKey,tempo].filter(Boolean).join(' · ');
  const canMix=band.layer && (looping || rate===1);
  useLayoutEffect(()=>{
    const a=audioRef.current;
    if(band.guideTimes)return;
    a.setGuide(canMix ? band.layer : undefined);
    setMix('Band');
    return ()=>a.setGuide(undefined);
  },[band.layer,instrument,Boolean(canMix),src,band.guideTimes]);
  function toggleLoop(){
    if (band.staffLoop) band.setStaffLoop(null);
    if (!looping && (audioRef.current.currentTime<start || audioRef.current.currentTime>=end)) audioRef.current.currentTime=start;
    setLoop(!looping);
  }
  return <aside className="chapter-track spine-band" aria-label="Backing for this spine">
    <div className="band-controls">
      <PracticePlay audioRef={audioRef} label={'Play '+(range || 'backing').toLowerCase()} onStart={resumeRange}/>
      <button className="band-restart" onClick={startHere} aria-label={'Restart '+range.toLowerCase()} title="Restart"><SkipBack size={20} fill="currentColor"/></button>
      {end && <button className="band-loop" aria-label={'Loop '+range.toLowerCase()} title={'Loop '+range} aria-pressed={looping} onClick={toggleLoop}>
        <Repeat2 size={21}/><span>{band.staffLoop ? range : 'Loop'}</span>
      </button>}
      <PlaybackLine audioRef={audioRef} title={!guide && band.backingTitle || (band.recordings ? band.label.split(' · ')[0] : band.label)} detail={detail} compactDetail={compactDetail} position={band.timeline && keysMode==='Trade' && locate(band,clock) ? (locate(band,clock).n<4?'Listen':'Your turn')+' · '+(locate(band,clock).n+1) : positionLabel(band,clock)}
        windowStart={looping || (band.guideTimes && keysMode!=='Band') ? start:0} windowEnd={looping ? end : (band.guideTimes && keysMode!=='Band') ? band.timeline?.at(-1) ?? end : undefined}/>
      <audio ref={bindAudio} data-looping={looping} data-sounds-score={Boolean((band.bars && writtenGuide && context.current?.state==='running') || (guide && band.guide && (band.recordedScore || band.kind==='workshop' || band.kind==='chorus')) || band.recordedScore?.melodyFile===selectedFile)} data-score-mix={guide ? "sax" : "backing"} hidden loop={Boolean(band.repeatBacking) && !looping} data-lesson-audio preload="metadata" aria-label={band.label}
        onLoadedMetadata={()=>{const a=audioRef.current;const p=pending.current;if(!p)return;pending.current=null;a.currentTime=Math.max(0,Math.min(p.at,a.duration));a.playbackRate=rate;if(p.play)void play();}}

        onTimeUpdate={e=>setClock(audioRef.current?.currentTime??0)} onPlay={e=>{interruptTransport();pauseLessonAudio(e.currentTarget);}} onError={()=>setError('Could not open this local recording.')} />
      {takes.length>1 && <div className="band-mixes" role="group" aria-label="Choose accompaniment">
        {takes.map((take,i)=><button key={take.id ?? 'default'} aria-pressed={takeIndex===i}
          onClick={()=>onTake(take.id)}>{take.label}</button>)}
      </div>}
      {band.recordings?.length>1 && <div className="band-mixes" role="group" aria-label="Relay recordings">{band.recordings.map(take=>
        <button key={take.file} aria-pressed={band.file===take.file} onClick={()=>setRecording(take.file)}>{take.label}</button>)}</div>}
      {canMix && <div className="band-mixes score-mix" role="group" aria-label="Score and backing">
        {['Band','Notes','Both'].map(value=><button type="button" key={value} aria-pressed={mix===value}
          onClick={()=>{
            setMix(value);setError('');interruptTransport();
            void audioRef.current.mix(value).catch(()=>{setError('Could not open the written part.');setMix('Band');});
          }}>{value}</button>)}
      </div>}
      {band.guideTimes && band.bars && <KeyboardPreview key={instrument} onMode={setKeysMode} {...{band,audioRef,playAt}}/>}
      {hasMix ? <div className="band-mixes" role="group" aria-label="Étude recording">
        <button aria-pressed={guide} onClick={()=>setGuide(true)}>{band.guideLabel ?? "With sax"}</button>
        <button aria-pressed={!guide} onClick={()=>setGuide(false)}>{band.backingLabel ?? "Backing only"}</button>
      </div> : selectable && <button aria-pressed={band.bars ? writtenGuide : guide} onClick={hearScore}>Hear score</button>}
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
            chooseVoice(v);setInstrument(v);setWrittenGuide(false);setKeysMode('Band');
            void preloadPiano().catch(()=>setError('Could not load the instrument.'));
          }}>{v}</button>)}
        </div><p>{detail}</p><small><a href="./media/grand-credits.txt" target="_blank" rel="noreferrer">Instrument credits · Versilian and Alexander Holm</a></small>
        {band.returnToScore && <p>Tap the crosshair to return to the playing bar without moving the audio.</p>}
        <p>{band.chords}{band.mixNote && guide ? " · "+band.mixNote : ""}</p>
      {band.keys?.length>1 && <PracticeStep label="Key" values={band.keys.map(([n])=>n)} current={band.key}
        onChange={setKey} previous="Lower key one semitone" next="Raise key one semitone"/>}
      {band.tempos?.length>1 && <PracticeStep label="Tempo" values={[...band.tempos].sort((a,b)=>a-b)} current={band.tempo}
        onChange={setTempo} previous="Slower tempo" next="Faster tempo"/>}
        {!band.tempos?.length && !band.bars && <PracticeStep label={'Speed · '+Math.round(speed*100)+'%'}
          values={[.5,.6,.7,.75,.8,.85,.9,.95,1,1.05,1.1,1.15,1.2,1.25]} current={speed}
          onChange={setSpeed} previous="Slower playback" next="Faster playback"/>}
        {band.scoreCycle || band.recordedScore ? <p>Double-tap a note or rest to play from there. Drag across bars to loop. On touchscreens, hold the first bar until it lights up.</p> : null}
      </div>
    </dialog>
    {error && <p role="alert">{error}</p>}
  </aside>;
}
