import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque';
import 'reveal.js/reveal.css';
import '../../src/style.css';
import {pauseLessonAudio} from '../../src/transport.js';
import {Deck} from '../../src/Deck.jsx';
import '../../src/dark-mode.css';

document.addEventListener('yardbird-pause',()=>pauseLessonAudio());
const root=createRoot(document.getElementById('root'));
let lesson;
fetch('./lesson.json').then(response=>{
  if(!response.ok)throw Error('Missing lesson');
  return response.json();
}).then(project=>{
  lesson=project.lesson;
  root.render(<PublicLesson/>);
}).catch(()=>root.render(<p>Couldn’t open this lesson. <a href="../">Return to Yardbird</a></p>));
function locationSlide() {
  const id = location.hash.slice(2);
  return lesson.slides.find(slide => slide.id === id)?.id ?? lesson.slides[0].id;
}
function PublicLesson() {
  const [selected, setSelected] = useState(locationSlide);
  useEffect(() => {
    const navigate = () => setSelected(locationSlide());
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  function select(id) {
    setSelected(id);
    history.replaceState(null, '', '#/' + id);
  }
  return <main className="app mode-present"><div className="workspace">
    <Deck lesson={lesson} selectedId={selected} selectSlide={select} mode="present" comments={[]}
      autoTour={window.self === window.top}/>
  </div></main>;
}
