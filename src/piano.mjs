// Salamander Grand Piano, Alexander Holm (CC BY 3.0). See media/grand-credits.txt.
// One request, one decode. Four-second slots, minor thirds from A2 to C6.
const cache=new Map();
const key='yardbird-guide-voice';
const fallback='Vibes';
export function voice(){
  try{return localStorage.getItem(key)==='Vibes'?'Vibes':localStorage.getItem(key)==='Piano'?'Piano':fallback;}
  catch{return fallback;}
}
export function chooseVoice(v){
  try{localStorage.setItem(key,v);}catch{return;}
  window.dispatchEvent(new Event('yardbird-voice'));
}
const pitches={Vibes:[57,60,64,67,71,74,77,81,84,88],Piano:[45,48,51,54,57,60,63,66,69,72,75,78,81,84]};
// Public lessons may be installed without the private instrument banks.
// Give those readers a short, damped mallet voice with the same pitch slots.
function malletBank(v){
  const sr=24000;
  const bank=new AudioBuffer({sampleRate:sr,numberOfChannels:1,length:4*sr*pitches[v].length});
  const data=bank.getChannelData(0);
  pitches[v].forEach((midi,k)=>{
    const step=2*Math.PI*440*2**((midi-69)/12)/sr;
    for(let i=0;i<4*sr;i++){
      const t=i/sr;
      const amp=.48*Math.min(1,t/.004)*Math.exp(-2.2*t);
      data[4*sr*k+i]=amp*(Math.sin(step*i)+.19*Math.sin(4.01*step*i)*Math.exp(-12*t));
    }
  });
  return bank;
}
let samples;
export async function preloadPiano(v=voice()){
  if(!cache.has(v))cache.set(v,fetch('./media/yardbird-'+(v==='Vibes'?'vibes':'grand')+'.mp3').then(async response=>{
    if(!response.ok) throw new Error('Guide samples are unavailable.');
    const decoder=new OfflineAudioContext(1,1,24000);
    return decoder.decodeAudioData(await response.arrayBuffer());
  }).catch(()=>malletBank(v)));
  const bank=await cache.get(v);
  if(v===voice())samples={bank,v};
  return bank;
}
function base(midi,v){return pitches[v].reduce((best,n,i,a)=>Math.abs(n-midi)<Math.abs(a[best]-midi)?i:best,0);}
function ratio(midi,i,v){return 2**((midi-pitches[v][i])/12);}
export function playPianoNote(ctx,midi,duration,velocity){
  const {v,bank}=samples;const i=base(midi,v), rate=ratio(midi,i,v);
  const source=ctx.createBufferSource(), gain=ctx.createGain(), now=ctx.currentTime;
  const length=Math.min(duration,3.8/rate);
  source.buffer=bank;source.playbackRate.value=rate;
  gain.gain.setValueAtTime(velocity,now);
  gain.gain.setTargetAtTime(0,now+length,.036);
  source.connect(gain).connect(ctx.destination); source.start(now,4*i);
  source.stop(now+Math.min(3.96/rate,length+.19));
  source.onended=()=>{source.disconnect();gain.disconnect();};
  return source;
}
export async function renderPiano(bars,times,rate=24000){
  const v=voice(), bank=await preloadPiano(v), data=bank.getChannelData(0), sr=bank.sampleRate;
  const out=new Float32Array(Math.ceil(times.at(-1)*rate));
  for (const [b,bar] of bars.entries()){
    const unit=(times[b+1]-times[b])/(bar.quarters || 4);
    for(const n of bar.notes){
      if(!Number.isFinite(n.midi))continue;
      const midi=n.midi+(bar.writtenToConcert ?? -9),i=base(midi,v),step=ratio(midi,i,v)*sr/rate;
      const beat=n.swingBeat??n.beat;
      const first=Math.round((times[b]+beat*unit)*rate);
      const len=(v==="Vibes"?.88:1)*(n.swingLength??n.length)*unit*(n.articulation==='staccato'?.48:.93);
      const velocity=n.articulation==='accent'?.97:beat%2===0?.81:.72;
      const count=Math.min(Math.floor(3.96*sr/step),Math.ceil((len+.2)*rate),out.length-first);
      for(let j=Math.max(0,-first);j<count;j++){
        const at=i*4*sr+j*step,k=Math.floor(at),f=at-k;
        const release=j>len*rate?Math.exp(-(j/rate-len)/.039):1;
        const fade=Math.min(1,(count-j)/(rate*.012));
        out[first+j]+=velocity*release*fade*(data[k]+(data[k+1]-data[k])*f);
      }
    }
  }
  let peak=0; for(const x of out) peak=Math.max(peak,Math.abs(x));
  if(peak>.92)for(let k=0;k<out.length;k++)out[k]*=.92/peak;
  return out;
}
