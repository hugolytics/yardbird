import {locate} from './follow.mjs';
import {practiceIdea,changesChord} from './practice-ideas.mjs';
import {studyBars, studyFile, studyKey} from './study.mjs';

const names=['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const mod=n=>(n%12+12)%12;
export const shifts=Array.from({length:12},(_,i)=>i-5);
export const scaleFile=(harmony,cadence,key)=>'media/scale-room-'+harmony.replace('montuno-','')+'-'+(cadence?'change':'hold')+'-'+key+'.mp3';
function chordNames(bars,offset) {
  return bars.map(({chord})=>{
    if(offset) return names[mod(chord.chordRoot.midi+offset)]+chord.suffix;
    const {letter,alter}=chord.chordRoot;
    return letter+(alter>0?'♯'.repeat(alter):'♭'.repeat(-alter))+chord.suffix;
  }).join(' | ');
}
export function sourceCycleTime(band,time) {
  if (band.timeline) return locate(band,time)?.at ?? Infinity;
  const origin=band.cycleOrigin ?? 0;
  if (!band.cycleSeconds || time<origin) return time;
  if (band.formEnd && time>=band.formEnd) return Infinity;
  return origin+(time-origin)%band.cycleSeconds;
}
export function transposeChord(symbol,shift) {
  if(!shift) return symbol;
  const match=/^([A-G])([♯♭#b]?)(.*)$/.exec(symbol);
  return names[mod('C D EF G A B'.indexOf(match[1])+({'♯':1,'#':1,'♭':-1,'b':-1,'':0}[match[2]])+shift)]+match[3];
}
const intervals=['-P4','-M3','-A2','-M2','-A1','','m2','M2','m3','d4','P4','d5'];
function keyedFile(file,key) {
  return key ? file.replace(/\.mp3$/,'-key-'+key+'.mp3') : file;
}
function repertoireBand(lesson,spine,slide,block,key,setting) {
  const part=block?.props ?? {};
  const raw=spine.shuffle && slide.rawTake;
  if(raw) return {...spine.rawTake,start:slide.audioCue?.start??0,end:slide.audioCue?.end,group:slide.chapter,kind:'recording',rate:1,
    range:slide.audioCue?.label ?? 'Opening',blockId:block?.id};
  const sourceTempo=spine.tempo;
  const tempo=setting.group===slide.chapter && spine.tempos.includes(setting.tempo) ? setting.tempo : sourceTempo;
  const keyName=n=>'Alto '+names[mod(spine.concertRoot+9+n)]+' · Concert '+names[mod(spine.concertRoot+n)];
  const base={group:slide.chapter,kind:'repertoire',blockId:block?.id,key,tempo,tempos:spine.tempos,
    rate:tempo/sourceTempo,keys:shifts.map(n=>[n,keyName(n)]),keyName:keyName(key),transpose:intervals[key+5],
    repeatBacking:spine.shuffle,recordedScore:spine.recordedScore,file:keyedFile(spine.file,key),guide:!slide.backingOnly && spine.guide && keyedFile(spine.guide,key),label:spine.label,startWithGuide:spine.startWithGuide};
  if(block?.type==='idea') {
    const bars=practiceIdea(part.harmony,part.pattern,key);
    const change=changesChord(part.pattern);
    const harmony=part.harmony.replace('blues-','');
    return {...base,kind:'scale',guide:null,bars,file:'media/blues-room-'+harmony+'-'+(change?'change':'hold')+'-'+key+'.mp3',
      start:0,end:bars.length*240/sourceTempo,range:bars.length===1?'Bar 1':'Bars 1–'+bars.length,
      chords:'Alto '+chordNames(bars,0)+' · Concert '+chordNames(bars,-9)};
  }
  if (spine.shuffle && block?.type==='study') {
    const study=lesson.studies[part.piece], bars=studyBars(study,part.part,key);
    const unit=240/sourceTempo, start=spine.downbeat+study.parts[part.part].start*unit;
    return {...base,kind:'form-study',bars,guide:null,start,end:start+bars.length*unit,
      cycleSeconds:spine.chart.length*unit,cycleOrigin:spine.downbeat,formEnd:lesson.measures.at(-1).end+7*spine.chart.length*unit,
      range:'Written chorus',chords:'Alto '+chordNames(bars,0)+' · Concert '+chordNames(bars,-9)};
  }
  const cue=slide.audioCue;
  const from=part.from ?? cue?.from ?? 1, to=part.to ?? cue?.to ?? 12;
  let chart=spine.chart.slice(Math.max(0,from-1),to);
  if (spine.recordedScore) {
    const firstDownbeat=spine.downbeat-spine.recordedScore.bandOffset;
    const index=Math.max(0,Math.round(((cue?.start ?? firstDownbeat)-firstDownbeat)*sourceTempo/240));
    chart=Array.from({length:Math.min(to-from+1,spine.chart.length)},(_,i)=>spine.chart[(i+index)%spine.chart.length]);
  }
  const symbols=n=>chart.map(bar=>bar.split(' ').map(c=>transposeChord(c,n)).join(' / ')).join(' | ');
  const start=cue?.start ?? spine.downbeat+(from-1)*240/sourceTempo;
  const end=cue?.end ?? spine.downbeat+to*240/sourceTempo;
  return {...base,kind:spine.shuffle?'chorus':'repertoire',chords:'Alto '+symbols(key)+' · Concert '+symbols(key-9),
    start,end,range:cue?.label ?? 'Bars '+from+'–'+to,
    playingAt:spine.shuffle ? time=>time<2.5?'Count in':time>=242.5?'Ending':'Bar '+(Math.floor((time-2.5)/2.5)%12+1)+' · chorus '+(Math.floor((time-2.5)/30)+1) : undefined};
}
export function spineBand(lesson,column,slide,key,setting) {
  if (slide.streamRoom || slide.scoreOnly) return null;
  const group=slide.practiceRoom ?? slide.chapter ?? column.key;
  if (slide.practiceAudio) return {kind:'recording',group,rate:1,...slide.practiceAudio};
  const form=lesson.spineBands?.[group];
  if (form?.recordings?.length) {
    const recordings=form.recordings;
    const take=recordings.find(r=>r.file===setting.recording) ?? recordings[0];
    return {group,kind:'charted-take',rate:1,keyName:form.keyName,chords:form.chords,
      ...take,label:form.label+' · '+take.label,recordings,start:take.barTimes[0],
      end:take.barTimes.at(-1),range:'Opening chorus',chartPage:slide.blocks.some(b=>b.type==='keyWarmup')};
  }
  if (slide.sharedBacking) return null;
  if (slide.warmupAudio) return {kind:'recording',group,rate:1,...slide.warmupAudio};
  if (slide.warmupFor) {
    const target=lesson.slides.find(s=>s.id===slide.warmupFor);
    if (!target || target.warmupFor) return null;
    const band=spineBand(lesson,column,target,key,setting);
    if (!band) return null;
    const cue=slide.audioCue;
    const speed=band.kind==='workshop' ? band.scale : 1;
    const duration=band.kind==='study' ? (band.cycleSeconds ?? lesson.studies[target.blocks.find(b=>b.type==='study').props.piece].chart.length*240/band.tempo) : null;
    const warmup=slide.blocks.find(b=>b.type==='keyWarmup')?.props;
    const shift=band.keys ? key : 0;
    const concert=warmup?.changes.split('|').map(bar=>bar.trim().split(/\s+/)
      .map(symbol=>transposeChord(symbol,shift-9).replace('bass',' bass')).join(' / ')).join(' | ');
    let barTimes=slide.chartTimes;
    if (warmup && band.kind==='workshop' && cue?.fromBar && cue?.toBar) {
      const phrase=lesson.measures.slice(cue.fromBar-1,cue.toBar);
      barTimes=[...phrase.map(m=>m.start/speed),phrase.at(-1).end/speed];
    } else if (warmup && band.kind==='study') {
      barTimes=warmup.changes.split('|').map((_,i)=>i*240/band.tempo);
      barTimes.push(barTimes.length*240/band.tempo);
    }
    return {...band,barTimes,wholeLabel:'Whole form',guide:null,bars:null,recordedScore:null,startWithGuide:false,
      chords:concert ? 'Concert '+concert : band.chords,
      start:cue ? cue.start/speed : barTimes?.[0] ?? (duration ? 0 : band.start),
      end:cue ? cue.end/speed : barTimes?.at(-1) ?? duration ?? band.end,range:cue?.label ?? (duration ? 'Whole form' : band.range)};
  }
  const spine=lesson.spineBands?.[group];
  const pair=lesson.recordingPairs?.[slide.recordingPair];
  if (pair) return {...pair,group:slide.recordingPair,kind:'repertoire',rate:1,
    start:slide.audioCue.start,end:slide.audioCue.end,range:slide.audioCue.label};
  // The original call-and-response format prints only the call. Keep the
  // answer in the transport and loop, but leave that space to the player.
  if (!spine && lesson.tracks?.backing && lesson.musicXml && !lesson.practiceKeys) {
    const practice=slide.blocks.find(b=>b.type==='practice');
    const {from,to}=practice?.props ?? {};
    const calls=practice && lesson.measures?.filter(m=>m.number>=from && m.number<=to);
    if(calls?.length && calls.every(m=>m.start<m.answer && m.answer<m.end)){
      const start=calls[0].start,end=calls.at(-1).end;
      const recordedScore={score:lesson.musicXml,straight:true,end,
        bars:calls.map(m=>[m.number,m.start,4]),answers:Object.fromEntries(calls.map(m=>[m.number,m.answer]))};
      return {group,kind:'recording',rate:1,tempo:lesson.bpm,blockId:practice.id,
        label:lesson.tune,file:lesson.tracks.backing,recordedScore,
        start,end,cueWhilePaused:true,range:'Calls '+from+'–'+to,
        playingAt:t=>{const m=calls.find(m=>m.start<=t && t<m.end);
          return m ? (t<m.answer?'Listen':'Your turn')+' · '+m.number : '';}};
    }
  }
  if (!spine) return null;
  const block=slide.blocks.find(b=>['study','idea','practice','track'].includes(b.type));
  if (slide.listenToSource && block?.type==='track' && block.props.file) return null;
  if(spine.concertRoot!=null)return repertoireBand(lesson,spine,slide,block,key,setting);
  const p=block?.props;
  const tempoFor=(base,options)=>setting.group===group && options.includes(setting.tempo) ? setting.tempo : base;
  const base={group,blockId:block?.id,label:spine.label,key};
  const fixedStudy=block?.type==='study' && lesson.studies[p.piece];
  if (fixedStudy?.fixedBacking) {
    const bars=studyBars(fixedStudy,p.part,0);
    if(fixedStudy.guideTimes && fixedStudy.guideTimes.length===bars.length+1){
      const times=fixedStudy.guideTimes;
      return {...base,kind:'fixed-study',file:spine.file,guideTimes:times,rate:1,bars,tempo:fixedStudy.bpm,
        timeline:fixedStudy.timeline,
        playingAt:fixedStudy.timeline ? t=>{const x=locate(fixedStudy,t);return x ? 'Bar '+(x.n+1) : 'Full take';} : undefined,
        keyName:fixedStudy.practiceKeyLabel || 'Electric piano guide',chords:spine.chords,start:times[0],end:times.at(-1),range:'Written phrase'};
    }
    const start=(fixedStudy.downbeat ?? 0)+fixedStudy.parts[p.part].start*240/fixedStudy.bpm;
    return {...base,kind:'fixed-study',file:spine.file,guide:spine.guide,guideLabel:spine.guideLabel,backingLabel:spine.backingLabel,rate:1,bars,tempo:fixedStudy.bpm,keyName:spine.keyName,chords:spine.chords,
      start,end:start+bars.length*240/fixedStudy.bpm,range:'Written phrase'};
  }
  if ((block?.type==='study' && !lesson.studies[p.piece].referenceRecording) || block?.type==='idea') {
    const study=lesson.studies?.[p.piece];
    const tempos=study?.tempos ?? [72,84,96,104,116];
    const tempo=tempoFor(study?.bpm ?? 104,tempos);
    const bars=study ? studyBars(study,p.part,key) : practiceIdea(p.harmony,p.pattern,key);
    const startBar=study?.parts[p.part].start ?? 0;
    const sourceTempo=study ? tempo : 104;
    const unit=240/sourceTempo;
    const sounding=study ? study.chart.map(c=>transposeChord(c,key+study.shift-9)) : bars.map(b=>chordNames([b],-9));
    const cycleSeconds=study?.choruses ? study.chart.length*unit : undefined;
    return {...base,kind:study?'study':'scale',tempos,tempo,bars,rate:tempo/sourceTempo,cycleSeconds,repeatBacking:Boolean(study?.choruses),
      keyName:study ? studyKey(study,key) : 'Alto '+bars[0].chord.written+' · Concert '+bars[0].chord.concert,
      keys:shifts.map(n=>[n,study?studyKey(study,n):practiceIdea(p.harmony,p.pattern,n)[0].chord.written+' · concert '+practiceIdea(p.harmony,p.pattern,n)[0].chord.concert]),
      chords:'Alto '+chordNames(bars,0)+' · Concert '+chordNames(bars,-9),
      playingAt:time=>{
        const i=Math.floor((cycleSeconds ? time%cycleSeconds : time)/unit);
        const chord=study?sounding[i]:sounding[i%sounding.length];
        return 'Band · bar '+(i+1)+(chord?' · concert '+chord:' · beyond the written phrase');
      },
      file:study ? studyFile(study,key,tempo) : scaleFile(p.harmony,p.pattern==='resolve',key),
      start:startBar*unit,end:(startBar+bars.length)*unit,
      range:'Bar'+(bars.length===1?' '+(startBar+1):'s '+(startBar+1)+'–'+(startBar+bars.length))};
  }
  if (spine.workshop) {
    const first=p?.from ? lesson.measures[p.from-1] : lesson.measures[0];
    const last=p?.to ? lesson.measures[p.to-1] : lesson.measures.at(-1);
    const tempos=lesson.nativeWorkshopOnly ? [first.bpm] : [first.bpm,first.bpm*.75];
    const tempo=first.bpm*(setting.group===group ? setting.speed ?? 1 : 1);
    const speed=tempo/first.bpm;
    if (lesson.nativeWorkshopOnly) key=0;
    const version=lesson.practiceKeys.find(k=>k.semitones===key);
    const quality=first.group==='minor'?'minor':'major';
    const chords=lesson.measures.slice(first.number-1,last.number).map(m=>m.chord);
    const tracks=speed===1 ? version.tracks : version.slowTracks;
    return {...base,kind:'workshop',tempo,tempos,rate:1,file:tracks.backing,guide:lesson.allowSynthHorn === false ? undefined : tracks.demonstration,guideLabel:'Sax guide',backingLabel:'Backing only',
      keys:lesson.nativeWorkshopOnly ? undefined : lesson.practiceKeys.map(k=>[k.semitones,k[quality].written+' · concert '+k[quality].concert]),
      keyName:'Alto '+version[quality].written+' · Concert '+version[quality].concert,
      chords:p?.from ? 'Alto '+chords.map(c=>transposeChord(c,key)).join(' | ')+' · Concert '+chords.map(c=>transposeChord(c,key-9)).join(' | ') : 'Major, minor and 6/8 · see chart',
      start:first.start/speed,end:last.end/speed,scale:speed,range:'Bars '+first.number+'–'+last.number};
  }
  const cue=slide.audioCue ?? spine.cue;
  // The same take can have multiple written responses on its measured grid.
  const map=spine.recordedScore && slide.scoreOnSameGrid
    ? {...spine.recordedScore,score:slide.scoreOnSameGrid} : spine.recordedScore;
  const mapped=map && slide.blocks.some(b=>
    (b.type==='keyWarmup' && b.props.phraseScore===map.score) ||
    b.type==='scoreViewer' || (b.type==='engravedExcerpt' && b.props.from>=map.bars[0][0]));
  return {...base,kind:'recording',mixMap:spine.guide && map?.backingTimes ? map : undefined,
    fromStart:spine.fromStart,cueWhilePaused:spine.cueWhilePaused,startWithGuide:spine.startWithGuide,recordedScore:mapped ? map : undefined,
    guide:spine.guide,guideLabel:spine.guideLabel,backingLabel:spine.backingLabel,backingTitle:spine.backingTitle,
    file:block?.type==='track' ? p.file : spine.file,rate:1,tempo:spine.tempo,keyName:spine.keyName,chords:spine.chords,
    start:cue?.start ?? p?.startAt ?? 0,end:cue?.end ?? (p?.stopAt || undefined),range:cue?.label ?? (p?.stopAt?'Listening excerpt':'Opening')};
}

// A take's map follows the recorded performance, in seconds from its first sample.
export function nativeTakeBand(take, phrase) {
  if (!take?.file) return null;
  let times=take.barTimes;
  if (phrase && times && phrase.first >= 1 && phrase.last >= phrase.first && phrase.last < times.length)
    times=times.slice(phrase.first-1,phrase.last+1);
  const bounded=times && times!==take.barTimes;
  const cueWhilePaused=Boolean(bounded && phrase.cue);
  return {group:take.id,kind:'recording',fromStart:!cueWhilePaused && take.fromStart,cueWhilePaused,
    rate:1,file:take.file,label:take.title,keyName:take.keyLabel,
    chords:take.description,tempo:take.tempo,barTimes:times,wholeLabel:'Whole passage',
    chartBarNumbers:bounded ? times.slice(1).map((_,i)=>phrase.first+i) : take.chartBarNumbers,
    repeatBacking:!bounded && take.repeatBacking,start:bounded ? times[0] : take.start ?? 0,
    end:bounded ? times.at(-1) : take.end,range:bounded ? 'Bars '+phrase.first+'–'+phrase.last : take.range || 'Practice passage'};
}
