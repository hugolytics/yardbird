import {renderPiano} from './piano.mjs';
import {makeCycle,getContext,tonePlayer} from './loop-buffer.mjs';

let engine;
export function clockContext(){
  engine??=getContext();
  if(engine.state==='suspended')void engine.resume();
  return engine;
}

const players=new WeakMap();
export const playerFor=el=>players.get(el)??el;

// Keep the media element for streaming. On selection, let the audio thread
// repeat a decoded region. Only the screen position depends on UI events.
export function mountClock(el,report){
  const emit=type=>el.dispatchEvent(new Event(type));
  let context,bus,buffer,loading,controller,range,voice,token=0,playing=false,cursor=0,refresh;
  let layer,mode='Band',notes,loadingNotes;
  let solo=false,bandCursor=0,soloCursor=0;
  function clearLayer(){
    layer=notes=loadingNotes=null;
    mode='Band';delete el.dataset.layer;
  }
  async function prepareLayer(track){
    const sampleRate=track.sampleRate;
    const {bars,times,trade}=layer;
    const slices=times.slice(1).map((_,i)=>trade && i%8>=4 ? {notes:[]} : bars[i%bars.length]);
    const samples=await renderPiano(slices,times,sampleRate);
    const output=context.createBuffer(1,track.length,sampleRate);
    output.copyToChannel(samples.subarray(0,track.length),0);
    return output;
  }
  function gains(){
    if(!voice)return;
    const on=!!voice.part && voice.guideFor===layer && mode!=='Band';
    el.dataset.layer=on || solo ? 'on':'off';
    const t=context.currentTime;
    voice.main.gain.setTargetAtTime(on ? (mode==='Notes'?0:.55):1,t,.009);
    if(voice.keys)voice.keys.gain.setTargetAtTime(on ? .88:0,t,.009);
  }
  let decoded=false,disposed=false,speed=1;
  function retire(){
    if(!voice)return;
    const {gain,source,part,main,keys}=voice;
    source.onstop=()=>{};
    const now=context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0,now,.002);
    source.stop(now+.014);part?.stop(now+.014);
    setTimeout(()=>{source.dispose();part?.dispose();main.disconnect();keys?.disconnect();gain.disconnect();},120);
    delete el.dataset.layer;voice=null;
  }
  function stop(){
    ++token;clearInterval(refresh);retire();
    playing=false;
  }
  function position(){
    // A replacement may still be decoding or preparing the selected bars.
    // Report the requested position immediately so the range input's
    // change event cannot seek back to the retiring source.
    if(!voice || voice.generation!==token)return cursor;
    const seconds=Math.max(0,context.currentTime-voice.begins)+voice.offset;
    const bounds=voice.bounds;
    return bounds ? bounds.start+(seconds%voice.period)/voice.period*(bounds.end-bounds.start) :
      Math.min(buffer.duration,seconds);
  }
  function decode(){
    if(loading)return loading;
    controller=new AbortController();
    const url=el.src, signal=controller.signal;
    const fetchBytes=async suffix=>{
      const response=await fetch(url+suffix,{signal});
      if(!response.ok)throw Error('Cannot open this recording.');
      return response.arrayBuffer();
    };
    const decoder=new OfflineAudioContext(2,1,32000);
    loading=fetchBytes('').then(async data=>{
      try{return await decoder.decodeAudioData(data);}
      catch(error){
        if(!url.endsWith('.m4a') || signal.aborted)throw error;
        // Some WebKit builds play AAC but cannot decode it for an exact loop.
        // Reassemble the lossless sidecar before decoding. No audio edits.
        const chunks=await Promise.all(['.flac.0','.flac.1'].map(fetchBytes));
        return decoder.decodeAudioData(await new Blob(chunks).arrayBuffer());
      }
    }).catch(error=>{if(!signal.aborted)loading=null;throw error;});
    return loading;
  }
  async function render(my){
    const prepare=track=>range ? makeCycle(context,track,range.start,range.end,speed) : track;
    const guideFor=layer;
    const [cycle,guide]=await Promise.all([prepare(buffer),!solo && notes ? prepare(notes) : null]);
    if(my!==token || disposed)return;
    const main=context.createGain();
    const keys=guide && context.createGain();
    if(my!==token || disposed)return;
    const gain=context.createGain();
    let offset=cursor;
    if(range){
      const {start,end}=range;
      offset=cursor>=start && cursor<end?(cursor-start)/(end-start)*cycle.duration:0;
    }
    main.connect(gain);keys?.connect(gain);
    const part=guide && tonePlayer(context,guide,!!range,keys,()=>{});
    const source=tonePlayer(context,cycle,!!range,main,()=>{
      if(source!==voice?.source)return;
      cursor=buffer.duration;voice=null;stop();emit('pause');emit('ended');
      source.dispose();part?.dispose();main.disconnect();keys?.disconnect();gain.disconnect();
    });
    retire();
    gain.connect(bus);
    const begins=context.currentTime+.006;
    gain.gain.setValueAtTime(0,begins);
    gain.gain.linearRampToValueAtTime(1,begins+.003);
    voice={generation:my,source,guideFor,main,part,keys,gain,begins,offset,period:cycle.duration,bounds:range};
    main.gain.value=guide && mode!=='Band' ? (mode==='Notes'?0:.55):1;
    if(keys)keys.gain.value=mode!=='Band'?.88:0;
    gains();
    part?.start(begins,offset);
    source.start(begins,offset);
    emit('playing');emit('timeupdate');
  }
  async function run(){
    context=clockContext();
    if(!bus){bus=context.createGain();bus.connect(context.rawContext.destination);}
    bus.gain.value=el.muted?0:el.volume;
    const my=++token;
    if(!playing){playing=true;emit('play');}
    try {
      if(solo && !buffer){
        const data=await (loadingNotes??=prepareLayer({sampleRate:24000,length:Math.ceil(layer.times.at(-1)*24000)}));
        if(my!==token || disposed)return;
        buffer=data;
      }
      const track=buffer??await decode();
      if(my!==token || disposed)return;
      buffer=track;
      if(!solo && layer && mode!=='Band' && !notes){
        const preparing=layer;
        const part=await (loadingNotes??=prepareLayer(track));
        if(my!==token || disposed)return;
        if(preparing===layer)notes=part;
      }
      await render(my);
      if(my!==token || disposed)return;
      clearInterval(refresh);refresh=setInterval(()=>emit('timeupdate'),75);
    }catch(e){
      if(my!==token || disposed)return;
      loading=null;loadingNotes=null;stop();if(!buffer)decoded=false;emit('pause');report(e.message||'Cannot play this range.');
    }
  }
  function native(){
    const resume=playing;
    stop();decoded=false;
    if(el.readyState>=1)el.currentTime=cursor;
    if(resume)void el.play().catch(()=>report('Tap play to resume.'));
  }
  // Unmapped scores have their own time origin. Park the streaming
  // position, and keep the two cursors separate until the take changes.
  function leaveSolo(resume){
    soloCursor=clock.currentTime;
    stop();solo=false;decoded=false;buffer=null;loadingNotes=null;
    cursor=bandCursor;range=null;
    if(el.readyState>=1)el.currentTime=cursor;
    emit('durationchange');emit('timeupdate');
    if(resume)return el.play();
    emit('pause');
  }
  const clock={
    get dataset(){return el.dataset;},get readyState(){return solo ? 4 : el.readyState;},
    get duration(){return solo ? layer.times.at(-1) : el.duration;},get src(){return el.src;},
    get ended(){return decoded ? !playing && cursor>=buffer?.duration : el.ended;},
    get seeking(){return !decoded && el.seeking;},
    get paused(){return decoded ? !playing : el.paused;},
    get currentTime(){return decoded ? position() : el.currentTime;},
    get playbackRate(){return speed;},
    get muted(){return el.muted;},get volume(){return el.volume;},
    get region(){return range;},
    set muted(v){el.muted=v;if(bus)bus.gain.setTargetAtTime(v?0:el.volume,context.currentTime,.004);},
    set src(url){
      solo=false;soloCursor=bandCursor=0;clearLayer();stop();controller?.abort();buffer=null;loading=null;range=null;decoded=false;
      cursor=0;el.src=url;
    },
    set playbackRate(v){
      if(speed===v && el.playbackRate===v)return;
      cursor=clock.currentTime;speed=v;el.playbackRate=v;
      if(decoded && !range && v!==1 && !solo)native();
      else if(playing)void run();
    },
    set currentTime(t){
      if(!decoded){el.currentTime=t;return;}
      if(!Number.isFinite(t))return;
      cursor=t;emit('seeking');
      if(playing)void run();
      emit('seeked');emit('timeupdate');
    },
    load:()=>el.load(),
    addEventListener:(...args)=>el.addEventListener(...args),
    removeEventListener:(...args)=>el.removeEventListener(...args),
    dispatchEvent:e=>el.dispatchEvent(e),
    play(){
      if(!decoded && mode!=='Band' && layer){
        cursor=el.currentTime;
        decoded=true;
      }
      if(!decoded)return el.play();
      if(playing)return Promise.resolve();
      if(clock.ended)cursor=range?.start??0;
      if(!range && layer && mode!=='Band' && (cursor<layer.times[0] || cursor>=layer.times.at(-1)))cursor=layer.times[0];
      return run();
    },
    pause(){
      if(!decoded)return el.pause();
      if(!playing)return;
      cursor=position();stop();emit('pause');emit('timeupdate');
    },
    setGuide(data){
      if(layer===data)return;
      if(solo)leaveSolo(false);
      soloCursor=0;
      clearLayer();layer=data;
      gains();
    },
    async mix(next){
      if(!layer)return;
      mode=next;
      const active=!clock.paused;
      if(layer.independent){
        if(next==='Band')return solo ? leaveSolo(active) : undefined;
        if(solo)return;
        bandCursor=clock.currentTime;
        el.pause();stop();decoded=solo=true;buffer=null;
        range=null;cursor=soloCursor;
        emit('durationchange');emit('timeupdate');
        if(active)await run();
        return;
      }
      const inPhrase=range || (clock.currentTime>=layer.times[0] && clock.currentTime<layer.times.at(-1));
      if(next==='Band' || !active || (voice?.part && voice.guideFor===layer && inPhrase)){
        gains();
        return;
      }
      // When the band is already playing, prepare the score without stopping
      // the stream. Start the new player pair at its current source position.
      context=clockContext();
      const request=layer;
      const prior=token;
      const track=buffer??await decode();
      if(disposed || request!==layer || prior!==token || mode!==next)return;
      const part=await (loadingNotes??=prepareLayer(track));
      if(disposed || request!==layer || prior!==token || mode!==next)return;
      if(clock.paused)return;
      buffer=track;notes=part;cursor=clock.currentTime;
      if(!range && (cursor<layer.times[0] || cursor>=layer.times.at(-1)))cursor=layer.times[0];
      if(!decoded){el.pause();decoded=true;}
      await run();
    },
    select(start,end){
      const next=end>start ? {start,end}:null;
      if(range?.start===next?.start && range?.end===next?.end)return;
      const resume=!clock.paused;
      cursor=clock.currentTime;
      range=next;
      if(next){
        if(!decoded){el.pause();decoded=true;}
        if(cursor<start || cursor>=end)cursor=start;
      }else if(speed!==1 && !solo){native();return;}
      if(resume)void run();
      emit('timeupdate');
    },
    dispose(){
      clearLayer();disposed=true;stop();el.pause();controller?.abort();
      bus?.disconnect();buffer=null;loading=null;players.delete(el);
    }
  };
  players.set(el,clock);
  return clock;
}
