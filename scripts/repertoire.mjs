// Authoring only. The human reviewer supplies the chart independently of the band.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {lstat,readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validArrangement} from '../src/band-form.mjs';
import {localMedia,presentationChapters} from '../src/model.mjs';
import {transposeChord} from '../src/spine-band.mjs';

export function writtenToConcert(lesson,band,take) {
  const given=take.writtenToConcert ?? band.writtenToConcert ?? lesson.writtenToConcert;
  if(Number.isInteger(given))return given;
  if(/\balto\b|\bbaritone sax/i.test(lesson.instrument))return -9;
  if(/\btenor sax|\bsoprano sax|\bB(?:♭|b|-flat)\s*(?:trumpet|clarinet)/i.test(lesson.instrument))return -2;
  if(/\bflute|\bconcert|\bpiano|\bguitar/i.test(lesson.instrument))return 0;
}

const roles=['source','form','etude','variation','reply','chorus','recall'];
const bandFor=(lesson,s)=>s.practiceAudio ?? lesson.spineBands?.[s.practiceRoom ?? s.chapter ?? s.id];
const excerpt=s=>s?.blocks?.find(b=>b.type==='engravedExcerpt')?.props;
const normal=bar=>bar.trim().split(/\s+/).map(symbol=>symbol
  .replaceAll('♯','#').replaceAll('♭','b').replace('ø7','m7b5').replace('°7','dim7')
  .replace(/sus$/,'sus4').replace('Δ7','maj7')).join(' ');
const sound=bar=>bar.notes.some(n=>!n.tied);
const signature=bars=>JSON.stringify(bars.map(b=>b.notes));

async function media(folder,file,pattern) {
  if(!localMedia(file)||!pattern.test(file)||!(await lstat(new URL('media/',folder))).isDirectory())
    throw Error('Expected local media · '+file);
  const url=new URL(file,folder);
  const info=await lstat(url);
  if(!info.isFile()||!info.size)throw Error('Missing media · '+file);
  return url;
}

async function parseParts(folder,files) {
  const xml={},scores={};
  for(const file of files){
    try{xml[file]=await readFile(await media(folder,file,/\.(xml|musicxml)$/i),'utf8');}
    catch(e){scores[file]={error:e.message};}
  }
  if(!Object.keys(xml).length)return scores;
  const python=fileURLToPath(new URL('../.yardbird/audio/bin/python',import.meta.url));
  const result=spawnSync(existsSync(python)?python:'python3',
    [fileURLToPath(new URL('repertoire-score.py',import.meta.url))],
    {input:JSON.stringify(xml),encoding:'utf8',maxBuffer:16*1024*1024});
  if(result.error)throw result.error;
  if(result.status)throw Error('Unable to inspect repertoire notation · '+result.stderr);
  return {...scores,...JSON.parse(result.stdout)};
}

// Compare the pitches heard on a transposed track without requiring the same
// enharmonic spelling. The staff itself still has to match the written chart.
function pitchKey(bar,shift=0) {
  return normal(bar).split(' ').map(symbol=>symbol.split('/').map(c=>
    /^[A-G]/.test(c)?transposeChord(c,shift||12):c).join('/')).join(' ');
}

function checkChart(lesson,band,take,bars,start) {
  let chart=take.changes,shift=0;
  if(!chart){
    const label=take.chords ?? '';
    chart=take.concertChords ?? label.replace(/^(Concert|Alto)\s*·?\s*/i,'').split(/[|·]/);
    if(take.concertChords || !/^Alto\b/i.test(label))shift=writtenToConcert(lesson,band,take);
    if(shift==null)throw Error('Supply writtenToConcert for the practice band');
  }
  const mismatch=bars.findIndex((b,i)=>pitchKey(chart[start+i]??'')!==pitchKey(b.changes,shift));
  if(mismatch>=0)throw Error('Backing '+take.file+' differs from the staff at bar '+bars[mismatch].number);
}

function checkGuide(lesson,slide,part,bars,band) {
  const map=band?.recordedScore;
  if(!map?.bars?.length || (slide.scoreOnSameGrid ?? map.score)!==part.file)
    throw Error('Map the visible staff to its guide');
  const first=map.bars.findIndex(([n])=>n===part.from);
  const visits=map.bars.slice(first,first+bars.length);
  const times=[...map.bars.map(b=>b[1]),map.end];
  if(first<0 || visits.length!==bars.length || visits.some(([n,,beats],i)=>n!==bars[i].number || (beats??4)!==bars[i].beats) ||
     !times.every((t,i)=>Number.isFinite(t) && t>=0 && (!i||t>times[i-1])))
    throw Error('Guide visits must follow each printed bar');
  if(slide.audioCue.start>times[first]+.05 || slide.audioCue.end<times[first+bars.length]-.05)
    throw Error('Cue omits part of the printed route');
  for(const take of band.arrangements ?? [band]){
    if(take!==band && !validArrangement(take,map))throw Error('Incomplete arrangement · '+take.file);
    checkChart(lesson,band,take,bars,(take.first??1)-1+first);
  }
}

function inspectPart(slide,scores,route,whole) {
  const part=excerpt(slide);
  if(!part)throw Error('Missing staff');
  const score=scores[part.file];
  if(!Array.isArray(score))throw Error('Check '+part.file+' · '+score?.error);
  const bars=score.filter(b=>b.number>=part.from && b.number<=part.to);
  if(!bars.length || bars.length!==part.to-part.from+1 || bars.some((b,i)=>b.number!==part.from+i||!b.full))
    throw Error('Incomplete written measures');
  if(whole && bars.length!==route.length)
    throw Error('Expected the whole '+route.length+'-bar form, found '+bars.length);
  if(!route.some((_,i)=>(!whole||i===0) &&
      bars.every((b,j)=>b.changes && normal(b.changes)===route[(i+j)%route.length])))
    throw Error('Written harmony or harmonic rhythm differs from the declared form');
  if(!bars.some(sound))throw Error('Supply a playable line');
  return bars;
}

async function inspectSlide(lesson,folder,slide,role,tune,parts,scores,route) {
  const part=excerpt(slide);
  const blind=['chorus','recall'].includes(role) && !part;
  const band=bandFor(lesson,slide);
  let target;
  if(blind){
    target=tune.form===slide.keyIntro?parts.form:tune.etude===slide.keyIntro?parts.etude:null;
    if(!target || (role==='chorus' && target.length!==route.length))
      throw Error('Give a staff or one-tap return to the scored study');
    if(!band)return; // A cappella attempt with a direct reveal.
  }
  const cue=slide.audioCue;
  if(!(cue?.start>=0 && cue.end>cue.start))throw Error('Missing playback cue');
  await media(folder,band?.file,/\.(mp3|wav|m4a|flac|ogg|webm)$/i);
  if(role==='source'){
    if(slide.kind!=='listen' && !band.recordedScore?.melodyFile)throw Error('Use a recorded listening entry');
    return;
  }
  if(blind){
    // Even without a displayed staff, the band must match the part revealed.
    const times=band.barTimes ?? band.times;
    const start=times?.findIndex(t=>Math.abs(t-cue.start)<.05) ?? -1;
    if(start<0 || !(times[start+target.length]<=cue.end+.05))
      throw Error('Map the entire blind attempt to the revealed part');
    const chart=band.changes ?? band.concertChords;
    checkChart(lesson,band,band,target,chart?.length===route.length?start%route.length:start);
    return;
  }
  const bars=inspectPart(slide,scores,route,role==='form'||role==='chorus');
  checkGuide(lesson,slide,part,bars,band);
  return bars;
}

export async function checkRepertoire(lesson,folder,{preview=false}={}) {
  const printed=JSON.stringify(lesson.slides??[]);
  const externalPDF=/(?:https?:)?\/\/[^"\s]*(?:\.pdf|%2epdf)\b/i.test(printed);
  if(externalPDF){
    const reason='External PDF on the stand. Transcribe the taught passage into local notation and credit its author.';
    if(preview)console.warn(reason);
    else throw Error(reason);
  }
  if(!('repertoire' in lesson))return;
  const tunes=lesson.repertoire,errors=[];
  if(/"href":"(?:https?:)?\/\//i.test(printed))
    errors.push('Keep the material in the player. Use visible credit text and store external URLs in the private research notes.');
  if(!Array.isArray(tunes)||!tunes.length)throw Error('Supply an entry for each standard in repertoire');
  const slides=new Map(lesson.slides.map(s=>[s.id,s]));
  const files=new Set(tunes.flatMap(t=>roles.map(r=>excerpt(slides.get(t?.[r]))?.file)).filter(Boolean));
  const chapters=presentationChapters(lesson.slides);
  const studyTopics=new Set();
  for(const t of tunes){
    if(!Array.isArray(t?.teachers))continue;
    for(const entry of t.teachers){
      const file=excerpt(slides.get(entry?.slide))?.file;
      if(file)files.add(file);
    }
  }
  const scores=await parseParts(folder,files);
  const owners=new Set();
  for(const [index,tune] of tunes.entries()){
    const title=tune?.title;
    if(typeof title!=='string'||!title.trim()||!Array.isArray(tune.writtenBars)||!tune.writtenBars.length||
       tune.writtenBars.some(b=>typeof b!=='string'||b.trim().split(/\s+/).some(c=>!/^[A-G]/.test(c)))){
      errors.push('Entry '+(index+1)+' needs a title and one written chord group per bar');
      continue;
    }
    const route=tune.writtenBars.map(normal);
    const parts={};
    const chapter=chapters.find(c=>c.slides.some(s=>s.id===tune.form));
    // A one-tune course may unpack form, solo, harmony and transfer separately.
    // Count only named, contiguous sections with something to do after the introduction.
    const sections=new Set([chapter]);
    if(tune.topics!==undefined){
      if(tunes.length!==1 || !Array.isArray(tune.topics) || !tune.topics.includes(chapter?.key))
        errors.push(title+' · reserve explicit sections for a single tune and include its form');
      else for(const key of tune.topics){
        const matches=chapters.filter(c=>c.key===key);
        if(matches.length!==1 || matches[0].slides.length<2)
          errors.push(title+' · keep section '+key+' together with at least two pages');
        else sections.add(matches[0]);
      }
    }
    const inScope=slide=>[...sections].some(c=>c?.slides.includes(slide));
    if(!chapter || roles.some(role=>!inScope(slides.get(tune[role]))))
      errors.push(title+' · keep the source, form and practice sequence together under Go deeper');
    for(const section of sections){
      if(studyTopics.has(section))errors.push(title+' · give each tune its own topic');
      studyTopics.add(section);
    }
    const teachers=Array.isArray(tune.teachers)?tune.teachers:[];
    const people=new Set(), works=new Set(), studies=new Set();
    for(const row of teachers){
      try{
        const slide=slides.get(row?.slide);
        if(!slide || slide.kind!=='practice' || !inScope(slide))
          throw Error('Credit a playable study in this tune');
        const {teacher,source,passage,idea,kind}=row;
        if(![teacher,source,passage,idea].every(v=>typeof v==='string' && v.trim()) ||
           !['video','article','score','workshop'].includes(kind))throw Error('Supply teacher, work, passage, idea and kind');
        const visible=slide.blocks.filter(b=>b.type==='paragraph').flatMap(b=>b.content??[])
          .flatMap(v=>v.type==='link'?v.content:[v]).map(v=>v?.text).join(' ');
        if(!visible.includes(teacher) || !visible.includes(passage))throw Error('Show the teacher and passage at the point of play');
        if(kind==='score' && !/transcri/i.test(excerpt(slide)?.label??''))
          throw Error('Put the credited score transcription on the stand');
        const bars=await inspectSlide(lesson,folder,slide,'teacher',tune,parts,scores,route);
        if(!bars?.some(sound))throw Error('Show the musical example');
        people.add(teacher.trim().toLowerCase());
        works.add(source.trim().toLowerCase());
        studies.add(signature(bars));
      }catch(error){errors.push([title,'teaching source',row?.slide,error.message].filter(Boolean).join(' · '));}
    }
    if(people.size<2 || works.size<2 || studies.size<2)
      errors.push(title+' · connect two independent teachers and works to distinct playable studies');
    for(const role of roles){
      const slide=slides.get(tune[role]);
      try{
        if(!slide)throw Error('Missing slide');
        if(role==='etude' && tune.form===slide.id){
          if(!parts.form)continue; // Already reported against the same slide.
          parts.etude=parts.form;
        }
        else {
          if(owners.has(slide.id))throw Error('Give this task its own slide');
          owners.add(slide.id);
          parts[role]=await inspectSlide(lesson,folder,slide,role,tune,parts,scores,route);
        }
        const bars=parts[role];
        if(role==='etude' && (bars.filter(sound).length<6 ||
           bars.flatMap(b=>b.notes).filter(n=>!n.tied).length<12 ||
           new Set(bars.filter(sound).map(b=>JSON.stringify(b.notes))).size<3))
          throw Error('Develop the étude through six sounding bars, twelve attacks and three distinct bars');
        if(role==='variation' && parts.etude && signature(bars)===signature(parts.etude))
          throw Error('Change the written line for the variation');
        if(role==='reply' && !bars.some(b=>b.silent))throw Error('Write a full rest bar for the player');
      }catch(error){errors.push([title,role,slide?.id,error.message].filter(Boolean).join(' · '));}
    }
  }
  for(const chapter of chapters){
    if(!studyTopics.has(chapter) && chapter.slides.some(s=>s.kind==='practice'))
      errors.push(chapter.key+' · move isolated exercises under the corresponding tune');
  }
  if(errors.length){
    const reason='Repertoire review needed\n'+errors.join('\n');
    if(preview)return console.warn(reason);
    throw Error(reason);
  }
  console.log('Repertoire · checked '+tunes.length+' written forms and practice routes');
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const id=process.argv[2];
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id??''))throw Error('Use node scripts/repertoire.mjs LESSON-ID');
  const folder=new URL('../my-lessons/'+id+'/',import.meta.url);
  const {lesson}=JSON.parse(await readFile(new URL('lesson.json',folder),'utf8'));
  if(!('repertoire' in lesson))throw Error('Missing lesson.repertoire');
  await checkRepertoire(lesson,folder);
}
