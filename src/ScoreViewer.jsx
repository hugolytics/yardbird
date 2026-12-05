import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus } from 'lucide-react';
import { localMedia } from './model.mjs';
import {useContext, useMemo} from 'react';
import {BandContext} from './SpineBand.jsx';
import {recordedLoop, scoreMoment, scoreNoteBeats} from './recorded-score.mjs';
import { scorePages } from './score-layout.mjs';

let library;
function engravingLibrary() {
  if (!library) {
    library = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = localMedia('media/verovio-5.7.0.js');
      script.onerror = () => reject(new Error('The score viewer could not be loaded.'));
      script.onload = () => {
        const verovio = window.verovio;
        if (verovio?.module?.calledRun) resolve(verovio);
        else if (verovio?.module) verovio.module.onRuntimeInitialized = () => resolve(verovio);
        else reject(new Error('The score viewer could not start.'));
      };
      document.head.append(script);
    }).catch(error => {
      library = undefined;
      throw error;
    });
  }
  return library;
}

const glyphs = new Map([
  ['\uea64','♭'], ['\uea65','♮'], ['\uea66','♯'],
  ['\ue1d2','𝅜'], ['\ue1d3','𝅝'], ['\ue1d4','𝅗𝅥'], ['\ue1d5','♩'], ['\ue1d6','♪'],
]);

function draw(host, toolkit, page) {
  host.innerHTML = toolkit.renderToSVG(page);
  for (const span of host.querySelectorAll('tspan[font-family="Leipzig"]')) {
    const replacement = glyphs.get(span.textContent.trim());
    if (replacement) {
      span.textContent = replacement;
      span.removeAttribute('font-family');
      span.setAttribute('font-size','470px');
    }
  }
}

function reflowScore(xml, from, to, bars, rows, practice, labels) {
  const score = new DOMParser().parseFromString(xml, 'application/xml');
  const parts = [...score.querySelectorAll('score-partwise > part')].map(part => [...part.querySelectorAll(':scope > measure')]);
  if (!parts[0]?.length) throw new Error('The file has no measures to draw.');
  const displayLabels={...labels};
  // Verovio 5.7 can nest the remainder of an imported part in a single-bar
  // volta. Preserve its meaning on the staff while leaving repeat barlines intact.
  for (const [i,measure] of parts[0].entries()) {
    const start=measure.querySelector('ending[type="start"]');
    const stop=measure.querySelector('ending[type="stop"], ending[type="discontinue"]');
    if (start && stop && start.getAttribute('number')===stop.getAttribute('number')) {
      displayLabels[i+1]='Ending '+start.getAttribute('number');
      start.remove();stop.remove();
    }
  }
  score.querySelectorAll('multiple-rest').forEach(mark=>mark.remove());
  const last = to ?? parts[0].length;
  const pages = scorePages(parts[0].length, from, last, bars, rows);
  const pageStarts = new Set(pages.slice(1).map(page => page.first));
  const lineStarts = new Set(pages.flatMap(page => page.lineStarts));
  for (const measures of parts) {
    measures.forEach((measure, index) => {
      measure.querySelectorAll(':scope > print').forEach(mark => mark.remove());
      const bar = index + 1;
      const page = pageStarts.has(bar);
      if (page || lineStarts.has(bar)) {
        const print = score.createElementNS(measure.namespaceURI, 'print');
        print.setAttribute(page ? 'new-page' : 'new-system', 'yes');
        measure.prepend(print);
      }
    });
  }
  if (practice) {
    for (const mark of score.querySelectorAll('direction-type > words, direction-type > metronome')) {
      const type = mark.parentElement;
      const direction = type.parentElement;
      mark.remove();
      if (!type.childElementCount) type.remove();
      if (!direction.querySelector('direction-type')) direction.remove();
    }
  }
  for (const [bar, label] of Object.entries(displayLabels)) {
    const measure = parts[0][Number(bar) - 1];
    if (!measure) continue;
    const direction = score.createElementNS(measure.namespaceURI, 'direction');
    direction.setAttribute('placement', 'above');
    const type = score.createElementNS(measure.namespaceURI, 'direction-type');
    const words = score.createElementNS(measure.namespaceURI, 'words');
    words.textContent = label;
    type.append(words);
    direction.append(type);
    measure.insertBefore(direction, measure.querySelector('note'));
  }
  return {
    xml:new XMLSerializer().serializeToString(score),
    pages,
    visible:pages.filter(page => page.first >= from && page.last <= last),
  };
}

function Score({file, inlineXml, from = 1, to, label, transpose = '', position, measures = [], labels, complete = false}) {
  const host = useRef(null);
  const notesByBar = useRef(new Map());
  const [source, setSource] = useState(null);
  const [engraving, setEngraving] = useState(null);
  const [error, setError] = useState('');
  const maxBars = to == null ? 5 : Math.min(5, to - from + 1);
  const [density, setDensity] = useState(3);
  const bars = Math.min(density, maxBars);
  const length = to == null ? null : to - from + 1;
  const rows = complete && bars >= 3 ? Math.ceil(length / bars)
    : length === 6 && bars === 2 ? 3 : to == null && bars >= 3 ? 3 : 2;
  const [anchor, setAnchor] = useState(from);
  const practice = measures.length > 0;

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    const music = inlineXml ? Promise.resolve(inlineXml) : fetch(localMedia(file), {signal:controller.signal}).then(response => {
      if (!response.ok) throw new Error('The score file could not be loaded.');
      return response.text();
    });
    Promise.all([engravingLibrary(), music]).then(([verovio, xml]) => {
      if (!controller.signal.aborted) setSource({file, inlineXml, verovio, xml});
    }).catch(problem => { if (!controller.signal.aborted) setError(problem.message); });
    return () => controller.abort();
  }, [file, inlineXml]);

  useLayoutEffect(() => {
    if (!source || source.file !== file || source.inlineXml !== inlineXml) return;
    let toolkit;
    try {
      const layout = reflowScore(source.xml, from, to, bars, rows, practice, labels);
      toolkit = new source.verovio.toolkit();
      toolkit.setOptions({inputFrom:'musicxml', breaks:'encoded', pageWidth:560 + bars * 320,
        pageHeight:2200, scale:55, adjustPageHeight:true, svgViewBox:true, header:'none', footer:'none',
        pageMarginTop:20, pageMarginBottom:20, pageMarginLeft:25, pageMarginRight:25, transpose});
      if (!toolkit.loadData(layout.xml) || toolkit.getPageCount() !== layout.pages.length) {
        throw new Error('The score could not be laid out.');
      }
      setEngraving({toolkit, pages:layout.visible});
      setError('');
    } catch (problem) {
      setError(problem.message);
      setEngraving(null);
    }
    return () => toolkit?.destroy();
  }, [source, file, inlineXml, from, to, bars, rows, practice, labels, transpose]);

  const band = useContext(BandContext);
  const map = file && band?.recordedScore?.score === file ? band.recordedScore : null;
  const beats = useMemo(() => map && source ? scoreNoteBeats(source.xml,!map.straight) : null,[map,source]);
  const [following, setFollowing] = useState(null);
  const lastFollow = useRef(from);
  const [pick,setPick]=useState(null);
  const pickingRef=useRef(false);
  pickingRef.current=Boolean(pick);
  useEffect(() => {
    if (!map || !beats) {
      setFollowing(null);
      return;
    }
    let frame;
    function tick() {
      const audio = band.ref.current;
      const moment = audio && !audio.paused && scoreMoment(map,audio.currentTime,audio.dataset.scoreMix === 'backing');
      if (moment && moment.bar >= from && (to == null || moment.bar <= to)) {
        const {bar,beat} = moment;
        let note=-1;
        if (moment.sounds && audio.dataset.soundsScore==='true' && !audio.muted && audio.volume>0 && !map.barFollowOnly) {
          note=map.noteEvents ? (map.noteEvents[bar]?.find(([on,off])=>audio.currentTime>=on && audio.currentTime<off)?.[2] ?? -1)
            : beats[bar-1]?.findIndex(n=>n.start<=beat && beat<n.end) ?? -1;
        }
        if (!pickingRef.current && lastFollow.current !== bar) setAnchor(bar);
        lastFollow.current = bar;
        setFollowing(old => old?.bar === bar && old.note === note ? old : {bar,note});
      } else {
        setFollowing(null);
      }
      frame = requestAnimationFrame(tick);
    }
    const audio = band.ref.current;
    const retainPage = () => setAnchor(lastFollow.current);
    const seekPage = () => {
      const current=scoreMoment(map,audio.currentTime,audio.dataset.scoreMix==='backing');
      if (current && current.bar>=from && (to==null || current.bar<=to)) {
        lastFollow.current=current.bar;setAnchor(current.bar);
      }
    };
    audio?.addEventListener('seeked',seekPage);
    audio?.addEventListener('pause',retainPage);
    audio?.addEventListener('ended',retainPage);
    tick();
    return () => {
      cancelAnimationFrame(frame);
      audio?.removeEventListener('seeked',seekPage);
      audio?.removeEventListener('pause',retainPage);
      audio?.removeEventListener('ended',retainPage);
    };
  },[map,beats,band?.ref,from,to]);
  const [loopError,setLoopError]=useState('');
  const canLoop=Boolean(band && (map || measures.length));
  useEffect(() => {
    if (!canLoop) {setPick(null);setLoopError('');}
  }, [canLoop]);
  const followingBar=following?.bar ?? position?.bar;
  const focusBar=pick ? anchor : followingBar ?? anchor;
  function chooseBar(bar) {
    if (!pick || !Number.isInteger(bar)) return;
    if (pick.first==null) {setPick({first:bar});return;}
    const first=Math.min(bar,pick.first),last=Math.max(bar,pick.first);
    const audio=band.ref.current;
    const offset=map && audio.dataset.scoreMix==='backing' ? map.bandOffset : 0;
    let interval;
    if (map) interval=recordedLoop(map,first,last,audio.currentTime-offset);
    else {
      const a=measures.find(m=>m.number===first),b=measures.find(m=>m.number===last);
      if (a && b) {
        if (band.kind==='chorus') interval={start:a.start,end:b.end};
        else if (band.kind==='workshop') interval={start:a.start/band.scale,end:b.end/band.scale};
        else interval={start:band.start+a.start*band.rate,end:band.start+b.end*band.rate};
      }
    }
    if (!interval) {setLoopError('Choose bars in the same pass of the score.');setPick({});return;}
    band.setStaffLoop({...interval,first,last,label:first===last?'Bar '+first:'Bars '+first+'–'+last});
    audio.currentTime=interval.start+offset;
    void audio.play().catch(()=>setLoopError('Tap Play to start the selected bars.'));
    setAnchor(first);setPick(null);
  }
  const pages = engraving?.pages ?? [];
  const index = Math.max(0, pages.findIndex(page => page.first <= focusBar && page.last >= focusBar));
  const page = pages[index];

  useLayoutEffect(() => {
    if (!page || !host.current) return;
    draw(host.current, engraving.toolkit, page.number);
    notesByBar.current = new Map([...host.current.querySelectorAll('g.measure')].map((node, order) => {
      const bar = page.first + order;
      node.dataset.scoreBar = bar;
      return [bar, [...node.querySelectorAll('g.note')]];
    }));
  }, [engraving, page]);

  useEffect(() => {
    for (const [bar, notes] of notesByBar.current) {
      const measure = measures.find(item => item.number === bar);
      const group = host.current?.querySelector('[data-score-bar="'+bar+'"]');
      group?.classList.toggle('is-playing', (following?.bar ?? position?.bar) === bar);
      const played = following?.bar === bar ? following.note : position?.soundsScore && position.bar === bar ? measure?.notes?.findIndex(note =>
        position.trackTime >= note.start && position.trackTime < note.end) : -1;
      notes.forEach((note, order) => note.classList.toggle('sounding-note', order === played));
    }
  }, [engraving, page, position, following, measures]);

  useLayoutEffect(()=>{
    for (const node of host.current?.querySelectorAll('g.measure') ?? []) {
      const bar=Number(node.dataset.scoreBar);
      const selected=pick?.first===bar || (!pick && band?.staffLoop && bar>=band.staffLoop.first && bar<=band.staffLoop.last);
      node.classList.toggle('loop-measure',Boolean(selected));
      node.setAttribute('tabindex',pick?'0':'-1');
      if (pick) {node.setAttribute('role','button');node.setAttribute('aria-label','Select bar '+bar);}
      else {node.removeAttribute('role');node.removeAttribute('aria-label');}
      if (!node.querySelector('.measure-hit')) {
        const {x,y,width,height}=node.getBBox();
        const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
        for (const [key,value] of Object.entries({x,y,width,height})) rect.setAttribute(key,value);
        rect.setAttribute('class','measure-hit');node.prepend(rect);
      }
    }
  },[engraving,page,pick,band?.staffLoop]);
  const paging = pages.length > 1 || to == null;
  return <div className={to == null ? 'score-viewer' : 'engraved-excerpt'}>
    {(paging || maxBars > 1) && <div className="score-toolbar" aria-label="Notation controls">
      {paging && <>
        <button className="icon-control" aria-label="Previous score page" disabled={index === 0 || Boolean(!pick && followingBar)}
          onClick={() => setAnchor(pages[index - 1].first)}><ArrowLeft size={18}/></button>
        <span className="score-page" aria-live="polite">{page ? `${index + 1} / ${pages.length}` : '—'}</span>
        <button className="icon-control" aria-label="Next score page" disabled={index + 1 >= pages.length || Boolean(!pick && followingBar)}
          onClick={() => setAnchor(pages[index + 1].first)}><ArrowRight size={18}/></button>
      </>}
      {canLoop && <button className="staff-loop-toggle" aria-pressed={Boolean(pick || band.staffLoop)}
        onClick={()=>{
          setLoopError('');
          if (pick) setPick(null);
          else if (band.staffLoop) band.setStaffLoop(null);
          else {setAnchor(focusBar);setPick({});}
        }}>{pick?'Cancel':band.staffLoop?'Clear loop':'Select loop'}</button>}
      {maxBars > 1 && <div className="notation-density">
        <button className="icon-control" aria-label="Zoom out notation · more bars per line" disabled={bars >= maxBars}
          onClick={() => {setAnchor(page?.first ?? from); setDensity(bars + 1);}}><Minus size={18}/></button>
        <span aria-live="polite">{bars} {bars === 1 ? 'bar' : 'bars'} per line</span>
        <button className="icon-control" aria-label="Zoom in notation · fewer bars per line" disabled={bars <= 1}
          onClick={() => {setAnchor(page?.first ?? from); setDensity(bars - 1);}}><Plus size={18}/></button>
      </div>}
    </div>}
    {pick && <small role="status">{pick.first==null?'Tap the first bar.':'Tap the last bar, or the same bar to loop it.'}</small>}
    {loopError && <small role="status">{loopError}</small>}
    {error && <p role="alert">{error}</p>}
    {!page && !error && <p>Opening notation…</p>}
    <div ref={host} className={'score-viewport' + (to == null ? '' : ' engraving')}
      data-picking={pick ? true : undefined}
      onClick={e=>{const el=e.target.closest('g.measure');if(el)chooseBar(Number(el.dataset.scoreBar));}}
      onKeyDown={e=>{if(pick && ['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();chooseBar(Number(e.target.closest('g.measure')?.dataset.scoreBar));}}}
      aria-label={label} data-rows={page && page.lineStarts.length + 1}/>
  </div>;
}

export function ScoreExcerpt(props) {
  return <Score {...props} />;
}

export default function ScoreViewer({active, ...props}) {
  return active ? <Score {...props} /> : null;
}
