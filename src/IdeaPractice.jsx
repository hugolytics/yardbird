import {ScoreDock} from './ScoreDock.jsx';
import {PracticeCue} from './PracticeCue.jsx';
import React, {lazy, Suspense, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {BandContext,useBandClock} from './SpineBand.jsx';
import {Headphones, Play, Repeat2, Square} from 'lucide-react';
import {practiceIdea, ideaScore, chartText, playedBeat, playedLength} from './practice-ideas.mjs';
import {studyBars,studyKey,studyFile} from './study.mjs';
import {transposeChord} from './spine-band.mjs';
import {renderIdeaAudio} from './idea-audio.js';
import {startTransport} from './transport.js';

const Score = lazy(()=>import('./ScoreViewer.jsx').then(module=>({default:module.ScoreExcerpt})));
const shifts = Array.from({length:12},(_,i)=>i-5);

export function IdeaPractice({props, study, active, visible, practiceKey, setPracticeKey, streamPractice, allowSynthHorn=true}) {
  const {harmony,pattern,cue} = props;
  const bpm=study?.bpm ?? props.bpm;
  const hosted=Boolean(streamPractice || study?.hosted || study?.referenceRecording || study?.fixedBacking);
  const shift=hosted ? 0 : practiceKey;
  const shared=useContext(BandContext);
  const [localTempo,setTempo] = useState(bpm);
  const [loop,setLoop] = useState(!hosted);
  const [position,setPosition] = useState(null);
  const [error,setError] = useState('');
  const transport = useRef(null);
  const bars = useMemo(()=>study ? studyBars(study,props.part,shift) : practiceIdea(harmony,pattern,shift),[study,props.part,harmony,pattern,shift]);
  const altoNotes = study?.groove==='shuffle' && [...new Set(bars.flatMap(({notes})=>notes.map(({letter,alter})=>
    letter+(alter>0?'♯':'♭').repeat(Math.abs(alter)))))].join(' · ');
  const form = study?.parts[props.part]?.showForm && Array.from({length:Math.ceil(study.chart.length/4)},(_,row)=>
    study.chart.slice(row*4,row*4+4).map(c=>transposeChord(c,shift+study.shift-9)).join('  |  '));
  const xml = useMemo(()=>ideaScore(study?.rhythmOnly ? bars.map(({notes})=>({notes})) : bars),[bars,study]);
  const tempo=(active && shared?.tempo) || localTempo;
  const beat = 60/tempo;
  const measures = useMemo(()=>bars.map(({notes},i)=>({
    number:i+1,start:i*4*beat,end:(i+1)*4*beat,
    notes:notes.map(n=>({start:(i*4+playedBeat(n))*beat,end:(i*4+playedBeat(n)+playedLength(n))*beat})),
  })),[bars,beat]);
  if (shared?.guideTimes) {
    const times=shared.guideTimes;
    for (const [i,m] of measures.entries()){
      const unit=(times[i+1]-times[i])/4;
      m.start=times[i]-times[0];m.end=times[i+1]-times[0];
      m.notes=bars[i].notes.map(n=>({start:m.start+n.beat*unit,end:m.start+(n.beat+n.length)*unit}));
    }
  }
  const dock=React.useContext(ScoreDock);
  const clock=useBandClock(active,measures);
  function stop() {
    transport.current?.();
    transport.current = null;
    setPosition(null);
  }
  useEffect(()=>{
    stop();
    return ()=>transport.current?.();
  },[active,bars,tempo,loop]);
  function play(guide) {
    setError('');
    setPosition({phase:'loading'});
    const duration = bars.length*4*beat;
    // Keep the two sides of the clave even when a single written bar repeats.
    const twoSides = !study && loop && bars.length === 1 && bars[0].chord.groove === 'latin';
    const cycle = twoSides ? [...bars,...bars] : bars;
    const timeline = twoSides ? [...measures,{...measures[0],start:duration,end:duration*2}] : measures;
    const plan = {start:0,end:cycle.length*4*beat,speed:1,beat,measures:timeline,countSeconds:4*beat,
      countIn:4,accentEvery:4,renderAudio:load=>renderIdeaAudio(cycle,tempo,guide,load,streamPractice ? {} : study && {file:hosted ? null : studyFile(study,shift,tempo),offset:(study.downbeat ?? 0)+study.parts[props.part].start*240/tempo})};
    transport.current = startTransport(plan,loop,position=>setPosition(position.phase==='done'?null:{...position,soundsScore:guide,trackTime:position.trackTime%duration}),
      problem=>{stop();setError(problem.message);},stop);
  }
  if (!visible) return null;
  return <div className="practice-block has-engraving">
    <PracticeCue cue={cue}/>
    {form && <p className="media-label">Concert form · {study.formCaption ?? form.join('　/　')}</p>}
    {hosted && study && study.rhythmOnly && !study.fixedBacking && !study.parts[props.part].byEar && <p className="media-label">Bars {study.parts[props.part].start+1}–{study.parts[props.part].start+bars.length} · Concert {study.chart.slice(study.parts[props.part].start,study.parts[props.part].start+bars.length).map(c=>transposeChord(c,study.shift-9)).join(' | ')}</p>}
    {altoNotes && <p className="media-label">Alto notes · {altoNotes}</p>}
    <Suspense fallback={<p>Opening notation…</p>}>
      <Score inlineXml={xml} from={1} to={bars.length} complete={bars.length>=7 && bars.length<=12} labels={study?.parts[props.part].labels ?? props.phraseLabels} label="Written E-flat alto part" position={clock.band ? clock.position : position} measures={measures}/>
    </Suspense>
    {!dock && !clock.band && (allowSynthHorn || !hosted) && <div className="transport">
      {!hosted && <div className="practice-settings">
        <label>Harmony <select value={practiceKey} onChange={event=>setPracticeKey(Number(event.target.value))}>
          {shifts.map(shift=>{
            if (study) return <option key={shift} value={shift}>{studyKey(study,shift)}</option>;
            const version = practiceIdea(harmony,pattern,shift);
            return <option key={shift} value={shift}>Alto {chartText(version,'written')} · Concert {chartText(version,'concert')}</option>;
          })}
        </select></label>
        <label>Tempo <select value={tempo} onChange={event=>setTempo(Number(event.target.value))}>
          {(study?.tempos ?? [...new Set([60,72,bpm,96,120])].sort((a,b)=>a-b)).map(n=><option value={n} key={n}>{n} BPM</option>)}
        </select></label>
      </div>}
      <div className="transport-actions">
        {!hosted && <button className="play-button" disabled={!active} onClick={()=>play(false)}><Play size={17}/> Play backing</button>}
        {allowSynthHorn && <button disabled={!active} onClick={()=>play(true)}><Headphones size={17}/> {hosted?'Hear horn part':'Hear score'}</button>}
        <button aria-pressed={loop} disabled={Boolean(position)} onClick={()=>setLoop(!loop)}><Repeat2 size={17}/> Loop</button>
        <button className="icon-control" aria-label="Stop playback" disabled={!position} onClick={stop}><Square size={16}/></button>
      </div>
      <div className="transport-clock"><span role="status">{position ? ({loading:'Preparing band',count:'Count in',play:'Bar '+position.bar}[position.phase]) : 'Four clicks in'}</span><span>{streamPractice ? 'Written horn guide' : study ? study.band : bars[0].chord.groove==='latin'?'Suno · recorded montuno':'Suno · Sunday organ shuffle'}</span></div>
      {error && <p role="alert">{error}</p>}
    </div>}
  </div>;
}
