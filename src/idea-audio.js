import {playedBeat, playedLength} from './practice-ideas.mjs';
const sampleRate = 24000;
const frequency = midi => 440 * 2 ** ((midi-69)/12);

export async function renderIdeaAudio(bars, bpm, withGuide, load, study) {
  const beat = 60/bpm;
  const length = bars.length*4*beat;
  const ctx = new OfflineAudioContext(2,Math.ceil(length*sampleRate),sampleRate);
  function reed(time,duration,midi,articulation) {
    const source = ctx.createOscillator();
    const envelope = ctx.createGain();
    source.setPeriodicWave(reedWave);
    source.frequency.value = frequency(midi);
    const peak=articulation==='accent'?.28:.21;
    if (articulation==='staccato') duration*=.52;
    const attack = Math.min(duration*.25,.035);
    envelope.gain.setValueAtTime(.0001,time);
    envelope.gain.linearRampToValueAtTime(peak,time+attack);
    envelope.gain.linearRampToValueAtTime(.17,time+duration*.85);
    envelope.gain.exponentialRampToValueAtTime(.0001,time+duration);
    source.connect(envelope).connect(ctx.destination);
    source.start(time);source.stop(time+duration);
  }
  const harmonics = new Float32Array([0,1,.48,.29,.12,.19,.12,.08,.04]);
  const reedWave = ctx.createPeriodicWave(new Float32Array(harmonics.length),harmonics);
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
    if (withGuide) notes.forEach(note=>{
      const at = start+playedBeat(note)*beat;
      reed(at,playedLength(note)*beat*.96,note.midi-9,note.articulation);
    });
  });
  return ctx.startRendering();
}
