import React, {lazy, Suspense, useContext} from 'react';
import { MessageCircle, Music2 } from 'lucide-react';
import {BandContext} from './SpineBand.jsx';
import {keyWarmup,chordPractice} from './key-warmup.mjs';
import { BluesForm } from './BluesForm.jsx';
import { IdeaPractice } from './IdeaPractice.jsx';
import { Practice, ScoreRow } from './Practice.jsx';
import { externalLink, rangeFor } from './model.mjs';
import {MediaDialog} from './MediaDialog.jsx';
import {listeningSources,youtubeSource} from './listening-sources.mjs';
import { LessonTrack, LessonVideo, SourcePreview } from './LessonMedia.jsx';

const ScoreViewer = lazy(() => import('./ScoreViewer.jsx'));
const ScoreExcerpt = lazy(() => import('./ScoreViewer.jsx').then(module => ({default:module.ScoreExcerpt})));

function Inline({content}) {
  if (typeof content === 'string') return content;
  return (content || []).map((item, index) => {
    if (item.type === 'link') {
      const href = externalLink(item.href);
      const text = <Inline content={item.content} />;
      if(item.href==='media/blues-hummin-phrase-1.musicxml' || href==='https://musescore.com/user/39593079/scores/15979759') {
        return <MediaDialog key={index} label="Try an alto response in E">
          <p>After you sing the horn phrase, play this written response over the G7 vamp. It starts on the “and” of one.</p>
          <Suspense fallback={<p>Opening notation…</p>}>
            <ScoreViewer active file="media/blues-hummin-phrase-1.musicxml" label="Alto response study over concert G7"/>
          </Suspense>
        </MediaDialog>;
      }
      const reference=({
        'https://jenslarsen.nl/a-simple-jazz-blues-approach/':'Read Larsen’s illustrated lesson',
        'https://jenslarsen.nl/jazz-blues-soloing/':'Larsen on thirds and sevenths'
      })[href];
      if(reference) return <MediaDialog key={index} label={reference}>
        <iframe title={reference} referrerPolicy="strict-origin-when-cross-origin"
          src={href}/>
      </MediaDialog>;
      return href ? <a key={index} href={href} target="_blank" rel="noreferrer">{text}</a> : <React.Fragment key={index}>{text}</React.Fragment>;
    }
    const styles = item.styles || {};
    return <span key={index} style={{
      fontWeight:styles.bold ? 700 : undefined,
      fontStyle:styles.italic ? 'italic' : undefined,
      textDecoration:[styles.underline && 'underline', styles.strike && 'line-through'].filter(Boolean).join(' ') || undefined,
      fontFamily:styles.code ? 'monospace' : undefined,
    }}>{item.text}</span>;
  });
}

function KeyWarmup({props,shift}) {
  const band=useContext(BandContext);
  let chart;
  try { chart=keyWarmup(props,shift); }
  catch (error) { return <p>{error.message}</p>; }
  const slots=chart.bars.flatMap((bar,i)=>bar.map((symbol,j)=>({symbol,bar:i+(props.firstBar||1),beat:1+4*j/bar.length,split:bar.length>1})));
  const interactive=band?.barTimes?.length===slots.length+1;
  const index=interactive ? band.staffLoop?.index : null;
  const symbol=index!=null ? slots[index].symbol : null;
  const focus=symbol ? chordPractice(symbol) : {...chart,scale:props.scale};
  return <div className="key-warmup">
    <p className="warmup-key"><strong>Alto {focus.written} {focus.scale}</strong> · concert {focus.concert}</p>
    <p className="warmup-notes">{focus.scaleNotes.join(' · ')}</p>
    <BandContext.Provider value={props.phraseScore ? band : null}><Suspense fallback={<p>Opening notation…</p>}>
      {props.phraseScore
        ? <ScoreExcerpt file={props.phraseScore} from={props.from} to={props.to} complete label="Written alto warm-up" />
        : <ScoreExcerpt inlineXml={focus.xml} from={1} to={1} label="Written alto scale" />}
    </Suspense></BandContext.Provider>
    <div className="warmup-form" aria-label="Written alto changes">{interactive ? slots.map(({symbol,bar,beat,split},i)=>
      <button key={i} aria-pressed={index===i} aria-label={'Loop bar '+bar+(split?' beat '+beat:'')+' · '+symbol.replace('bass',' bass')}
        onClick={()=>band.playChartRange(i, 'Bar '+bar+(split?' · beat '+beat:''))}><small>{bar}{split?' · '+beat:''}</small>{symbol.replace('bass',' bass')}</button>) :
      chart.bars.map((bar,i)=><span key={i}><small>{i+(props.firstBar||1)}</small>{bar.map(symbol=>symbol.replace('bass',' bass')).join(' / ')}</span>)}{interactive && <button className="chorus-return" aria-pressed={Boolean(band.staffLoop) && index==null} onClick={()=>band.playChartRange(null)}>{band.wholeLabel ?? 'Whole chorus'}</button>}</div>
    <dl className="warmup-shapes">{chart.chords.filter(c=>!symbol || c.symbol===symbol).map(({symbol,notes})=>
      <div key={symbol}><dt>{symbol.replace('bass',' bass')}</dt><dd>{notes.join(' ')}</dd></div>)}</dl>
    <p className="warmup-cue">{focus.cue || (shift ? 'Play the scale over its home chord. Next pass, follow the bass with roots, then add the third of each chord.' : props.cue) || (interactive && 'Tap a chord to loop it.')}</p>
  </div>;
}

function BlockContent({block, lesson, active, visible, onPin, preview, practiceKey, setPracticeKey, streamPractice}) {
  const {props, content} = block;
  const band=useContext(BandContext);
  switch (block.type) {
    case 'keyWarmup':
      return visible && <KeyWarmup props={props} shift={band?.keys ? practiceKey : 0} />;
    case 'heading':
      return <h2><Inline content={content} /></h2>;
    case 'bulletListItem':
      return <div className="stage-bullet"><Inline content={content} /></div>;
    case 'listening': {
      const recording=listeningSources[props.url];
      const video=!recording && !props.previewUrl && youtubeSource(props.url);
      if (video) return <LessonVideo props={{...props,url:video}} active={active}/>;
      return <div className="listening-block">
        <div className="record-mark" aria-hidden="true"><Music2 size={64} strokeWidth={1.1}/></div>
        <div><p className="listening-credit">{props.label}</p>
          {props.timestamps && <p className="listening-time">{props.timestamps}</p>}
          <p>{recording?.cue ?? props.cue}</p>
          {active && <SourcePreview props={{...props,...recording}}/>}
        </div>
      </div>;
    }
    case 'columns':
      return (
        <div className="stage-columns">
          <div><h2>{props.leftTitle}</h2><p>{props.leftText}</p></div>
          <div><h2>{props.rightTitle}</h2><p>{props.rightText}</p></div>
        </div>
      );
    case 'track':
      return <LessonTrack props={props} active={active} />;
    case 'video':
      return <LessonVideo props={props} active={active} />;
    case 'engravedExcerpt':
      return visible && <Suspense fallback={<p>Opening notation…</p>}>
        <ScoreExcerpt file={props.file} from={props.from} to={props.to} complete={props.complete} transpose={active ? band?.transpose : undefined} label={props.label} />
      </Suspense>;
    case 'scoreViewer':
      return <div className="interactive-score">
        {props.cue && <p>{props.cue}</p>}
        {visible && <Suspense fallback={<p>Opening notation…</p>}>
          <ScoreViewer file={props.file} label={props.label} active={visible} transpose={(active && band?.transpose) || (props.file===lesson.musicXml ? lesson.practiceKeys?.find(k=>k.semitones===practiceKey)?.major.transpose : undefined)} />
        </Suspense>}
      </div>;
    case 'score':
      return <ScoreRow measures={rangeFor(lesson, props)} onPin={onPin} unit={lesson.rangeUnit} file={lesson.musicXml} visible={visible} />;
    case 'chorusChart':
      return <BluesForm {...{lesson,props,active}} />;
    case 'study': {
      const study=lesson.studies[props.piece];
      const exercise=<IdeaPractice allowSynthHorn={lesson.allowSynthHorn !== false} key={props.piece+props.part} {...{study,props,active,visible,practiceKey,setPracticeKey,streamPractice}} />;
      // An original answer to a master recording has a separate rehearsal clock.
      return study.referenceRecording || (study.hosted && band?.kind==='charted-take') ? <BandContext.Provider value={null}>{exercise}</BandContext.Provider> : exercise;
    }
    case 'idea':
      return <IdeaPractice allowSynthHorn={lesson.allowSynthHorn !== false} {...{props, active, visible, practiceKey, setPracticeKey, streamPractice}} />;
    case 'practice':
      return <Practice {...{lesson, props, active, onPin, preview, visible, practiceKey, setPracticeKey, streamPractice}} />;
    default:
      return <p><Inline content={content} /></p>;
  }
}

export function Block({block, lesson, active, visible, selected, onPin, countPins, preview, practiceKey, setPracticeKey, streamPractice}) {
  const pin = onPin ? bar => onPin(block.id, bar) : undefined;
  const openCount = countPins(block.id);
  return (
    <div className={'stage-block' + (onPin ? ' reviewable' : '') + (selected?.blockId === block.id ? ' pinned-target' : '')} data-block-id={block.id}>
      <BlockContent {...{block, lesson, active, visible, preview, practiceKey, setPracticeKey, streamPractice}} onPin={pin} />
      {onPin && (
        <button className="pin-button" aria-label={'Pin comment to ' + blockName(block)} title="Pin a comment here" onClick={() => pin(null)}>
          <MessageCircle size={17} aria-hidden="true" /> <span>{openCount || '+'}</span>
        </button>
      )}
      {block.children?.map(child => (
        <Block key={child.id} block={child} {...{lesson, active, visible, selected, onPin, countPins, preview, practiceKey, setPracticeKey, streamPractice}} />
      ))}
    </div>
  );
}

export function blockName(block) {
  return ({
    keyWarmup:'Key and chords',
    chorusChart:'Chorus chart',
    study:'Scored étude',
    idea:'Accompanied pattern',
    practice:'Play-along',
    columns:'Two columns',
    listening:'Listening',
    score:'Score excerpt',
    engravedExcerpt:'Score excerpt',
    scoreViewer:'Score viewer',
    track:'Audio track',
    video:'Lesson video',
    heading:'Heading',
    bulletListItem:'Bullet',
    paragraph:'Text',
  })[block.type] || 'Block';
}
