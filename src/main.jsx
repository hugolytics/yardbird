import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {  Check, ChevronDown, Circle, Play, PencilLine, RefreshCw } from 'lucide-react';
import '@fontsource-variable/bricolage-grotesque';
import {InstallHelp} from './Fullscreen.jsx';
import {AccountBar} from './AccountBar.jsx';
import 'reveal.js/reveal.css';
import { Deck } from './Deck.jsx';
import { chaptersFor } from './model.mjs';
import {lessonCatalog} from './lesson-catalog.mjs';
import './style.css';
import './dark-mode.css';

const LessonEditor = lazy(() => import('./Editor.jsx'));
const sharedLibrary = document.documentElement.dataset.reader === 'library';
const reader = sharedLibrary || document.documentElement.dataset.reader === 'true';
const route = new URLSearchParams(location.search);
const library = (sharedLibrary && !route.has('lesson')) || ((!reader || sharedLibrary) && route.get('view') === 'lessons');
const lessons = document.documentElement.dataset.collection === 'montuno'
  ? lessonCatalog.filter(item=>item.id.startsWith('montuno')) : lessonCatalog;

const lessonKey = lessons.find(item => item.id === route.get('lesson'))?.id ?? lessons[0].id;

async function requestProject(options) {
  const response = await fetch(options?.method === 'PUT' ? '/api/project?lesson='+lessonKey : sharedLibrary ? './lessons/' + lessonKey + '.json' : reader ? './lesson.json' : '/api/project?lesson=' + lessonKey, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The local lesson could not be saved.');
  return result;
}

const hashSlide = () => window.location.hash.match(/^#\/([a-zA-Z0-9_-]+)$/)?.[1];
const modes = [
  ['present','Start',Play],
  ['edit','Edit',PencilLine],
];

function lessonLink(id, mode = 'present', slide = '') {
  const query = new URLSearchParams({lesson:id});
  if (mode !== 'present') query.set('mode', mode);
  return '?' + query + slide;
}

function LessonLibrary({canEdit}) {
  useEffect(() => { document.title = 'Yardbird · Lessons'; }, []);
  return <main className="app lesson-library">
    <div className="library-heading"><h1>Lessons</h1><InstallHelp/></div>
    <ul className="library-list">
      {lessons.map(({id, title, detail}) => {
        const resume = id === lessonKey ? location.hash : '';
        return <li key={id}>
          <div><h2>{title}</h2><p>{detail}</p></div>
          <div className="library-actions" aria-label={title}>
            {(canEdit ? modes : modes.slice(0,1)).map(([mode, label, Icon]) => <a key={mode} href={lessonLink(id, mode, mode === 'edit' ? resume : '')}
              className={mode === 'present' ? 'solid-button' : 'quiet-button'}><Icon size={17} aria-hidden="true" /> {label}</a>)}
          </div>
        </li>;
      })}
    </ul>
  </main>;
}

function SlideList({lesson, selectedId, select, comments}) {
  const open = comments.filter(comment => comment.status === 'open');
  const chapters = chaptersFor(lesson.slides);
  const nested = chapters.some(chapter => chapter.slides.length > 1);
  function link(slide, label) {
    const count = open.filter(comment => comment.slideId === slide.id).length;
    return <button onClick={() => select(slide.id)} aria-current={slide.id === selectedId ? 'step' : undefined}>
      <span className="slide-number">{label}</span>
      <span>{slide.title || 'Untitled slide'}</span>
      {count > 0 && <span className="rail-pin" title={count + ' open comments'}>{count}</span>}
    </button>;
  }
  return (
    <aside className="lesson-rail" aria-label="Lesson slides">
      <div className="rail-heading">
        <span>{lesson.tune}</span>
        <h2>{nested ? 'Lesson path' : 'Lesson slides'}</h2>
      </div>
      <ol className="slide-list">
        {chapters.map((chapter, index) => <li key={chapter.key}>
          {link(chapter.slides[0], String(index + 1).padStart(2, '0'))}
          {chapter.slides.length > 1 && chapter.slides.some(slide => slide.id === selectedId) &&
            <ol className="depth-list">{chapter.slides.slice(1).map(slide => <li key={slide.id}>{link(slide, '↳')}</li>)}</ol>}
        </li>)}
      </ol>
      <label className="compact-slide-list">
        <span className="screen-reader">Lesson slide</span>
        <select value={selectedId} onChange={event => select(event.target.value)}>
          {chapters.map((chapter,index) => <optgroup key={chapter.key} label={(index + 1) + '. ' + chapter.slides[0].title}>
            {chapter.slides.map((slide,depth) => <option key={slide.id} value={slide.id}>{depth ? '↳ ' : ''}{slide.title || 'Untitled slide'}</option>)}
          </optgroup>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
    </aside>
  );
}

function App({canEdit}) {
  const [project, setProject] = useState(null);
  const [draft, setDraft] = useState(null);
  const draftRef = useRef(null);
  const [selected, setSelected] = useState(hashSlide);
  const [mode, setMode] = useState(() => {
    const requested = route.get('mode');
    return canEdit && requested === 'edit' ? requested : 'present';
  });
  const [editorVersion, setEditorVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function refresh() {
    if (busy.current) return;
    if (draftRef.current) {
      setError('Save your edits before reloading the local copy.');
      return;
    }
    busy.current = true;
    setError('');
    try {
      const saved = await requestProject();
      setProject(saved);
      setEditorVersion(value => value + 1);
      setStatus('Lesson up to date');
    } catch (problem) {
      setError(problem.message);
    } finally {
      busy.current = false;
    }
  }

  useEffect(() => {
    void refresh();
    const onHash = () => setSelected(hashSlide());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!draft) return;
    const protectDraft = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', protectDraft);
    return () => window.removeEventListener('beforeunload', protectDraft);
  }, [Boolean(draft)]);

  const lesson = draft ?? project?.lesson;
  useEffect(() => {
    if (lesson?.title) document.title = `Yardbird · ${lesson.title}`;
  }, [lesson?.title]);
  const moved = lesson?.linkedSlides?.[selected];
  useEffect(() => {
    if (!moved || library) return;
    const dest = new URL(location.href);
    dest.searchParams.set('lesson', moved.lesson);
    location.replace(dest.href);
  }, [moved]);
  const current = !moved && (lesson?.slides.find(slide => slide.id === (lesson.slideAliases?.[selected] ?? selected)) ?? lesson?.slides[0]);
  const index = lesson?.slides.indexOf(current);

  function selectSlide(id) {
    if (selected !== id) {
      setSelected(id);
    }
    const hash = '#/' + id;
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
  }

  function changeLesson(update) {
    const next = update(draftRef.current ?? project.lesson);
    draftRef.current = next;
    setDraft(next);
    setStatus('');
    setError('');
  }

  function patchSlide(patch) {
    changeLesson(prior => ({...prior, slides:prior.slides.map(slide => slide.id === current.id ? {...slide,...patch} : slide)}));
  }

  function newSlide() {
    const id = crypto.randomUUID();
    const slide = {id, title:'New slide', kind:'plain', blocks:[], ...(current.chapter ? {chapter:current.chapter} : {})};
    changeLesson(prior => ({
      ...prior,
      slides:[...prior.slides.slice(0,index+1), slide, ...prior.slides.slice(index+1)],
    }));
    selectSlide(id);
  }

  function moveSlide(delta) {
    changeLesson(prior => {
      const slides = [...prior.slides];
      [slides[index], slides[index + delta]] = [slides[index + delta], slides[index]];
      return {...prior, slides};
    });
  }

  function mayMove(delta) {
    const other = lesson.slides[index + delta];
    return Boolean(other && other.chapter === current.chapter);
  }

  function removeSlide() {
    if (!confirm('Remove this slide from this lesson?')) return;
    const next = lesson.slides[index + 1] ?? lesson.slides[index - 1];
    changeLesson(prior => ({...prior, slides:prior.slides.filter(slide => slide.id !== current.id)}));
    selectSlide(next.id);
  }

  async function persist(next, message, snapshot) {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const saved = await requestProject({
        method:'PUT',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({project:next, revision:project.revision}),
      });
      setProject(saved);
      if (snapshot && draftRef.current === snapshot) {
        draftRef.current = null;
        setDraft(null);
      }
      setStatus(message);
      return true;
    } catch (problem) {
      setError(problem.message);
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function saveDraft() {
    if (draftRef.current) {
      const snapshot = draftRef.current;
      void persist({...project, lesson:snapshot}, 'Changes saved', snapshot);
    }
  }

  function discardDraft() {
    if (!confirm('Discard unsaved edits to this copy?')) return;
    draftRef.current = null;
    setDraft(null);
    setEditorVersion(value => value + 1);
    setError('');
    if (!project.lesson.slides.some(slide => slide.id === current.id)) selectSlide(project.lesson.slides[0].id);
    setStatus('Unsaved edits discarded');
  }

  function changeMode(id) {
    setMode(id);
    window.history.replaceState(null, '', lessonLink(lessonKey, id, location.hash));
    if (id === 'present') window.scrollTo(0, 0);
  }

  const presenting = mode === 'present';
  return (
    <main className={'app mode-' + mode}>
      {!presenting && <header className="app-header">
        <div className="brand">
          {canEdit && <label className="lesson-picker">
            <span className="screen-reader">Choose lesson</span>
            <select value={lessonKey} onChange={event => {
              if (!draftRef.current || confirm('Switch lessons and discard unsaved edits?')) {
                draftRef.current = null;
                location.href = '?lesson=' + event.target.value;
              }
            }}>
              {lessons.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>}
        </div>
        {canEdit && <nav className="mode-switch" aria-label="Lesson mode">
          {modes.map(([id, label, Icon]) => (
            <button key={id} onClick={() => changeMode(id)} aria-pressed={id === mode}>
              <Icon size={17} aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>}
        {canEdit && <div className="save-area">
          {draft ? <>
            <button className="quiet-button discard-button" onClick={discardDraft} disabled={saving}>Discard</button>
            <button className="solid-button" onClick={saveDraft} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </> : <>
            <span className="local-indicator"><Circle size={8} fill="currentColor" aria-hidden="true" /> Saved</span>
            <button className="icon-control" onClick={refresh} aria-label="Refresh saved copy" title="Refresh saved copy" disabled={saving}><RefreshCw size={17} /></button>
          </>}
        </div>}
      </header>}
      {error && <div className="app-notice problem" role="alert">{error}</div>}
      {status && !error && <span className="screen-reader" role="status"><Check size={14} /> {status}</span>}
      {!current ? (
        <div className="loading">{error ? 'Try reloading the lesson.' : 'Opening the lesson…'}</div>
      ) : (
        <div className="workspace">
          {!presenting && <SlideList lesson={lesson} selectedId={current.id} select={selectSlide} comments={project.comments} />}
          <Deck libraryHref={(!reader || sharedLibrary) ? '?view=lessons&lesson='+lessonKey+'#/'+current.id : undefined} lesson={lesson} selectedId={current.id} selectSlide={selectSlide} mode={mode}
             comments={project.comments} />
          {mode === 'edit' && <Suspense fallback={<aside className="editor-panel">Opening the block editor…</aside>}><LessonEditor
            key={current.id + ':' + editorVersion} lesson={lesson} slide={current}
            setTitle={title => patchSlide({title})} setBlocks={blocks => patchSlide({blocks})}
            addSlide={newSlide} mayMove={mayMove} moveSlide={moveSlide} removeSlide={removeSlide} /></Suspense>}

        </div>
      )}
    </main>
  );
}

async function readSession() {
  const response=await fetch('/api/session',{cache:'no-store'});
  if(!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null;
  const session=await response.json();
  return typeof session.email==='string' ? session : null;
}

function Yardbird({initialSession}) {
  const [session,setSession]=useState(initialSession);
  useEffect(()=>{
    let sequence=0;
    async function check() {
      if(document.hidden) return;
      const current=++sequence;
      try {
        const fresh=await readSession();
        if(current===sequence) setSession(fresh);
      } catch { /* A temporary network interruption does not sign the player out. */ }
    }
    const timer=setInterval(check,60000);
    window.addEventListener('pageshow',check);
    document.addEventListener('visibilitychange',check);
    return ()=>{++sequence;clearInterval(timer);window.removeEventListener('pageshow',check);document.removeEventListener('visibilitychange',check);};
  },[]);
  const canEdit=session?.canEdit===true;
  return <><AccountBar session={session}/>{library?<LessonLibrary canEdit={canEdit}/>:<App key={canEdit?'owner':'reader'} canEdit={canEdit}/>}</>;
}
readSession().catch(()=>null).then(initialSession=>{
  createRoot(document.getElementById('root')).render(<Yardbird initialSession={initialSession}/>);
});
