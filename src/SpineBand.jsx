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
    if (!active || !band) return;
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
        setPosition(bar?{trackTime:t,bar:bar.number,phase:'play',soundsScore:a.dataset.soundsScore==='true' && !a.muted && a.volume>0}:null);
      } else setPosition(null);
      frame=requestAnimationFrame(tick);
    }
    tick();return ()=>cancelAnimationFrame(frame);
  },[active,band?.file,band?.start,band?.end,band?.rate,band?.scale,band?.cycleSeconds,band?.cycleOrigin,band?.formEnd,repeatChorus]);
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
export function SpinePlayer({band,audioRef,setKey,setTempo,setRecording,playAt}) {
  const [loop,setLoop]=useState(Boolean(band.loopRange));
  const [clock,setClock]=useState(0);
  const [error,setError]=useState('');
  const [guide,setGuide]=useState(Boolean(band.startWithGuide));
  const [writtenGuide,setWrittenGuide]=useState(false);
  const context=useRef(null);
  const pending=useRef(null);
  const previous=useRef(null);
  const cue=useRef(band);
  const mixOffset=band.recordedScore && !guide ? band.recordedScore.bandOffset : 0;
  const start=(band.staffLoop?.start ?? band.start)+mixOffset, end=(band.staffLoop?.end ?? band.end)+mixOffset;
  const range=band.staffLoop?.label ?? band.range;
  const looping=Boolean(band.staffLoop) || loop;
  cue.current=band;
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
      let at=start;
      if(sameArrangement){
        const ratio=band.kind==='study'?old.tempo/band.tempo:band.kind==='workshop'?old.scale/band.scale:1;
        at=(pending.current?.at ?? a.currentTime)*ratio + mixOffset - (old.mixOffset ?? 0);
      }
      if (old?.barTimes?.length>1 && band.barTimes?.length>1 && !sameBacking) {
        const previousAt=pending.current?.at ?? a.currentTime;
        const index=old.barTimes.findIndex((t,i)=>previousAt>=t && previousAt<old.barTimes[i+1]);
        if (index>=0) {
          const phase=(previousAt-old.barTimes[index])/(old.barTimes[index+1]-old.barTimes[index]);
          const nextIndex=index % (band.barTimes.length-1);
          at=band.barTimes[nextIndex]+phase*(band.barTimes[nextIndex+1]-band.barTimes[nextIndex]);
        }
      }
      pending.current={at,play:pending.current?.play ?? Boolean(old && !a.paused)};
      a.src=src; a.load();
      setError('');
    }
    a.playbackRate=band.rate;
    previous.current={...band,selectedFile,mixOffset};
  },[src,band.rate,band.tempo]);
  useEffect(()=>{
    const a=audioRef.current;
    if (band.cueWhilePaused && a.paused && !pending.current && a.readyState>=1) a.currentTime=start;
  },[band.cueWhilePaused,band.start]);
  useEffect(()=>{
    const a=audioRef.current;
    return ()=>{a.pause();};
  },[]);
  useEffect(()=>{
    if(!looping || !end) return;
    const a=audioRef.current;
    const wrap=()=>{if(!pending.current && !a.seeking && !a.paused && (a.currentTime>=end || a.currentTime<start-.04))a.currentTime=start;};
    let frame;
    function tick(){wrap();frame=requestAnimationFrame(tick);}
    tick();return ()=>cancelAnimationFrame(frame);
  },[looping,start,end,src]);
  const play=()=>audioRef.current.play().catch(e=>{if(e.name!=='AbortError')setError('Tap Play in the audio controls to start.');});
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
          const source=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
          source.type='triangle';source.frequency.value=440*2**((e.midi-69)/12);
          gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(e.peak,now+.012);
          gain.gain.exponentialRampToValueAtTime(.0001,now+Math.max(.03,e.duration*.96));
          source.connect(gain).connect(ctx.destination);source.start();source.stop(now+e.duration);
          voices.add(source);source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect();};
        }
        last=t;
      }
      frame=requestAnimationFrame(tick);
    }
    tick();return ()=>{cancelAnimationFrame(frame);silence();};
  },[writtenGuide,src,band.blockId,band.start,band.tempo]);
  useEffect(()=>()=>{void context.current?.close();},[]);
  function hearScore(){
    const enable=band.bars ? !writtenGuide : !guide;
    if(band.bars){
      if(enable){
        context.current??=new AudioContext();
        void context.current.resume().catch(()=>setError('Tap Hear score again to enable the guide.'));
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
    return ()=>{playAt.current=null;};
  });
  useEffect(()=>setLoop(Boolean(band.loopRange)),[band.loopRange,band.start,band.end]);
  function startHere(){playAt.current(start);}
  function resumeRange(){
    const a=audioRef.current;
    if (pending.current || a.ended || a.currentTime < start || (end && a.currentTime >= end)) startHere();
    else void play();
  }
  return <aside className="chapter-track spine-band" aria-label="Backing for this spine">
    <div className="band-details"><strong>{band.label}</strong><span>{band.keyName}{band.tempo?' · '+band.tempo+' BPM':''}</span>{band.playingAt && <span className="band-now">{band.playingAt(clock)}</span>}</div>
    <div className="band-chords">{band.chords}{band.mixNote && guide ? " · "+band.mixNote : ""}</div>
    <div className="band-controls">
      <PracticePlay audioRef={audioRef} label={'Play '+(range || 'backing').toLowerCase()} onStart={resumeRange}/>
      <audio ref={audioRef} data-sounds-score={Boolean((band.bars && writtenGuide && context.current?.state==='running') || (guide && band.guide && (band.recordedScore || band.kind==='workshop' || band.kind==='chorus')) || band.recordedScore?.melodyFile===selectedFile)} data-score-mix={guide ? "sax" : "backing"} controls loop={Boolean(band.repeatBacking) && !looping} data-lesson-audio preload="metadata" aria-label={band.label}
        onLoadedMetadata={()=>{const a=audioRef.current;const p=pending.current;if(!p)return;pending.current=null;a.currentTime=Math.max(0,Math.min(p.at,a.duration));a.playbackRate=cue.current.rate;if(p.play)void play();}}
        onEnded={e=>{if(looping && end){e.currentTarget.currentTime=start;void play();}}}
        onTimeUpdate={e=>setClock(e.currentTarget.currentTime)} onPlay={e=>{interruptTransport();pauseLessonAudio(e.currentTarget);}} onError={()=>setError('Could not open this local recording.')} />
      {band.recordings?.length>1 && <div className="band-mixes" role="group" aria-label="Relay recordings">{band.recordings.map(take=>
        <button key={take.file} aria-pressed={band.file===take.file} onClick={()=>setRecording(take.file)}>{take.label}</button>)}</div>}
      {!band.chartPage && <button onClick={startHere} aria-label={'Restart '+range.toLowerCase()}>Restart</button>}
      {band.end && !band.chartPage && <button aria-pressed={looping} onClick={()=>{
        if (band.staffLoop) band.setStaffLoop(null);
        if (!looping) audioRef.current.currentTime=start;
        setLoop(!looping);
      }}>Loop {range.toLowerCase()}</button>}
      {(band.recordedScore || band.guideLabel) && band.guide && <div className="band-mixes" role="group" aria-label="Étude recording">
        <button aria-pressed={guide} onClick={()=>setGuide(true)}>{band.guideLabel ?? "With sax"}</button>
        <button aria-pressed={!guide} onClick={()=>setGuide(false)}>{band.backingLabel ?? "Backing only"}</button>
      </div>}
      {((band.bars && band.allowSynthHorn !== false) || (!band.guideLabel && !band.recordedScore && band.guide)) && <button aria-pressed={band.bars ? writtenGuide : guide} onClick={hearScore}>Hear score</button>}
      {band.keys?.length>1 && <PracticeStep label="Key" values={band.keys.map(([n])=>n)} current={band.key}
        onChange={setKey} previous="Lower key one semitone" next="Raise key one semitone"/>}
      {band.tempos?.length>1 && <PracticeStep label="Tempo" values={[...band.tempos].sort((a,b)=>a-b)} current={band.tempo}
        onChange={setTempo} previous="Slower tempo" next="Faster tempo"/>}
    </div>{error && <p role="alert">{error}</p>}
  </aside>;
}
