import React from 'react';
import {Play} from 'lucide-react';
import './lesson-cover.css';

const images = import.meta.glob('./assets/covers/*.webp', {eager:true, import:'default'});
const coverImage = id => images['./assets/covers/'+id+'.webp'];
export const lessonCovers = {
  'blue-bossa-pocket': {title:'Blue Bossa', subtitle:'The pickup and the return', image:coverImage('blue-bossa'), ink:'#081d32', paper:'#9acbdd', listen:'Hear Kenny Dorham'},
  'blues-news': {title:'Blues News', subtitle:'From the quick change to your own chorus', image:coverImage('blues-news'), ink:'#30170f', paper:'#f8936d', listen:'Hear the opening riff'},
  'montuno-swing': {title:'Find the Pocket', subtitle:'Montuno rhythm, clave and the horn section', image:coverImage('montuno'), ink:'#211e12', paper:'#edc956', listen:'Hear the montuno'},
  'montuno-solo': {title:'Take a Solo', subtitle:'Montuno lines for flute and saxophone', image:coverImage('montuno-solo'), ink:'#102c2b', paper:'#8cc8bc', listen:'Hear Fundora’s flute'},
  'architect-of-extensions': {title:'Architect of Extensions', subtitle:'Mobley’s bossa, Peterson’s pedal and Mintzer’s shuffle', image:coverImage('architect-of-extensions'), ink:'#302033', paper:'#cbaac5', listen:'Hear the four-note motif'}
};

export function LessonCover({cover,open}) {
  return <div className="lesson-sleeve" style={{'--sleeve-ink':cover.ink,'--sleeve-paper':cover.paper}}>
    <div className="sleeve-photo">{cover.image && <img src={cover.image} alt="" draggable="false" />}</div>
    <div className="sleeve-type">
      <h1>{cover.title}</h1>
      <p>{cover.subtitle}</p>
      <button onClick={open}><Play size={18} fill="currentColor" aria-hidden="true"/>{cover.listen}</button>
    </div>
  </div>;
}
