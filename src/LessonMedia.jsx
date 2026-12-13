import {mountClock} from './loop-clock.mjs';
import {SongInfo} from './SongInfo.jsx';
import {PlaybackLine} from './PlaybackLine.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {PracticePlay} from './PracticePlay.jsx';
import { Play } from 'lucide-react';
import { embedLink, localMedia } from './model.mjs';
import { formatTime } from './Practice.jsx';
import { interruptTransport, pauseLessonAudio } from './transport.js';

import {MediaDialog} from './MediaDialog.jsx';

export function SunoPlayer({props}) {
  const embed = embedLink(props.embed, 'suno');
  const file = localMedia(props.file);
  const original = props.original && embedLink('https://suno.com/embed/'+props.original.id,'suno');
  const [short,setShort]=useState(false);
  useEffect(()=>setShort(false),[embed]);
  const localPlayer=useRef(null);
  const [playError,setPlayError]=useState('');
  if(file)return <div className="local-recording"><PracticePlay audioRef={localPlayer} label={'Play '+props.label}
    onStart={()=>localPlayer.current.play().catch(()=>setPlayError('Tap Play to try again.'))}/><PlaybackLine audioRef={localPlayer} title={props.label}/><audio ref={localPlayer} hidden data-lesson-audio src={file} preload="metadata" aria-label={props.label}
    onPlay={e=>{interruptTransport();pauseLessonAudio(e.currentTarget);}}/>{playError && <p role="status">{playError}</p>}</div>;
  if(!embed)return null;
  return <div className="suno-media">
    <iframe className="suno-player" title={'Suno · '+props.label} src={short && original ? original : embed}
      allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin"/>
    {original && <button className="media-button" aria-pressed={short} onClick={()=>setShort(v=>!v)}>
      {short?'Return to extended take':'Hear original · '+formatTime(props.original.seconds,0)}</button>}
  </div>;
}

function PhrasePlayer({src,start,end,label}) {
  const ref=useRef(null);
  const [loop,setLoop]=useState(false);
  const [error,setError]=useState('');
  const bind=React.useCallback(el=>{
    if(el)ref.current=mountClock(el,()=>{
      ref.current?.select(null,null);
      setLoop(false);
      setError('This preview cannot repeat here. You can still play it once.');
    });
    else{ref.current?.dispose();ref.current=null;}
  },[]);
  const play=()=>void ref.current.play().catch(()=>setError('Tap Play to try again.'));
  function toggle(){
    const a=ref.current;
    a.select(loop?null:start,loop?null:end);
    if(!loop){a.currentTime=start;play();}
    setLoop(!loop);
  }
  return <div className="source-preview">
    <PracticePlay audioRef={ref} label={'Play '+label} onStart={play}/>
    <PlaybackLine audioRef={ref} title={label} windowStart={loop?start:0} windowEnd={loop?end:undefined}/>
    <audio ref={bind} data-lesson-audio src={src} hidden preload="metadata" aria-label={label}
      onPlay={event=>{interruptTransport();pauseLessonAudio(event.currentTarget);}}/>
    <button className="media-button" aria-pressed={loop} onClick={toggle}>{loop?'Release loop':'Loop the piano phrase'}</button>
    {error && <p role="status">{error}</p>}
  </div>;
}

export function SourcePreview({props}) {
  const [error,setError]=useState('');
  const start=props.previewStart || 0;
  const end=props.previewEnd;
  const src=localMedia(props.file) || (/^https:\/\/audio-ssl\.itunes\.apple\.com\//.test(props.previewUrl || '') ? props.previewUrl : null);
  if (!src) return null;
  if(end>start)return <PhrasePlayer key={src} src={src} start={start} end={end} label={props.label}/>;
  return <div className="source-preview">
    <audio controls preload="metadata" data-lesson-audio src={src} aria-label={props.label}
      onPlay={event=>{interruptTransport();pauseLessonAudio(event.currentTarget);}}
      onError={()=>setError('The recording could not load. Check your connection and retry.')} />
    {error && <p role="status">{error}</p>}
  </div>;
}

export function TakeComparison({tracks,notes}) {
  const [picked,setPicked] = useState(tracks[0].id);
  const [message,setMessage] = useState('');
  const audio = useRef(null);
  const current = tracks.find(track=>track.id===picked) ?? tracks[0];
  function choose(track) {
    const player=audio.current;
    const source=localMedia(track.props.file);
    if (!player || !source) return;
    // Commit the source before playing inside the same touch event on iPad.
    if (track.id!==current.id) flushSync(()=>setPicked(track.id));
    else player.currentTime=0;
    setMessage('');
    void player.play().catch(error=>{
      if(error.name!=='AbortError') setMessage('Tap the audio player to start this take.');
    });
  }
  return <div className="lesson-media opening-compare">
    <div className="take-choices" role="group" aria-label="Opening recordings">
      {tracks.map(t=><button key={t.id} aria-pressed={t.id===current.id} onClick={()=>choose(t)}>{t.props.label}</button>)}
    </div>
    <p className="media-cue">{current.props.cue}</p>
    <audio ref={audio} src={localMedia(current.props.file)} data-lesson-audio controls preload="metadata"
      aria-label={current.props.label} onPlay={({currentTarget})=>{interruptTransport();pauseLessonAudio(currentTarget);}}
      onError={()=>setMessage('This recording could not be opened.')} />
    {localMedia(notes) && <MediaDialog label="All eight takes and listening checks"><iframe title="Opening take comparisons" src={localMedia(notes)}/></MediaDialog>}
    {message && <p role="status">{message}</p>}
  </div>;
}

export function LessonTrack({props, active}) {
  const {file, label, cue, startAt, stopAt} = props;
  const src = localMedia(file);
  const embed = embedLink(props.embed, 'suno');
  const audio = useRef(null);
  const excerpt = useRef(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!active) audio.current?.pause();
  }, [active]);
  function playExcerpt() {
    const current = audio.current;
    if (!current) return;
    excerpt.current = true;
    setError('');
    current.currentTime = startAt;
    void current.play().catch(() => setError('Tap the audio player to start playback.'));
  }
  return <div className="lesson-media">
    {(!active || (embed && !localMedia(file))) && <SongInfo name={label}/>}
    {cue && <p className="media-cue">{cue}</p>}
    {active && embed && <SunoPlayer props={props} />}
    {active && !embed && <div className="local-recording"><PracticePlay audioRef={audio} label={'Play '+label}
      onStart={()=>{const a=audio.current;if(startAt>0 && (a.currentTime<startAt || (stopAt>startAt && a.currentTime>=stopAt)))playExcerpt();else void a.play().catch(()=>setError('Tap Play to try again.'));}}/><PlaybackLine audioRef={audio} title={label}/><audio ref={audio} data-lesson-audio hidden preload="metadata" src={src}
      aria-label={label}
      onPlay={event => {
        interruptTransport();
        pauseLessonAudio(event.currentTarget);
      }}
      onTimeUpdate={event => {
        if (excerpt.current && stopAt > startAt && event.currentTarget.currentTime >= stopAt) {
          excerpt.current = false;
          event.currentTarget.pause();
        }
      }}
      onError={() => setError('The local audio could not be loaded.')} /></div>}
    {!embed && startAt > 0 && <button className="media-button" disabled={!active} onClick={playExcerpt}>
      <Play size={18} aria-hidden="true" /> Play excerpt at {formatTime(startAt, 2)}
    </button>}
    {error && <p role="alert" className="error">{error}</p>}
  </div>;
}

export function LessonVideo({props, active}) {
  const source = embedLink(props.url, 'youtube');
  return <div className="lesson-media lesson-video">
    <SongInfo name={props.label}/>
    <p className="media-cue">{props.cue}</p>
    {active && source && <iframe title={props.label} src={source}
      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
  </div>;
}
