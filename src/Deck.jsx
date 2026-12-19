import {playerKey} from './continuity.mjs';
import {arrangeBand} from './band-form.mjs';
import {BandChart} from './BandChart.jsx';
import {ScoreDock} from './ScoreDock.jsx';
import {studyBars} from './study.mjs';
import {Fullscreen} from './Fullscreen.jsx';
import {scoreRoute} from './score-route.mjs';
import {matchingLoop} from './band-position.mjs';
import {chartBand} from './chord-practice.mjs';
import {PracticeCue} from './PracticeCue.jsx';
import {nativeTakeBand} from './spine-band.mjs';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {useStageGestures} from './use-stage-gestures.js';
import Reveal from 'reveal.js';
import {flushSync} from 'react-dom';
import {MediaDialog} from './MediaDialog.jsx';
import {LessonCover,lessonCovers} from './LessonCover.jsx';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, LayoutGrid } from 'lucide-react';
import {spineBand} from './spine-band.mjs';
import {BandContext,SpinePlayer} from './SpineBand.jsx';
import { scaleTitle } from './practice-ideas.mjs';
import {LessonTour} from './LessonTour.jsx';
import { Block } from './Blocks.jsx';
import { LessonTrack, TakeComparison } from './LessonMedia.jsx';
import { localMedia, chaptersFor, presentationChapters, slideCoordinates } from './model.mjs';

const CoverScore=React.lazy(()=>import('./ScoreViewer.jsx'));

const labels = {
  listen:'Listen and hum',
  transfer:'Try it on the horn',
  practice:'Play-along',
  record:'Record and listen',
};

export function Deck({libraryHref,lesson, selectedId, selectSlide, mode, selectedPin, onPin, comments, autoTour=true}) {
  const root = useRef(null);
  const footer = useRef(null);
  const activeSlide = useRef(null);
  const reveal = useRef(null);
  const [practiceKey, setPracticeKey] = useState(0);
  const selectionCallback = useRef(selectSlide);
  const [overview, setOverview] = useState(false);
  const deviceQuery = '(max-width: 1200px), (max-width: 1420px) and (pointer: coarse)';
  const [compact, setCompact] = useState(() => matchMedia(deviceQuery).matches);
  const presenting = mode === 'present';
  const adaptive = presenting || compact;
  selectionCallback.current = selectSlide;
  const chapters=React.useMemo(()=>presenting ? presentationChapters(lesson.slides) : chaptersFor(lesson.slides),
    [presenting,lesson.slides]);
  const nav = slideCoordinates(chapters, selectedId);
  const column = chapters[nav.horizontal];
  const audioRef=useRef(null);
  const [bandSetting,setBandSetting]=useState({});
  const [score,register]=useState(null);
  const [solo,setSolo]=useState(false);
  const [soloLoop,setSoloLoop]=useState(null);
  const [pickedLoop,setPickedLoop]=useState(null);
  const playAt=useRef(null);
  const cueAt=useRef(null);
  const currentSlide = column.slides[nav.vertical];
  const firstSlide=lesson.slides[0];
  const cover=lesson.sleeve ? {...lesson.sleeve,image:localMedia(lesson.sleeve.image)} : lessonCovers[lesson.id];
  const reference=currentSlide.sourceExcerpt;
  const [openedCover,setOpenedCover]=useState(null);
  const showingCover=presenting && cover && selectedId===firstSlide.id && openedCover!==firstSlide.id;
  function openCover() {
    flushSync(()=>setOpenedCover(firstSlide.id));
    if (playAt.current && band) playAt.current(band.start ?? 0);
    else {
      const player=activeSlide.current?.querySelector('audio') ?? root.current.parentElement.querySelector('.chapter-track audio');
      if(player) {
        const cue=firstSlide.blocks.find(block=>block.type==='track')?.props.startAt;
        if(cue!=null) player.currentTime=cue;
        void player.play().catch(()=>player.focus());
      }
    }
    root.current.focus({preventScroll:true});
  }
  useEffect(()=>{if(selectedId!==firstSlide.id) setOpenedCover(null);},[selectedId,firstSlide.id]);
  const takeGroup=currentSlide.streamRoom ?? currentSlide.bandRoom ?? column.key;
  const localBand=React.useMemo(()=>presenting && !currentSlide.streamRoom &&
    spineBand(lesson,column,currentSlide,practiceKey,bandSetting),
    [presenting,lesson,column,currentSlide,practiceKey,bandSetting]);
  // An exercise can borrow another room's full recording on a verified
  // passage without replacing the default player on adjacent slides.
  const takes = presenting ? [...(lesson.chapterTakes?.[takeGroup] ?? []),
    ...(currentSlide.extraTakes ?? [])].filter(take=>take.file) : [];
  const [pickedTake, setPickedTake] = useState(null);
  const selection = pickedTake?.group === takeGroup ? pickedTake.id : undefined;
  const defaultTake = takes.find(take=>take.id===currentSlide.defaultTake) ?? takes[0];
  const selectedTake = takes.find(take=>take.id===selection) ??
    (!localBand || (currentSlide.preferSuno && selection === undefined) ? defaultTake : null);
  const nativeTake=nativeTakeBand(selectedTake,currentSlide.takeBars);
  const options=localBand?.recordedScore && !nativeTake ? lesson.spineBands?.[currentSlide.chapter]?.arrangements : undefined;
  const arrangement=options?.find(t=>t.id===selection) ?? options?.[0];
  const resolvedBand=React.useMemo(()=>arrangeBand(nativeTake || localBand,arrangement),
    [nativeTake,localBand,arrangement]);
  const choices = options || (takes?.length ? [
    ...(localBand ? [{id:null,label:'Score rehearsal'}] : []),
    ...takes.map(t=>({id:t.id,label:t.label || t.title}))
  ] : []);
  const choiceIndex = choices.findIndex(t=>t.id === (arrangement?.id ?? selectedTake?.id ?? null));
  function pickAccompaniment(id) {
    // Staff selections are in seconds of the old recording. A new performance
    // can keep the same bar numbers but has a different clock.
    if (arrangement && pickedLoop?.scope===loopScope) {
      const next=arrangeBand(localBand,options.find(t=>t.id===id));
      setPickedLoop(matchingLoop(resolvedBand.barTimes,next.barTimes,pickedLoop));
    } else if (nativeTake && pickedLoop?.scope===loopScope && pickedLoop.first) {
      const next=nativeTakeBand(takes.find(t=>t.id===id),currentSlide.takeBars);
      setPickedLoop(matchingLoop(nativeTake.barTimes,next?.barTimes,pickedLoop));
    }
    setPickedTake({group:takeGroup,id});
  }
  const loopScope=resolvedBand?.barTimes ? selectedId : selectedId+'|'+(resolvedBand?.file ?? '')+'|'+(resolvedBand?.tempo ?? '');
  const warmup=currentSlide.blocks.find(b=>b.type==='keyWarmup')?.props;
  const studyProps=currentSlide.blocks.find(b=>b.type==='study')?.props;
  const study=lesson.studies?.[studyProps?.piece];
  const part=study?.parts[studyProps?.part];
  const mappedPractice=nativeTake?.barTimes &&
    currentSlide.blocks.some(b=>b.type==='practice' && b.props.to-b.props.from+1===nativeTake.barTimes.length-1);
  const mappedStudy=nativeTake?.barTimes && part && !study.referenceRecording &&
    (nativeTake.barTimes.length-1)%study.chart.length===0;
  const layer=React.useMemo(()=>{
    if(!mappedStudy || part.start!==0 || part.lines.length!==study.chart.length)return;
    const bars=studyBars(study,studyProps.part,0);
    return {bars,times:nativeTake.barTimes};
  },[mappedStudy,part,study,selectedId,selectedTake?.id,studyProps?.part]);
  const activeBand=resolvedBand && chartBand({...resolvedBand,layer,loopRange:arrangement ? true : currentSlide.loopRange,
    allowSynthHorn:lesson.allowSynthHorn!==false,
    scoreOffset:mappedStudy ? part.start : 0,scoreCycle:mappedStudy ? study.chart.length : undefined,
    staffLoop:pickedLoop?.scope===loopScope ? pickedLoop : null,
    setStaffLoop:range=>setPickedLoop(range ? {...range,scope:loopScope} : null)},
    warmup,practiceKey);
  // A staff selection changes the playback window, not the written route.
  // Resolve sibling recordings only when the chapter or performance changes.
  const source=!arrangement && !selectedTake && !overview && !showingCover && activeBand?.file===localBand?.file && localBand;
  const route=React.useMemo(()=>source &&
    scoreRoute(column.slides,selectedId,source,s=>spineBand(lesson,column,s,practiceKey,bandSetting)),
    [source,column,selectedId,lesson,practiceKey,bandSetting]);
  const arriving=useRef(null);
  const onScoreSlide=arriving.current===selectedId;
  useEffect(()=>{if (!onScoreSlide) arriving.current=null;},[selectedId]);
  function showScore(id) {
    if (!id || !audioRef.current) return;
    if (id===selectedId) {
      audioRef.current.dispatchEvent(new Event('yardbird-score-return'));
      return;
    }
    // Only the slide changes. The dock stays mounted on the same audio ref.
    arriving.current=id;
    selectionCallback.current(id);
  }
  const band=activeBand?.form ? {...activeBand,
    canReturnAt:()=>true,
    returnToScore:()=>{
      const a=audioRef.current;
      if (!a) return;
      if (a.currentTime<activeBand.start || a.currentTime>=activeBand.end) a.currentTime=activeBand.start;
      a.dispatchEvent(new Event('yardbird-score-return'));
    }
  } : route ? {...activeBand,
    cueWhilePaused:onScoreSlide ? false : activeBand.cueWhilePaused,
    followScore:bar=>showScore(route.next(bar)),
    canReturnAt:(seconds,backing)=>Boolean(route.at(seconds,backing)),
    returnToScore:()=>{
      const audio=audioRef.current;
      if (audio) showScore(route.at(audio.currentTime,audio.dataset.scoreMix==='backing',audio.dataset.looping==='true'));
    },
  } : activeBand;
  const dock=band && presenting && !overview && !showingCover ? {
    register,tempo:band.tempo,
    solo:solo && score?.independent ? {ref:audioRef,staffLoop:soloLoop,setStaffLoop:setSoloLoop,
      playAt:t=>playAt.current?.(t),cueAt:t=>cueAt.current?.(t),rate:1,start:0,
      recordedScore:{bars:score.measures.map(m=>[m.number,m.start]),end:score.times.at(-1),straight:true,
        noteEvents:Object.fromEntries(score.measures.map(m=>[m.number,m.events.map(n=>[n.start,n.end,n.index])]))}}
      :null
  } : null;
  useEffect(()=>setSoloLoop(null),[score]);
  function playChartRange(index,label,endIndex=index,vamp=false) {
    if (!band?.barTimes || !audioRef.current) return;
    const start=index==null ? band.barTimes[0] : band.barTimes[index];
    const end=index==null ? band.barTimes.at(-1) : band.barTimes[endIndex+1];
    if (!(end>start)) return;
    flushSync(()=>band.setStaffLoop({index,endIndex,vamp,start,end,label:index==null?(band.wholeLabel ?? 'Whole chorus'):label ?? 'Bar '+(index+1)}));
    if (!vamp && !band.staffLoop?.vamp) playAt.current?.(start);
  }
  useEffect(()=>setPickedLoop(null),[selectedId]);
  const sharedTrack = !selectedTake && !band && presenting && (column.slides[nav.vertical].sharedBacking ? lesson.slides.find(s => s.id === column.slides[nav.vertical].sharedBacking) : column.slides[0])?.blocks.find(block => block.type === 'track' && block.props.continuesInChapter);
  const hasDepth = chapters.some(chapter => chapter.slides.length > 1);
  const contents = lesson.slides.find(slide => slide.kind === 'contents');
  const returnSlide = useRef(null);
  const lastChapter = useRef(null);
  if (selectedId !== contents?.id) {
    returnSlide.current = selectedId;
    lastChapter.current = column.key;
  }
  const chapterName = chapter => lesson.chapterTitles?.[chapter.key] ?? chapter.slides[0].title;
  function jump(id,event) {
    event.preventDefault();
    selectSlide(id);
    root.current?.focus({preventScroll:true});
  }
  const coords = useRef(nav);
  coords.current = {...nav, horizontalTotal:chapters.length};
  const structure = chapters.map(chapter => chapter.slides.map(slide => slide.id).join('/')).join('|');
  const edit = mode === 'edit';

  useEffect(() => {
    const deck = new Reveal(root.current, {
      embedded:true, width:1160, height:665, margin:.035,
      minScale:.15, maxScale:1.35, center:false, controls:false,
      progress:false, overview:!adaptive, touch:!presenting && !compact, transition:'none',
      hash:false, history:false, help:false, autoAnimate:false,
      disableLayout:adaptive, hideInactiveCursor:false, autoPlayMedia:false, scrollActivationWidth:0,
      keyboardCondition:event => !document.body.classList.contains('driver-active') && !document.querySelector('dialog[open]') && !event.target?.closest?.('input, textarea, select, button, a, [contenteditable="true"]'),
    });
    reveal.current = deck;
    let mounted = true;
    function onSlide({currentSlide}) {
      if (currentSlide?.id) selectionCallback.current(currentSlide.id);
    }
    const overviewShown = () => setOverview(true);
    const overviewHidden = () => setOverview(false);
    void deck.initialize().then(() => {
      if (!mounted) return;
      deck.slide(coords.current.horizontal, coords.current.vertical);
      deck.on('slidechanged', onSlide);
      deck.on('overviewshown', overviewShown);
      deck.on('overviewhidden', overviewHidden);
      if (hasDepth) {
        deck.addKeyBinding({keyCode:37, key:'←', description:'Previous chapter'}, () => {
          if (coords.current.horizontal > 0) deck.slide(coords.current.horizontal - 1, 0);
        });
        deck.addKeyBinding({keyCode:39, key:'→', description:'Next chapter'}, () => {
          if (coords.current.horizontalTotal - 1 > coords.current.horizontal) deck.slide(coords.current.horizontal + 1, 0);
        });
      }
    });
    const resize = new ResizeObserver(() => { if (deck.isReady()) deck.layout(); });
    resize.observe(root.current);
    return () => {
      mounted = false;
      resize.disconnect();
      if (deck.isReady()) deck.destroy();
      reveal.current = null;
    };
  }, []);

  useEffect(() => {
    const query = matchMedia(deviceQuery);
    const update = () => setCompact(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const deck = reveal.current;
    const updateLayout = () => {
      if (adaptive && deck.isOverview()) deck.toggleOverview(false);
      deck.configure({disableLayout:adaptive, overview:!adaptive, touch:!presenting && !compact});
    };
    if (deck.isReady()) updateLayout();
    else deck.on('ready', updateLayout);
    return () => deck.off('ready', updateLayout);
  }, [adaptive, compact, presenting]);

  useLayoutEffect(() => {
    if (!presenting || showingCover || !activeSlide.current) return;
    const slide = activeSlide.current;
    const content = slide.firstElementChild;
    const stage = root.current;
    function fit() {
      const {paddingTop, paddingBottom} = getComputedStyle(slide);
      const contentStyle=getComputedStyle(content);
      const available=stage.clientHeight-parseFloat(paddingTop)-parseFloat(paddingBottom)
        -parseFloat(contentStyle.marginTop)-parseFloat(contentStyle.marginBottom);
      if (available > 0 && content.offsetHeight > 0) {
        content.style.setProperty('--slide-fit', Math.min(1, available / content.offsetHeight));
      }
    }
    const resize = new ResizeObserver(fit);
    resize.observe(stage);
    resize.observe(content);
    fit();
    return () => {
      resize.disconnect();
      content.style.removeProperty('--slide-fit');
    };
  }, [presenting, selectedId, showingCover]);

  useEffect(() => {
    const deck = reveal.current;
    if (!deck?.isReady()) return;
    deck.sync();
    deck.slide(coords.current.horizontal, coords.current.vertical);
  }, [structure, showingCover]);

  useEffect(() => {
    const deck = reveal.current;
    if (root.current) root.current.scrollTop = 0;
    if (deck?.isReady() && deck.getCurrentSlide()?.id !== selectedId) deck.slide(nav.horizontal, nav.vertical);
  }, [selectedId, nav.horizontal, nav.vertical]);

  useEffect(() => {
    const deck = reveal.current;
    const configure = () => deck.configure({keyboard:!edit});
    if (deck.isReady()) configure();
    else deck.on('ready', configure);
    return () => deck.off('ready', configure);
  }, [edit]);

  function step(horizontal, vertical) {
    const id = chapters[horizontal]?.slides[vertical]?.id;
    if (id) {
      selectSlide(id);
      root.current.focus({preventScroll:true});
    }
  }

  const gestureNavigation = useRef(null);
  gestureNavigation.current = (across, down) => {
    step(nav.horizontal + across, across ? 0 : nav.vertical + down);
  };
  useStageGestures(root, presenting, gestureNavigation);

  function renderSlide(slide, chapterTitle) {
            const active = slide.id === selectedId;
            if (showingCover && active) return (
              <section id={slide.id} key={slide.id} ref={activeSlide} className="stage-slide sleeve-slide">
                <LessonCover cover={cover} open={openCover}/>
              </section>
            );
            const openingArt=presenting && slide.kind!=='practice' && slide.id===firstSlide.id && cover;
            const comparing = presenting && slide.compareTakes && !overview;
            const recordings = comparing ? slide.blocks.filter(b=>b.type==='track') : [];
            const idea = slide.blocks.find(block => block.type === 'idea')?.props;
            const title = practiceKey && idea?.harmony.startsWith('montuno-') && idea.pattern === 'tones'
              ? scaleTitle(idea.harmony,practiceKey) : slide.title;
            // Reveal owns present/past/future. React must not rewrite this class on activation.
            const sheet = slide.blocks.filter(b=>['engravedExcerpt','scoreViewer','study','practice'].includes(b.type)).length === 1
              && slide.blocks.every(b=>(['engravedExcerpt','scoreViewer','study','practice','paragraph','columns'].includes(b.type) || b.type==='track'));
            const pins = mode === 'review' && active ? onPin : undefined;
            const countPins = blockId => comments.filter(comment =>
              comment.slideId === slide.id && comment.blockId === blockId && comment.status === 'open'
            ).length;
            return (
              <section id={slide.id} key={slide.id} ref={active ? activeSlide : null}
                style={openingArt ? {'--opening-photo':'url("'+cover.image+'")'} : undefined}
                inert={!active && !overview} className={'stage-slide stage-' + slide.kind + (openingArt?' opening-listen':'') + (sheet ? ' sheet-slide' : '') + (slide.blocks.some(b=>['practice','idea','study','keyWarmup','scoreViewer','engravedExcerpt'].includes(b.type)) ? ' score-first' : '')}>
                <ScoreDock.Provider value={active ? dock : null}><div className="slide-content">
                  {!presenting && (slide.kind === 'cover' || labels[slide.kind] || chapterTitle !== slide.title) && <div className="slide-kicker">{slide.kind === 'cover' ? lesson.tune : labels[slide.kind] ?? chapterTitle}</div>}
                  <h1>{title || 'Untitled slide'}</h1>
                  {slide.kind === 'cover' && <div className="cover-setup">
                    {lesson.instrument}<span />{lesson.rangeUnit ? null : <>{lesson.bpm} BPM<span /></>}{lesson.beatUnit}
                  </div>}
                  {slide.blocks.filter(block => !(presenting && slide.streamRoom && block.type==='track') && block.id !== sharedTrack?.id && !(band?.kind==='charted-take' && block.type==='track')).map(block => comparing && block.type==='track'
                    ? (active && block.id===recordings[0]?.id ? <TakeComparison key={block.id} tracks={recordings} notes={slide.takeNotes} /> : null)
                    : active && band && block.type==='track' ? <PracticeCue key={block.id} cue={block.props.cue}/> : <Block key={block.id} block={block} lesson={lesson} active={active && !edit && !overview} visible={active && !overview}
                    onPin={pins} countPins={countPins} selected={selectedPin} preview={edit}
                    practiceKey={slide.streamRoom ? 0 : practiceKey} setPracticeKey={setPracticeKey} streamPractice={Boolean(slide.streamRoom || slide.scoreOnly)} />)}
                  {slide.jumps?.length>0 && <nav aria-label="Practice sections" className="section-shortcuts">
                    {slide.jumps.map(id=>{
                      const other=lesson.linkedSlides?.[id];
                      if(other) return <a key={id} href={'?lesson='+other.lesson+'#/'+id}>{other.title}</a>;
                      return <a key={id} href={'#/'+id} onClick={event=>jump(id,event)}>{lesson.slides.find(s=>s.id===id)?.title}</a>;
                    })}
                  </nav>}
                  {slide.kind === 'contents' && <nav aria-label="Lesson contents" className="contents-grid">
                    {chapters.filter(c=>c.slides[0].kind !== 'contents').map(chapter=>{
                      const here = chapter.key===lastChapter.current;
                      return <a key={chapter.key} href={'#/'+chapter.slides[0].id} data-current={here || undefined}
                        onClick={event=>jump(chapter.slides[0].id,event)}>{chapterName(chapter)}<ArrowRight size={15}/></a>;
                    })}
                    {returnSlide.current && <a className="resume-section" href={'#/'+returnSlide.current}
                      onClick={event=>jump(returnSlide.current,event)}>Resume · {lesson.slides.find(s=>s.id===returnSlide.current)?.title}</a>}
                  </nav>}
                  {active && slide.kind==='cover' && lesson.sourceScore && lesson.musicXml && <MediaDialog label="Full alto score">
                    <React.Suspense fallback={<p>Opening score…</p>}><CoverScore active file={lesson.musicXml} label="Full alto score"/></React.Suspense>
                  </MediaDialog>}
                </div></ScoreDock.Provider>
                {active && band?.form && !overview && <BandChart key={band.file} audioRef={audioRef}
                  form={band.form} start={band.start} end={band.end}/>}
              </section>
            );
  }

  return (
    <BandContext.Provider value={band && (!nativeTake || (band.barTimes && warmup) || mappedStudy || mappedPractice) ? {...band,ref:audioRef,playChartRange,playAt:seconds=>playAt.current?.(seconds),cueAt:seconds=>cueAt.current?.(seconds)} : null}><section className={'deck-shell' + (adaptive ? ' adaptive-deck' : '') + (presenting ? ' present-deck' : '') + (!showingCover && (sharedTrack || band) ? ' has-chapter-track' : '')} aria-label="Reveal.js lesson">
      <div ref={root} className="reveal" tabIndex={0} aria-label="Slide stage">
        <div className="slides">
          {chapters.map(chapter => chapter.slides.length === 1 ? renderSlide(chapter.slides[0], chapter.slides[0].title) :
            <section key={chapter.key}>{chapter.slides.map(slide => renderSlide(slide, chapter.slides[0].title))}</section>)}
        </div>
      </div>
      {!showingCover && band && <div className="practice-dock">
        <SpinePlayer score={score} onSolo={setSolo} soloLoop={soloLoop} clearSoloLoop={()=>setSoloLoop(null)} key={playerKey(band,nativeTake ? takeGroup : undefined)} band={band} cueAt={cueAt} takes={choices} takeIndex={choiceIndex} onTake={pickAccompaniment} audioRef={audioRef} playAt={playAt} setRecording={recording=>{setBandSetting({group:band.group,recording});}} setKey={setPracticeKey} setTempo={tempo=>setBandSetting({group:band.group,tempo,speed:band.kind==='workshop'?tempo/band.tempos[0]:undefined})}/>
      </div>}
      {!showingCover && sharedTrack && <aside key={sharedTrack.id} className="chapter-track" aria-label="Backing for this chapter">
        {sharedTrack.props.cue && <p>{sharedTrack.props.cue}</p>}
        <LessonTrack props={{...sharedTrack.props,cue:''}} active={presenting} />
      </aside>}
      <nav ref={footer} className="deck-footer" aria-label="Slide navigation">
        <div className="deck-step">
          <button className="icon-control" onClick={() => step(nav.horizontal - 1, 0)} aria-label={hasDepth ? 'Previous chapter' : 'Previous slide'} disabled={nav.horizontal === 0}><ArrowLeft size={19} /></button>
          <span aria-live="polite">{nav.horizontal + 1} <span>/</span> {chapters.length}</span>
          <button className="icon-control" onClick={() => step(nav.horizontal + 1, 0)} aria-label={hasDepth ? 'Next chapter' : 'Next slide'} disabled={nav.horizontal >= chapters.length - 1}><ArrowRight size={19} /></button>
        </div>
        <div className="deck-tools">
          {presenting && <Fullscreen/>}
          {presenting && reference && !showingCover &&
            <MediaDialog key={currentSlide.id} label="Original">
              <LessonTrack props={reference} active/>
            </MediaDialog>}
          {presenting && <LessonTour autoStart={autoTour} footer={footer} hasDepth={hasDepth} showHelp={contents ? selectedId===contents.id : nav.horizontal===0 && nav.vertical===0}/>}
          {column.slides[nav.vertical].bandRoom && lesson.slides.some(s=>s.id===column.slides[nav.vertical].bandRoom) && <a className="quiet-button band-room-shortcut" href={'#/'+column.slides[nav.vertical].bandRoom}
            onClick={event=>jump(column.slides[nav.vertical].bandRoom,event)} aria-label="Suno band">Suno<span> band</span></a>}
          {column.slides[nav.vertical].keyIntro && <a className="quiet-button" href={'#/'+column.slides[nav.vertical].keyIntro}
            onClick={event=>jump(column.slides[nav.vertical].keyIntro,event)} aria-label="Key and chords">Key<span> &amp; chords</span></a>}
          {presenting && libraryHref && (!contents || selectedId===contents.id) &&
            <a className="quiet-button library-return" href={libraryHref}><ArrowLeft size={18} aria-hidden="true"/> Lessons</a>}
          {contents && selectedId !== contents.id && <a className="icon-control contents-link" href={'#/'+contents.id}
            onClick={event=>jump(contents.id,event)} title="Lesson contents" aria-label="Lesson contents"><LayoutGrid size={20} aria-hidden="true"/></a>}
          {hasDepth && column.slides.length > 1 && <div className="depth-nav" aria-label="Chapter depth">
            <button className="icon-control" onClick={() => step(nav.horizontal, nav.vertical - 1)} aria-label="Up one level" disabled={nav.vertical === 0}><ArrowUp size={19} /></button>
            <span>{nav.vertical + 1} / {column.slides.length}</span>
            <button className="quiet-button" onClick={() => step(nav.horizontal, nav.vertical + 1)} aria-label="Go deeper" disabled={nav.vertical === column.slides.length - 1}>
              <ArrowDown size={19} /> <span>Go deeper</span>
            </button>
          </div>}
          {mode !== 'edit' && !adaptive && <button onClick={() => reveal.current?.toggleOverview()} className="quiet-button"><LayoutGrid size={17} /> <span>Overview</span></button>}
        </div>
      </nav>
    </section></BandContext.Provider>
  );
}
