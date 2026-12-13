import {ScoreDock} from './ScoreDock.jsx';
import {PracticeCue} from './PracticeCue.jsx';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {useBandClock} from './SpineBand.jsx';
import { AudioLines, Headphones, Play, Repeat2, Square } from 'lucide-react';
import { localMedia, planFor, rangeFor } from './model.mjs';
import { startTransport } from './transport.js';
const ScoreExcerpt = lazy(() => import('./ScoreViewer.jsx').then(module => ({default:module.ScoreExcerpt})));

export function formatTime(seconds, precision = 1) {
  const scale = 10 ** precision;
  const rounded = Math.round(seconds * scale) / scale;
  const minutes = Math.floor(rounded / 60);
  const remainder = (rounded % 60).toFixed(precision);
  return minutes + ':' + remainder.padStart(precision === 0 ? 2 : precision + 3, '0');
}

export function rangeLabel({from, to}, unit = 'call') {
  const label = unit[0].toUpperCase() + unit.slice(1);
  return from === to ? label + ' ' + from : label + 's ' + from + '–' + to;
}

function EngravedPractice({measures, position, onPin, unit, file, transpose, complete, labels}) {
  const from = measures[0].number;
  const to = measures.at(-1).number;
  return <div className="engraved-practice">
    <Suspense fallback={<p>Opening notation…</p>}>
      <ScoreExcerpt {...{file, from, to, transpose, position, measures, complete, labels}} label={rangeLabel({from, to},unit) + ' · alto score'} />
    </Suspense>
    <div className="engraving-cues" style={{'--measure-count':measures.length}}>
      {measures.map(measure => <div key={measure.number} data-cue-bar={measure.number}
        data-phase={position?.bar === measure.number ? position.phase : undefined}>
        <div className="measure-label"><span>Bar {measure.number}</span>
          {onPin && <button onClick={() => onPin(measure.number)} aria-label={'Pin comment to ' + unit + ' ' + measure.number}>+</button>}
        </div><p>{measure.cue}</p>
      </div>)}
    </div>
  </div>;
}

export function ScoreRow({measures, position, onPin, unit = 'call', file, transpose, complete, labels, visible = true}) {
  if (file) return visible ? <EngravedPractice {...{measures, position, onPin, unit, file, transpose, complete, labels}} /> : null;
  return (
    <div className={'score-row measures-' + measures.length} aria-label="Written E-flat alto notation">
      {measures.map(measure => {
        const current = position?.bar === measure.number;
        const phase = current ? position.phase : undefined;
        return (
          <article className="score-measure" key={measure.number} data-bar={measure.number} data-phase={phase}>
            <div className="measure-label">
              <span>{String(measure.number).padStart(2, '0')}</span>
              <span>{measure.title}</span>
              {onPin && <button onClick={() => onPin(measure.number)} aria-label={'Pin comment to ' + unit + ' ' + measure.number} title="Pin a comment here">+</button>}
            </div>
            <div className="notation-paper">
              <img src={localMedia(measure.image)} alt={'Staff notation for ' + unit + ' ' + measure.number + ', ' + measure.chord} />
            </div>
            <p>{measure.cue}</p>
          </article>
        );
      })}
    </div>
  );
}

const phaseLabel = {
  idle:'Ready',
  loading:'Loading audio',
  count:'Count-in',
  call:'Call',
  play:'Playing',
  answer:'Your answer',
  context:'In context',
  done:'Ready',
};

export function Practice({lesson, props, active, onPin, preview = false, visible = active, practiceKey = 0, setPracticeKey, streamPractice}) {
  const {from, to, countIn, cue} = props;
  const measures = rangeFor(lesson, props);
  const dock=React.useContext(ScoreDock);
  const clock=useBandClock(active,measures,props.complete);
  const [speed, setSpeed] = useState(1);
  const keys = lesson.practiceKeys;
  const version = keys?.find(key => key.semitones === practiceKey) ?? lesson;
  const quality = measures[0].group === 'minor' ? 'minor' : 'major';
  const unit = lesson.rangeUnit || 'call';
  const tempo = measures[0].bpm ?? lesson.bpm;
  const windowStart = measures[0].start;
  const windowEnd = measures.at(-1).end;
  const [position, setPosition] = useState(null);
  const [loop, setLoop] = useState(false);
  const [mode, setMode] = useState(null);
  const [error, setError] = useState(null);
  const stopRef = useRef(null);

  function stop() {
    stopRef.current?.();
    stopRef.current = null;
    setMode(null);
    setPosition(null);
  }

  useEffect(() => {
    if (!active) stop();
  }, [active]);

  useEffect(() => {
    setPosition(null);
    setMode(null);
    setError(null);
    return () => {
      stopRef.current?.();
      stopRef.current = null;
    };
  }, [from, to, countIn, version, speed]);

  function play(nextMode) {
    stop();
    setError(null);
    const tracks = streamPractice ? {demonstration:props.hornOnly} : speed < 1 ? version.slowTracks : version.tracks;
    const plan = planFor(lesson, props, nextMode, {speed, tracks});
    setMode(nextMode);
    setPosition({phase:'loading', bar:null, trackTime:plan.start});
    stopRef.current = startTransport(plan, loop && nextMode !== 'context', state => {
      setPosition({...state,soundsScore:nextMode!=='backing' && ['play','call'].includes(state.phase)});
      if (state.phase === 'done') setMode(null);
    }, problem => {
      stop();
      setError(problem.message || 'Playback could not start.');
    }, stop);
  }

  const phase = position?.phase || 'idle';
  const progress = position ? Math.max(0, Math.min(1, (position.trackTime - windowStart) / (windowEnd - windowStart))) : 0;
  return (
    <div className={'practice-block' + (lesson.musicXml ? ' has-engraving' : '')}>
      {cue && <PracticeCue cue={cue}/>}
      <ScoreRow key={from + ':' + to} measures={measures} position={clock.band ? clock.position : active ? position : null} onPin={onPin} unit={unit}
        file={lesson.musicXml} complete={props.complete} labels={props.phraseLabels} visible={visible} transpose={clock.band?.transpose ?? version[quality]?.transpose} />
      {!dock && !clock.band && !(streamPractice && lesson.allowSynthHorn === false) && <div className="transport">
        {!streamPractice && (lesson.slowTracks || keys) && <div className="practice-settings">
          {lesson.slowTracks && <label>Tempo <select value={speed} onChange={event => {
            stop();
            setSpeed(Number(event.target.value));
          }}>
            <option value={1}>{tempo} · Lesson tempo</option>
            <option value={.75}>{tempo * .75} · Slow practice</option>
          </select></label>}
          {keys && <label>Key <select value={practiceKey} onChange={event => {
            stop();
            setPracticeKey(Number(event.target.value));
          }}>
            {keys.map(key => <option key={key.semitones} value={key.semitones}>Written {key[quality].written} · Concert {key[quality].concert}</option>)}
          </select></label>}
        </div>}
        <div className="transport-status">
          <span className="transport-label"><AudioLines size={19} aria-hidden="true" /> {rangeLabel(props, unit)} <span aria-hidden="true">·</span> {tempo * speed} {measures[0].meter === '6/8' ? 'dotted quarters/min' : 'BPM'}
            <span aria-hidden="true">·</span> {countIn ? countIn + ' clicks in' : 'No count-in'}
          </span>
          <span>{formatTime(windowStart / speed)}–{formatTime(windowEnd / speed)} in the track</span>
        </div>
        <div className="progress-rail" role="progressbar" aria-label={'Progress through the selected ' + unit + 's'} aria-valuenow={Math.round(progress * 100)}>
          <div style={{width:(progress * 100) + '%'}} />
        </div>
        <div className="transport-actions">
          {!streamPractice && <button className="play-button" onClick={() => play('backing')} disabled={!active || preview}>
            <Play size={17} aria-hidden="true" /> Play backing
          </button>}
          <button onClick={() => play('demonstration')} disabled={!active || preview}>
            <Headphones size={17} aria-hidden="true" /> {lesson.musicXml && lesson.rangeUnit ? 'Hear score' : 'Hear it'}
          </button>
          <button onClick={() => play('context')} disabled={!active || preview}>In context</button>
          <button onClick={() => setLoop(!loop)} aria-pressed={loop} title="Repeat after the count-in" disabled={Boolean(mode) || preview}>
            <Repeat2 size={17} aria-hidden="true" /> Loop
          </button>
          <button onClick={stop} className="icon-control" aria-label="Stop playback" title="Stop playback" disabled={!mode}>
            <Square size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="transport-clock">
          <span data-playback-phase={phase} role="status">{phaseLabel[phase]}{position?.bar ? ' · ' + rangeLabel({from:position.bar,to:position.bar},unit) : ''}</span>
          <span data-track-time={(position?.trackTime ?? windowStart) / speed}>{formatTime((position?.trackTime ?? windowStart) / speed)} <span aria-hidden="true">/</span> {formatTime(lesson.trackDuration / speed)}</span>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </div>}
    </div>
  );
}
