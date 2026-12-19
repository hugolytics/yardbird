// Authoring only. Never import the audio environment into the browser bundle.
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile,lstat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {delimiter} from 'node:path';
import {localMedia} from '../src/model.mjs';
import {transposeChord} from '../src/spine-band.mjs';

const root=new URL('../',import.meta.url);
const python=fileURLToPath(new URL('.yardbird/audio/bin/python',root));
const tools=new URL('tools/suno-backing-audit/',root);
const digest=data=>createHash('sha256').update(data).digest('hex');

// A written chart is per performance. The simple composer takes concert chords.
// Keep enough of the cycle for the detector to recognize equivalent entrances.
function cycle(bars) {
  for(let n=1;n<bars.length;n++)
    if(bars.length%n===0 && bars.every((bar,i)=>bar===bars[i%n]))return bars.slice(0,n);
  return bars;
}

function concert(bars,shift) {
  return cycle(bars.map(bar=>bar.trim().split(/\s+/).map(symbol=>{
    const normalized=symbol.replaceAll('♯','#').replaceAll('♭','b').replace('ø7','m7b5').replace('°7','dim7');
    if(!/^[A-G]/.test(normalized))throw Error('Missing chord root');
    return transposeChord(normalized,shift);
  }).join(' ')));
}

function interval(lesson,band,take) {
  const given=take.writtenToConcert ?? band.writtenToConcert ?? lesson.writtenToConcert;
  if(Number.isInteger(given))return given;
  if(/\balto\b|\bbaritone sax/i.test(lesson.instrument))return -9;
  if(/\btenor sax|\bsoprano sax|\bB(?:♭|b|-flat)\s*(?:trumpet|clarinet)/i.test(lesson.instrument))return -2;
  if(/\bflute|\bconcert|\bpiano|\bguitar/i.test(lesson.instrument))return 0;
}

export function downbeatPlan(lesson) {
  const jobs=new Map(), pending=new Set(), unmapped=new Set();
  function add(band,take,owner) {
    const {file}=take;
    if(!file)return;
    const map=take.recordedScore;
    if(map?.melodyFile===file)return;
    const label=owner+' · '+file;
    const review=reason=>pending.add(label+' · '+reason);
    const visits=map?.bars;
    const times=take.times ?? take.barTimes ?? map?.backingTimes ??
      (visits && [...visits.map(b=>b[1]),map.end].map(t=>t+(map.bandOffset ?? 0)));
    if(!times){unmapped.add(file);return;}
    if(!localMedia(file)||!/^media\/[\w.-]+\.(mp3|wav|m4a|flac|ogg|webm)$/i.test(file))
      throw Error('Use local audio for '+label);
    if(times.length<5)return review('fewer than four bars');
    if((take.meter ?? band.meter ?? lesson.meter ?? '4/4')!=='4/4' ||
       (visits ?? band.recordedScore?.bars)?.some(b=>(b[2]??4)!==4))
      return review('check meter or pickup');
    if(!times.every((t,i)=>Number.isFinite(t) && t>=0 && (!i||t>times[i-1])))
      throw Error('Invalid downbeats for '+label);
    let chart=take.concertChords;
    let shift=0;
    if(!chart && take.changes){
      chart=take.changes;
      shift=interval(lesson,band,take);
    }
    if(!chart && typeof take.chords==='string' && take.chords.trim()){
      const text=take.chords.trim();
      if(/^Alto\b/i.test(text))shift=-9;
      chart=text.replace(/^(Concert|Alto)\s*·?\s*/i,'').split(/[|·]/);
    }
    if(!Array.isArray(chart)||!chart.length)return review('missing concert chart');
    if(shift==null)return review('supply writtenToConcert');
    if(chart.some(bar=>typeof bar!=='string'||!bar.trim()||bar.trim().split(/\s+/).length>2))
      return review('check chord labels or divisions');
    let chords;
    try{chords=concert(chart,shift);}catch{return review('check chord labels');}
    const spec={bar_times:times,concert_chords:chords,intro_seconds:take.introSeconds ?? 40};
    const key=JSON.stringify([file,spec]);
    if(!jobs.has(key))jobs.set(key,{file,spec,uses:[]});
    jobs.get(key).uses.push(owner);
  }
  for(const [name,band] of Object.entries(lesson.spineBands ?? {})){
    const slides=lesson.slides.filter(s=>(s.practiceRoom ?? s.chapter ?? s.id)===name || s.chapter===name);
    if(slides.length && slides.every(s=>s.kind==='listen'))continue;
    const options=band.arrangements ?? band.recordings;
    if(options?.length){
      for(const take of options)add(band,take,name+'/'+(take.id ?? take.label));
    }else add(band,band,name);
  }
  for(const [key,takes] of Object.entries(lesson.chapterTakes ?? {}))
    for(const take of takes)add(take,take,key+'/'+take.id);
  for(const [key,pair] of Object.entries(lesson.recordingPairs ?? {}))
    add(pair,pair,key);
  if(!Object.keys(lesson.spineBands ?? {}).length && lesson.tracks?.backing &&
      lesson.slides.some(s=>s.kind==='practice')){
    const measures=lesson.measures ?? [];
    const base={file:lesson.tracks.backing,concertChords:lesson.concertChords,
      barTimes:measures.length ? [...measures.map(m=>m.start),measures.at(-1).end] : undefined};
    add(base,base,'backing');
  }
  for(const s of lesson.slides){
    if(s.kind==='listen')continue;
    for(const take of [...(s.extraTakes ?? []),s.practiceAudio,s.warmupAudio].filter(Boolean))
      add(take,take,s.id);
  }
  for(const {file} of jobs.values())unmapped.delete(file);
  for(const file of unmapped)pending.add(file+' · missing bar map');
  return {jobs:[...jobs.values()],pending:[...pending]};
}

export async function checkDownbeats(lesson,folder,{preview=false}={}) {
  const {jobs,pending}=downbeatPlan(lesson);
  const review=reason=>console.warn('Downbeat review needed · '+reason);
  for(const reason of pending)review(reason);
  if(!/^[\w-]+$/.test(lesson.id))throw Error('Invalid lesson ID for downbeat report');
  const reports=new URL('.yardbird/work/downbeats/'+lesson.id+'/',root);
  await mkdir(reports,{recursive:true});
  const index=new URL('index.json',reports);
  await writeFile(index,JSON.stringify({results:[],pending,planned:jobs.length})+'\n');
  if(!jobs.length){
    console.log('Downbeats · no eligible mapped 4/4 practice audio');
    return;
  }
  if(!existsSync(python)){
    const reason='Run npm run setup for local downbeat analysis.';
    if(preview)return review(reason);
    throw Error(reason);
  }
  const engine=await Promise.all(['audit.py','downbeat.py'].map(async name=>
    digest(await readFile(new URL('yardbird_audio/'+name,tools)))));
  const failures=[],results=[];
  for(const {file,spec,uses} of jobs){
    const audio=new URL(file,folder);
    if(!(await lstat(audio)).isFile() || !(await lstat(new URL('media/',folder))).isDirectory())
      throw Error('Expected regular local audio for '+file);
    const sha256=digest(await readFile(audio));
    const key=digest(JSON.stringify([engine,sha256,spec]));
    const input=new URL(key+'.map.json',reports), output=new URL(key+'.json',reports);
    let report;
    try{report=JSON.parse(await readFile(output,'utf8'));}catch(e){
      if(e.code!=='ENOENT' && !(e instanceof SyntaxError))throw e;
    }
    const cached=report?.sha256===sha256 && report.decision==='supported';
    if(!cached){
      await writeFile(input,JSON.stringify(spec));
      const env={...process.env,PATH:fileURLToPath(new URL('.yardbird/bin/',root))+delimiter+process.env.PATH};
      const run=spawnSync(python,['-m','yardbird_audio.downbeat',fileURLToPath(audio),
        fileURLToPath(input),'--out',fileURLToPath(output)],{cwd:tools,env,encoding:'utf8'});
      if(run.error)throw run.error;
      if(run.status!==0 && run.status!==3){
        const problem=run.stderr.trim().split('\n').at(-1) || 'Audio analysis failed';
        if(problem.startsWith('ValueError: Unsupported concert chord')){
          pending.push(file+' · '+problem);review(pending.at(-1));continue;
        }
        throw Error(file+' · '+problem);
      }
      report=JSON.parse(await readFile(output,'utf8'));
      if(report.sha256!==sha256)throw Error('Audio changed during analysis · '+file);
    }
    const {decision,candidate_start,proposed_start,review_bars}=report;
    results.push({file,uses,decision,report:key+'.json'});
    const summary=file+' · '+decision+' · proposed '+proposed_start+'s · candidate '+candidate_start+'s'+
      (review_bars?.length?' · check bars '+review_bars.join(', '):'');
    if(decision==='supported')console.log('Downbeats · '+summary+(cached?' (cached)':''));
    else review(summary);
    if(decision==='mismatch' || report.bars.some(bar=>bar.unusual_length))failures.push(file);
  }
  await writeFile(index,JSON.stringify({results,pending},null,2)+'\n');
  console.log('Private downbeat reports · '+fileURLToPath(reports));
  if(failures.length && !preview)throw Error('Downbeat mismatch · check the audio and chart for '+failures.join(', '));
}
