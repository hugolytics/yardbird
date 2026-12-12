import React,{Suspense,useState} from 'react';
import {Repeat2} from 'lucide-react';
import {PracticeCue} from './PracticeCue.jsx';
import {BandContext} from './SpineBand.jsx';
import {changeMap,changeWindow,validVamp} from './chord-practice.mjs';
import {chordPractice,guideStudy} from './key-warmup.mjs';
import './chord-practice.css';

const name=symbol=>symbol.replace('bass',' bass');

export function ChangePractice({chart,props,band,slots,shift,ScoreExcerpt}) {
  const [started,setStarted]=useState(false);
  const study=shift ? undefined : props.changeStudy;
  const loop=band.staffLoop;
  const vamp=Boolean(loop?.vamp);
  const index=loop?.index;
  const last=loop?.endIndex ?? index;
  const selected=index!=null ? slots.slice(index,last+1) : [];
  const count=selected.length ? selected.at(-1).bar-selected[0].bar+1 : null;
  const single=selected.length===1 && !loop?.first;
  const focus=single ? chordPractice(selected[0].symbol) : {...chart,scale:props.scale};
  const generic=started && !single && !study?.file && chart.bars.every(bar=>bar.length<=2) && guideStudy(chart.bars);
  const map=started && !single && (generic || study?.file) && changeMap(study,band,chart.bars);
  const choices=[2,3,4].filter(n=>n<chart.bars.length);
  const openingPair=study && validVamp(study.vamp) && chart.bars.slice(0,2).every(bar=>bar.length===1);
  const firstBar=slots[0].bar;
  const from=selected.length ? selected[0].bar-firstBar+1 : 1;
  const to=selected.length ? from+count-1 : chart.bars.length;
  const tones=chart.chords.filter(c=>!selected.length || selected.some(s=>s.symbol===c.symbol));
  const targets=generic && selected.length ? generic.targets.slice(index,last+1) : null;
  function playRange(n,useVamp=false) {
    setStarted(true);
    if(!n) return band.playChartRange(null);
    const span=changeWindow(slots,useVamp ? 0 : index ?? 0,n);
    band.playChartRange(span.index,span.label,span.endIndex,useVamp);
  }
  function selectStaff(range) {
    if(!range) return band.setStaffLoop(null);
    // Keep an editor selection in the current measured vamp pass. The
    // normal cut instead follows slot indexes when the recording changes.
    if(vamp) return band.setStaffLoop({...range,index:0,endIndex:1,vamp:true});
    band.setStaffLoop({...range,
      index:slots.findIndex(s=>s.bar===firstBar+range.first-1),
      endIndex:slots.findLastIndex(s=>s.bar===firstBar+range.last-1)});
  }
  const instruction=generic
    ? 'Play each target on the change. Next pass, anticipate it by an eighth and leave the rests open.'
    : map
    ? (from===1 && study.cues?.[count ? count-2 : 3]) || 'Keep the written rhythm. On the next pass, change the last note to another chord tone.'
    : single ? focus.cue
    : shift ? 'Play the roots first. Add the third each time you hear the chord change.' : props.cue;
  return <div className="key-warmup change-practice">
    <div className="change-summary">
      <strong>Alto {focus.written} {focus.scale}</strong>
      {targets ? <span className="change-targets">{targets.join(' → ')}</span> :
        <span>{focus.scaleNotes.join(' · ')}</span>}
    </div>
    <div className="warmup-form" role="group" aria-label="Written alto changes">
      {slots.map(({symbol,bar,beat,split},i)=>
        <button key={i} aria-pressed={index!=null && i>=index && i<=last}
          aria-label={'Loop bar '+bar+(split?' beat '+beat:'')+' · '+name(symbol)}
          onClick={()=>band.playChartRange(i, 'Bar '+bar+(split?' · beat '+beat:''))}>
          <small>{bar}{split?' · '+beat:''}</small>{name(symbol)}
        </button>)}
    </div>
    <div className="change-controls" role="group" aria-label="Loop length">
      <Repeat2 size={21} aria-hidden="true"/>
      {choices.map(n=><button key={n} aria-pressed={count===n && !vamp} onClick={()=>playRange(n)}>{n} bars</button>)}
      <button className="chorus-return" aria-pressed={Boolean(loop) && index==null} onClick={()=>playRange(null)}>
        {band.wholeLabel ?? 'Whole chorus'}
      </button>
      {openingPair && <button className="vamp-option" aria-pressed={vamp} onClick={()=>playRange(2,!vamp)}>
        {vamp?'Back to band cut':'Two-chord vamp'}
      </button>}
    </div>
    <dl className="warmup-shapes">{tones.map(({symbol,notes})=>
      <div key={symbol}><dt>{name(symbol)}</dt><dd>{notes.join(' ')}</dd></div>)}</dl>
    <PracticeCue cue={instruction}/>
    <div className="change-staff score-room">
      <BandContext.Provider value={map ? {...band,recordedScore:map,setStaffLoop:selectStaff} : null}>
        <Suspense fallback={<p>Opening notation…</p>}>
          {map ? <ScoreExcerpt file={study?.file} inlineXml={generic ? generic.xml : undefined} from={from} to={to} complete label="Written alto change study"/>
            : <ScoreExcerpt inlineXml={focus.xml} from={1} to={1} label="Written alto scale"/>}
        </Suspense>
      </BandContext.Provider>
    </div>
  </div>;
}
