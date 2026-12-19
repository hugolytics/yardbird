import {useDockScore} from './ScoreDock.jsx';
import {flushSync} from 'react-dom';
import {usePianoPart} from './hear-part.jsx';
import {locate} from './follow.mjs';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus, ScanLine, X } from 'lucide-react';
import { localMedia } from './model.mjs';
import {useContext, useMemo} from 'react';
import {BandContext} from './SpineBand.jsx';
import {playbackBeat, recordingToScore, scoreToRecording, recordedLoop, scoreMoment, scoreNoteBeats} from './recorded-score.mjs';
import './score-interaction.css';
import { beatPath, cueTime, fitScore, scorePages, takeBarMap } from './score-layout.mjs';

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

function reflowScore(xml, from, to, bars, rows, practice, labels, generated) {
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
  // Generated charts spell every unaltered chord with an explicit zero.
  // Verovio displays this as a redundant natural after every chord name.
  for (const root of score.querySelectorAll('harmony > root > root-alter')) {
    if (generated && Number(root.textContent)===0) root.remove();
  }
  if (parts.length===1) score.querySelectorAll('part-name, part-abbreviation').forEach(mark=>mark.textContent='');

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

// Preserve rest attacks as well as notes. A rest need not be visible in
// the audio event map to be a useful place to start playing.
function readStaff(xml,from,to) {
  const part=new DOMParser().parseFromString(xml,'application/xml').querySelector('score-partwise > part');
  let divisions=1,meter=4;
  const bars=Array.from(part?.querySelectorAll(':scope > measure') ?? [], measure=>{
    divisions=Number(measure.querySelector('attributes > divisions')?.textContent ?? divisions);
    const time=measure.querySelector('attributes > time');
    if(time)meter=Number(time.querySelector('beats')?.textContent)*4/Number(time.querySelector('beat-type')?.textContent) || meter;
    let beats=0, notes=0, rests=0;
    const events=Array.from(measure.querySelectorAll(':scope > note'),note=>{
      const rest=Boolean(note.querySelector('rest'));
      const attack={beat:beats,rest,index:rest?rests++:notes++};
      beats+=Number(note.querySelector('duration')?.textContent ?? 0)/divisions;
      return attack;
    });
    const density=events.length+measure.querySelectorAll('accidental,tuplet[type="start"]').length*.6;
    return {events,beats:beats||meter,density};
  });
  const excerpt=bars.slice(from-1,to);
  return {bars,density:excerpt.reduce((sum,b)=>sum+b.density,0)/(excerpt.length || 1)};
}

const barOf=node=>Number(node?.closest('g.measure')?.dataset.scoreBar);
const symbols=node=>Array.from(node.querySelectorAll('g.note, g.rest, g.mRest'));

// Read geometry only when entering a bar or after Verovio redraws the page.
// All coordinates stay local to the engraved staff, including during zoom.
function makePlayhead(host,bar,written,swing) {
  const node=host?.querySelector('[data-score-bar="'+bar+'"]');
  const staff=node?.querySelector('g.staff');
  const lines=staff?.querySelectorAll(':scope > path');
  if (!lines?.length || !written) return;
  const {x,y,width}=lines[0].getBBox();
  const bottom=lines[lines.length-1].getBBox().y;
  const centers=symbols(staff).map(glyph=>{
    const box=(glyph.querySelector('.notehead') ?? glyph).getBBox();
    return box.x+box.width/2;
  });
  const at=beatPath(written,centers,x,x+width,swing);
  const line=document.createElementNS('http://www.w3.org/2000/svg','path');
  line.setAttribute('class','score-playhead');
  const extension=(bottom-y)/8;
  line.setAttribute('d','M 0 '+(y-extension)+' V '+(bottom+extension));
  line.setAttribute('aria-hidden','true');
  node.append(line);
  return {bar,line,move(beat){
    const x=at(beat);
    line.style.display=x==null ? 'none' : '';
    if (x!=null) line.setAttribute('transform','translate('+x+' 0)');
  }};
}

function Score({file, inlineXml, from = 1, to, label, transpose = '', position, measures = [], labels, complete = false}) {
  const host = useRef(null);
  const notesByBar = useRef(new Map());
  const [source, setSource] = useState(null);
  const [engraving, setEngraving] = useState(null);
  const [error, setError] = useState('');
  const frame=useRef(null);
  const [manual,setManual]=useState(null);
  const [size,setSize]=useState({width:900,height:410});
  const staff=useMemo(()=>source && readStaff(source.xml,from,to),[source,from,to]);
  const length=Math.max(1,(to ?? staff?.bars.length ?? 12)-from+1);
  const maxBars=Math.min(5,length);
  const {bars,rows,pageWidth}=fitScore({...size,length,density:staff?.density ?? 6,manual});
  useLayoutEffect(()=>{
    const box=frame.current;
    let pending;
    const measure=()=>{
      const width=box.clientWidth,height=box.clientHeight;
      if (!width) return;
      // Only a fixed stage has a height independent of its own SVG.
      const fixed=box.closest('.sheet-slide,.score-room,.lesson-media-dialog');
      const available=fixed && height>0 ? height : complete ? 520 : 310;
      const rail=fixed && available>=344 && width>=520;
      const w=Math.round(width)-(rail ? 48 : 0), h=Math.round(available)-(rail ? 0 : 44);
      box.toggleAttribute('data-rail',Boolean(rail));
      setSize(old=>old.width===w && old.height===h ? old : {width:w,height:h});
    };
    const observer=new ResizeObserver(()=>{
      cancelAnimationFrame(pending);
      pending=requestAnimationFrame(measure);
    });
    observer.observe(box);
    return ()=>{observer.disconnect();cancelAnimationFrame(pending);};
  },[complete]);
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
      const layout = reflowScore(source.xml, from, to, bars, rows, practice, labels, Boolean(inlineXml));
      toolkit = new source.verovio.toolkit();
      toolkit.setOptions({inputFrom:'musicxml', breaks:'encoded', pageWidth,
        minLastJustification:length%bars===0 ? 0 : .8,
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
  }, [source, file, inlineXml, from, to, bars, rows, pageWidth, length, practice, labels, transpose]);

  const timing = useContext(BandContext);
  const takeMap=useMemo(()=>measures.length && timing?.barTimes ?
    takeBarMap(timing.barTimes,from,to,timing.scoreOffset,timing.scoreCycle,staff) : null,[staff,measures.length,timing?.barTimes,from,to,timing?.scoreOffset,timing?.scoreCycle]);
  const synced = timing?.recordedScore?.score === (file || 'inline-changes') ? timing.recordedScore : takeMap;
  const dock=useDockScore({source,from,to,transpose,measures,band:timing,map:synced});
  const band=dock?.solo ?? timing;
  const map=dock?.solo?.recordedScore ?? synced;
  const [cursor,setCursor]=useState(null);
  const hold=useRef(null);
  const suppressClick=useRef(false);
  const beats = useMemo(() => map && source ? scoreNoteBeats(source.xml,!map.straight) : null,[map,source]);
  const [following, setFollowing] = useState(null);
  const followScore=useRef(null);
  followScore.current=band?.staffLoop ? null : band?.followScore;
  const lastFollow = useRef(from);
  const [pick,setPick]=useState(null);
  const pickingRef=useRef(false);
  pickingRef.current=Boolean(pick);
  useEffect(() => {
    if (!map || !beats) {
      setFollowing(null);
      return;
    }
    let frame,playingHere=false,playhead;
    function tick() {
      const audio = band.ref.current;
      const moment = audio && !audio.paused && scoreMoment(map,audio.currentTime,audio.dataset.scoreMix === 'backing',staff.bars);
      const inRange=moment && moment.bar>=from && (to==null || moment.bar<=to);
      if (playhead && (!inRange || playhead.bar!==moment.bar || !playhead.line.isConnected)) {
        playhead.line.remove();
        playhead=null;
      }
      if (inRange) {
        playingHere=true;
        const {bar,beat} = moment;
        if (map.barFollowOnly) {
          playhead??=makePlayhead(host.current,bar,staff.bars[bar-1],!map.straight);
          playhead?.move(beat);
        }
        let note=-1;
        const recordedNote=moment.sounds && audio.dataset.soundsScore==='true' && !map.barFollowOnly;
        if (!audio.muted && audio.volume>0 && (audio.dataset.layer==='on' || recordedNote)) {
          note=map.noteEvents && (audio.dataset.layer!=='on' || dock?.solo) ? (map.noteEvents[bar]?.find(([on,off])=>audio.currentTime>=on && audio.currentTime<off)?.[2] ?? -1)
            : beats[bar-1]?.findIndex(n=>n.start<=beat && beat<n.end) ?? -1;
        }
        if (!pickingRef.current && lastFollow.current !== bar) setAnchor(bar);
        lastFollow.current = bar;
        setFollowing(old => old?.bar === bar && old.note === note ? old : {bar,note});
      } else {
        // Only travel when playback actually leaves this phrase. Browsing
        // another slide during the same recording must not snap back.
        if (playingHere && moment && moment.bar>to && !pickingRef.current &&
            audio.dataset.looping!=='true' && !document.querySelector('dialog[open]')) {
          followScore.current?.(moment.bar);
        }
        playingHere=false;
        setFollowing(null);
      }
      frame = requestAnimationFrame(tick);
    }
    const audio = band.ref.current;
    const retainPage = () => {playingHere=false;setAnchor(lastFollow.current);};
    const seekPage = () => {
      const current=scoreMoment(map,audio.currentTime,audio.dataset.scoreMix==='backing');
      if (current && current.bar>=from && (to==null || current.bar<=to)) {
        lastFollow.current=current.bar;setAnchor(current.bar);
      }
    };
    if (audio) seekPage();
    audio?.addEventListener('yardbird-score-return',seekPage);
    audio?.addEventListener('seeked',seekPage);
    audio?.addEventListener('pause',retainPage);
    audio?.addEventListener('ended',retainPage);
    tick();
    return () => {
      cancelAnimationFrame(frame);
      playhead?.line.remove();
      audio?.removeEventListener('yardbird-score-return',seekPage);
      audio?.removeEventListener('seeked',seekPage);
      audio?.removeEventListener('pause',retainPage);
      audio?.removeEventListener('ended',retainPage);
    };
  },[map,beats,staff,band?.ref,from,to]);
  const [loopError,setLoopError]=useState('');
  useEffect(()=>{
    setCursor(null);setPick(null);setLoopError('');
    return ()=>{clearTimeout(hold.current?.timer);hold.current=null;};
  },[file,inlineXml,band?.file]);
  const canLoop=Boolean(band?.setStaffLoop && (map || (!band.barTimes && measures.length)));
  useEffect(() => {
    if (!canLoop) {setPick(null);setLoopError('');}
  }, [canLoop]);
  const piano=usePianoPart({source:dock ? null : source,from,to,transpose,measures,band});
  const followingBar=piano.event?.bar ?? (map ? following?.bar : position?.bar);
  useEffect(()=>{
    if (piano.event?.bar) setAnchor(piano.event.bar);
  },[piano.event?.bar]);
  const focusBar=pick ? anchor : followingBar ?? anchor;
  function intervalFor(first,last) {
    const audio=band.ref.current;
    const backing=audio.dataset.scoreMix==='backing';
    if (map) return recordedLoop(map,first,last,recordingToScore(map,audio.currentTime,backing) ?? map.bars[0][1]);
    if (band.timeline) {
      const o=locate(band,audio.currentTime)?.origin ?? 0;
      return {start:band.timeline[o+first-1],end:band.timeline[o+last]};
    }
    const a=measures.find(m=>m.number===first),b=measures.find(m=>m.number===last);
    if (!a || !b) return;
    if (band.kind==='chorus') return {start:a.start,end:b.end};
    if (band.kind==='workshop') return {start:a.start/band.scale,end:b.end/band.scale};
    return {start:band.start+a.start*band.rate,end:band.start+b.end*band.rate};
  }
  function chooseBar(bar,firstBar=pick?.first) {
    if (!canLoop || !bar || !band.ref.current) return;
    setLoopError('');setCursor(null);
    if (!firstBar) {setPick({first:bar});return;}
    const first=Math.min(bar,firstBar),last=Math.max(bar,firstBar);
    const audio=band.ref.current;
    const backing=audio.dataset.scoreMix==='backing';
    const interval=intervalFor(first,last);
    if (!interval) {setLoopError('Choose bars in the same pass of the score.');setPick({});return;}
    flushSync(()=>band.setStaffLoop({...interval,first,last,label:first===last?'Bar '+first:'Bars '+first+'–'+last}));
    band.playAt(scoreToRecording(map,interval.start,backing));
    setAnchor(first);setPick(null);
  }
  function placeCursor(target,x,action) {
    const bar=barOf(target);
    if (!canLoop || !bar || !band.ref.current) return;
    if (pick) return chooseBar(bar);
    const interval=intervalFor(bar,bar);
    if (!interval) {setLoopError('This bar is outside the recording.');return;}
    const glyphs=symbols(target.closest('g.measure'));
    // Native touch hit testing misses hollow heads and the space between stems.
    const distance=node=>{
      const box=(node.querySelector('.notehead') ?? node).getBoundingClientRect();
      return Math.abs(x-box.left-box.width/2);
    };
    const exact=target.closest('g.note,g.rest,g.mRest');
    const nearest=exact ?? (x==null ? glyphs[0] : glyphs.reduce((best,n)=>distance(n)<distance(best)?n:best,glyphs[0]));
    const index=glyphs.indexOf(nearest);
    const written=staff.bars[bar-1];
    const event=written?.events[index];
    const audio=band.ref.current;
    const backing=audio.dataset.scoreMix==='backing';
    let beat=event?.beat ?? 0;
    let measured;
    if (event && !event.rest) {
      if (map) {
        beat=beats[bar-1]?.[event.index]?.start ?? beat;
        measured=map.noteEvents?.[bar]?.find(([on,,n])=>n===event.index && on>=interval.start && on<interval.end)?.[0];
      } else {
        const measure=measures.find(m=>m.number===bar);
        const note=measure?.notes?.[event.index];
        if (note) measured=interval.start+(note.start-measure.start)*(interval.end-interval.start)/(measure.end-measure.start);
      }
    } else if (map) beat=playbackBeat(beat,!map.straight);
    const callEnd=map?.answers?.[bar];
    const scoreTime=cueTime(callEnd!=null ? {...interval,end:callEnd} : interval,beat,written?.beats,measured);
    const at=scoreToRecording(map,scoreTime,backing);
    if (band.staffLoop && (scoreTime<band.staffLoop.start || scoreTime>=band.staffLoop.end)) band.setStaffLoop(null);
    setAnchor(bar);setLoopError('');
    const now=performance.now();
    // Two taps can land on different SVG elements of the same note. Match
    // the musical event, not the DOM element or the browser's click count.
    if (action==='play' || (action && cursor?.bar===bar && cursor.index===index &&
        (action==='double' || now-cursor.when<400))) {
      setCursor(null);
      band.playAt(at);
      return;
    }
    const queued=band.cueAt(at);
    setCursor(audio.paused || queued ? {bar,index,at,when:now} : null);
  }
  function activateGrip(grip) {
    const box=host.current;
    if (!box?.isConnected || hold.current!==grip || grip.active) return;
    clearTimeout(grip.timer);
    grip.active=true;
    box.dataset.scoreHold='true';
    setAnchor(grip.first);setCursor(null);setPick({first:grip.first});setLoopError('');
  }
  function beginHold(e) {
    suppressClick.current=false;
    const first=barOf(e.target);
    if (!canLoop || e.button!==0 || !e.isPrimary || !first) return;
    const grip={x:e.clientX,y:e.clientY,first,pointer:e.pointerId,touch:e.pointerType==='touch'};
    hold.current=grip;
    // Keep targeting the original glyph until release, even across staff lines.
    e.target.setPointerCapture?.(e.pointerId);
    grip.timer=setTimeout(()=>activateGrip(grip),350);
  }
  function moveHold(e) {
    const grip=hold.current;
    if (!grip || grip.pointer!==e.pointerId) return;
    if (!grip.active) {
      const distance=Math.hypot(e.clientX-grip.x,e.clientY-grip.y);
      if (grip.touch) {
        // A quick finger swipe still belongs to the lesson.
        if (distance>14) finishHold(e,true);
        return;
      }
      if (distance<5) return;
      activateGrip(grip);
    }
    const node=document.elementFromPoint(e.clientX,e.clientY);
    const last=barOf(node);
    if (last && host.current.contains(node) && grip.last!==last) {
      grip.last=last;
      setPick({first:grip.first,last});
    }
  }
  function finishHold(e,cancelled=false) {
    const grip=hold.current;
    if (!grip || grip.pointer!==e.pointerId) return;
    clearTimeout(grip.timer);
    if (!cancelled && grip.active) moveHold(e);
    hold.current=null;
    suppressClick.current=cancelled || grip.active || grip.touch;
    if (!grip.active) {
      if (grip.touch && !cancelled) placeCursor(e.target,e.clientX,'touch');
      return;
    }
    const box=host.current;
    // The deck's touchend handler must see this flag even after pointerup.
    setTimeout(()=>{if (!hold.current?.active) box.removeAttribute('data-score-hold');},80);
    if (cancelled) setPick(null);
    else chooseBar(grip.last ?? grip.first,grip.first);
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
      group?.classList.toggle('is-playing', followingBar === bar);
      const played = piano.event ? (piano.event.bar===bar ? piano.event.note : -1) : following?.bar === bar ? following.note : !map && position?.soundsScore && position.bar === bar ? measure?.notes?.findIndex(note =>
        position.trackTime >= note.start && position.trackTime < note.end) : -1;
      notes.forEach((note, order) => note.classList.toggle('sounding-note', order === played));
    }
  }, [engraving, page, position, following, measures, piano.event]);

  useLayoutEffect(()=>{
    for (const node of host.current?.querySelectorAll('g.measure') ?? []) {
      const bar=Number(node.dataset.scoreBar);
      const first=pick?.first,last=pick?.last ?? first;
      const selected=pick ? bar>=Math.min(first,last) && bar<=Math.max(first,last) :
        band?.staffLoop && bar>=band.staffLoop.first && bar<=band.staffLoop.last;
      node.classList.toggle('loop-measure',Boolean(selected));
      node.setAttribute('tabindex',canLoop?'0':'-1');
      if (canLoop) {node.setAttribute('role','button');node.setAttribute('aria-label',(pick?'Select bar ':'Cue bar ')+bar);}
      else {node.removeAttribute('role');node.removeAttribute('aria-label');}
      if (!node.querySelector('.measure-hit')) {
        const {x,y,width,height}=node.getBBox();
        const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
        for (const [key,value] of Object.entries({x,y,width,height})) rect.setAttribute(key,value);
        rect.setAttribute('class','measure-hit');node.prepend(rect);
      }
    }
  },[engraving,page,pick,band?.staffLoop,canLoop]);
  useLayoutEffect(()=>{
    if (!cursor || !host.current) return;
    const node=host.current.querySelector('[data-score-bar="'+cursor.bar+'"]');
    const audio=band?.ref.current;
    if (!node || !audio) return;
    const glyph=symbols(node)[cursor.index];
    const {x,y,height}=node.getBBox();
    const box=(glyph?.querySelector('.notehead') ?? glyph)?.getBoundingClientRect();
    const center=box && new DOMPoint(box.left+box.width/2,box.top).matrixTransform(node.getScreenCTM().inverse());
    const line=document.createElementNS('http://www.w3.org/2000/svg','path');
    line.setAttribute('d','M '+(center?.x ?? x)+' '+y+' v '+height);
    line.setAttribute('class','score-cursor');
    node.append(line);
    const clear=()=>setCursor(null);
    const seek=()=>{if(Math.abs(audio.currentTime-cursor.at)>.08) clear();};
    audio.addEventListener('yardbird-cue-clear',clear);
    audio.addEventListener('play',clear);audio.addEventListener('seeked',seek);
    return ()=>{line.remove();audio.removeEventListener('yardbird-cue-clear',clear);audio.removeEventListener('play',clear);audio.removeEventListener('seeked',seek);};
  },[engraving,page,cursor,size,band?.ref]);
  const paging = pages.length > 1;
  return <div ref={frame} className={'staff-frame '+(to == null ? 'score-viewer' : 'engraved-excerpt')}>
    {(piano.button || paging || maxBars > 1 || canLoop) && <div className="score-toolbar" role="group" aria-label="Notation controls">
      {paging && <>
        <button className="icon-control" aria-label="Previous score page" disabled={index === 0 || Boolean(!pick && followingBar)}
          onClick={() => setAnchor(pages[index - 1].first)}><ArrowLeft size={18}/></button>
        <span className="score-page" aria-live="polite">{page ? `${index + 1} / ${pages.length}` : '—'}</span>
        <button className="icon-control" aria-label="Next score page" disabled={index + 1 >= pages.length || Boolean(!pick && followingBar)}
          onClick={() => setAnchor(pages[index + 1].first)}><ArrowRight size={18}/></button>
      </>}
      {canLoop && <button className="staff-loop-toggle"
        aria-label={pick?'Cancel selection':band.staffLoop?'Clear loop':'Select loop'}
        title={pick?'Cancel selection':band.staffLoop?'Clear loop':'Select loop'}
        aria-pressed={Boolean(pick || band.staffLoop)}
        onClick={()=>{
          setLoopError('');
          if (pick) setPick(null);
          else if (band.staffLoop) band.setStaffLoop(null);
          else {setAnchor(focusBar);setPick({});}
        }}>{pick ? <X size={20}/> : <><ScanLine size={17}/><span className="loop-caption">{band.staffLoop?"Clear":"Loop"}</span></>}</button>}
      {maxBars > 1 && <div className="notation-density">
        <button className="icon-control" aria-label="Zoom out notation · more bars per line" disabled={bars >= maxBars}
          onClick={() => {setAnchor(cursor?.bar ?? page?.first ?? from); setManual(bars + 1);}}><Minus size={18}/></button>
        <button type="button" className="auto-density" aria-label={bars+' bars per line. Reset to automatic layout'} title="Reset to automatic layout"
          disabled={!manual} onClick={()=>setManual(null)}>{manual ? bars : 'Auto'}</button>
        <button className="icon-control" aria-label="Zoom in notation · fewer bars per line" disabled={bars <= 1}
          onClick={() => {setAnchor(cursor?.bar ?? page?.first ?? from); setManual(bars - 1);}}><Plus size={18}/></button>
      </div>}
      {piano.button}
    </div>}
    {piano.error && <small role="alert">{piano.error}</small>}
    {loopError && <small role="status">{loopError}</small>}
    {error && <p role="alert">{error}</p>}
    {!page && !error && <p>Opening notation…</p>}
    <div ref={host} className={'score-viewport' + (to == null ? '' : ' engraving')}
      title={canLoop && matchMedia('(hover: hover)').matches ? 'Double-click to play · Drag across bars to loop' : undefined}
      data-picking={pick ? true : undefined}
      data-interactive={canLoop || undefined}
      onPointerDown={beginHold} onPointerMove={moveHold}
      onPointerUp={e=>finishHold(e)} onPointerCancel={e=>finishHold(e,true)}
      onContextMenu={e=>{if(canLoop && barOf(e.target)) e.preventDefault();}}
      onClick={e=>{if(!suppressClick.current) placeCursor(e.target,e.clientX,e.detail===2?'double':'mouse');}}
      onKeyDown={e=>{
        if(e.key==='Escape' && pick){e.stopPropagation();setPick(null);}
        if(canLoop && ['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();placeCursor(e.target,undefined,e.key==='Enter'?'play':undefined);}
      }}
      aria-label={label} data-rows={page && page.lineStarts.length + 1}/>
  </div>;
}

export function ScoreExcerpt(props) {
  return <Score {...props} />;
}

export default function ScoreViewer({active, ...props}) {
  return active ? <Score {...props} /> : null;
}
