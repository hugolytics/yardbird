import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque';
import 'reveal.js/reveal.css';
import '../../src/style.css';
import {Deck} from '../../src/Deck.jsx';
import project from '../../examples/side-door/lesson.json';

const {lesson} = project;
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
createRoot(document.getElementById('root')).render(<PublicLesson/>);
