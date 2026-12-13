import {renderPiano} from './piano.mjs';
import {playedBeat, playedLength} from './practice-ideas.mjs';
const sampleRate = 24000;
const frequency = midi => 440 * 2 ** ((midi-69)/12);

export async function renderIdeaAudio(bars, bpm, withGuide, load, study) {
  const beat = 60/bpm;
  const length = bars.length*4*beat;
  const ctx = new OfflineAudioContext(2,Math.ceil(length*sampleRate),sampleRate);
  if(withGuide){
    const piano=await renderPiano(bars,Array.from({length:bars.length+1},(_,i)=>i*beat*4),sampleRate);
    const track=ctx.createBuffer(1,piano.length,sampleRate);
    track.copyToChannel(piano,0);
    const keys=ctx.createBufferSource();
    keys.buffer=track;keys.connect(ctx.destination);keys.start();
  }
  const tempos = [60,72,80,84,96,120];
  const nearest = tempos.reduce((a,b)=>Math.abs(a-bpm)<=Math.abs(b-bpm)?a:b);
  const slot = tempo => Math.round(240/tempo*sampleRate)/sampleRate;
  const offset = tempos.slice(0,tempos.indexOf(nearest)).reduce((sum,tempo)=>sum+2*slot(tempo),0);
  const recordings = await Promise.all(bars.map(({chord})=>{
    if (study) return null;
    const quality = chord.suffix === '6' ? 'six' : chord.suffix === 'm' ? 'minor' : 'dom';
    const root = (chord.chordRoot.midi-9)%12;
    const family=chord.groove==='latin'?'montuno':'shuffle';
    return load('media/suno-'+family+'-'+quality+'-'+root+'.mp3');
  }));
  function recordedBar(buffer,start,side) {
    const sourceTime = offset+side*slot(nearest);
    if (nearest === bpm) {
      const player = ctx.createBufferSource();
      player.buffer = buffer;
      player.connect(ctx.destination);
      player.start(start,sourceTime,4*beat);
      return;
    }
    // Preserve pitch at custom author-entered tempos using overlapping recorded grains.
    const hop = .045;
    for (let t=0;t<4*beat;t+=hop) {
      const duration = Math.min(hop*2,4*beat-t);
      const event = ctx.createBufferSource();
      const gain = ctx.createGain();
      event.buffer = buffer;
      gain.gain.setValueAtTime(0,start+t);
      gain.gain.linearRampToValueAtTime(1,start+t+duration/2);
      gain.gain.linearRampToValueAtTime(0,start+t+duration);
      event.connect(gain).connect(ctx.destination);
      event.start(start+t,sourceTime+Math.min(t*bpm/nearest,slot(nearest)-duration),duration);
    }
  }
  if (study?.file) {
    const source = ctx.createBufferSource();
    source.buffer = await load(study.file);
    source.connect(ctx.destination);
    source.start(0,study.offset,length);
  }
  bars.forEach(({chord,notes},i)=>{
    const start = i*4*beat;
    if (!study) recordedBar(recordings[i],start,i%2);
  });
  return ctx.startRendering();
}
