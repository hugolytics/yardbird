// Compile an agent's reviewed practice sequence without inheriting example metadata.
import {stat,mkdir,readFile,copyFile,writeFile} from 'node:fs/promises';
import {basename,dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateProject} from '../src/model.mjs';
import {personalLesson} from './personal-lesson.mjs';
import {checkDownbeats} from './downbeats.mjs';

function single(id, spec) {
  personalLesson(id); // Same ID rules as the existing lesson commands.
  const {title,instrument,tempoBpm:bpm,bar_times:grid,concert_chords:changes,
    beats=4,key,feel,exercises,reviewed}=spec;
  const bars=grid.length-1;
  if(reviewed!==true || !title || !instrument || !key || !changes?.length ||
     !['straight','swing'].includes(feel) || !(beats>0 && Number.isFinite(beats)) ||
     bars<1 || !grid.every((s,i)=>Number.isFinite(s) && s>=0 && (!i||s>grid[i-1])))
    throw Error('Review the concert chart, feel and measured downbeats, including the end.');
  const musicXml='media/'+basename(spec.score);
  const band='media/'+basename(spec.band);
  if(!/\.(xml|musicxml)$/i.test(musicXml)||!/\.(mp3|wav|m4a|flac|ogg)$/i.test(band))
    throw Error('Use an uncompressed MusicXML part and an audio file.');
  const measures=grid.slice(0,-1).map((start,i)=>({number:i+1,start,end:grid[i+1]}));
  const slides=exercises.map(({id,title,from,to,cue,warmup,loop=false})=>{
    if(!cue?.trim() || !Number.isInteger(from)||!Number.isInteger(to)||from<1||to>bars||to<from)
      throw Error('Check the cue and inclusive bar range for '+id);
    if(warmup && (!warmup.tonic || !warmup.scale || warmup.changes?.split('|').length!==to-from+1))
      throw Error('A warm-up needs its written tonic, scale and changes for the visible bars.');
    return {id,title,chapter:'practice',kind:'practice',loopRange:loop===true,
      audioCue:{start:grid[from-1],end:grid[to],label:'Bars '+from+'–'+to},
      blocks:warmup ? [{id:id+'-key',type:'keyWarmup',children:[],
        props:{...warmup,cue,firstBar:from,from,to,phraseScore:musicXml}}] : [{id:id+'-cue',type:'paragraph',props:{},children:[],
        content:[{type:'text',styles:{},text:cue}]},
        {id:id+'-part',type:'engravedExcerpt',props:{file:musicXml,label:instrument,from,to,complete:true},children:[]}]};
  });
  const practice={file:band,label:spec.bandLabel||title,keyName:key,chords:changes.join(' | '),tempo:bpm,
    startWithGuide:false,cueWhilePaused:true,recordedScore:{score:musicXml,bandOffset:0,
      straight:feel==='straight',barFollowOnly:true,
      ...(spec.role==='recording' ? {melodyFile:band} : {}),end:grid.at(-1),
      bars:measures.map(m=>[m.number,m.start,beats,false])}};
  return validateProject({revision:1,comments:[],lesson:{id,title,tune:title,instrument,bpm,beatUnit:4,
    trackDuration:spec.duration,musicXml,tracks:{backing:band,demonstration:band},
    ...('repertoire' in spec ? {repertoire:spec.repertoire} : {}),slides,measures,spineBands:{practice}}});
}

// A topic is one horizontal stop. Its successive chapters can use independent
// parts and time maps, even when two exercises use the same backing.
export function compose(id,spec) {
  if(!spec.chapters) return single(id,spec);
  const contents={id:'contents',chapter:'contents',kind:'contents',title:spec.title,blocks:[]};
  const grouped='repertoire' in spec;
  const keys=new Set(['contents']);
  const topics=new Set(['contents']);
  let last;
  const bands={};
  const slides=[];
  let first;
  const maps=new Map();
  for(const chapter of spec.chapters){
    const {id:key,topic=key}=chapter;
    if(!/^[a-zA-Z0-9_-]+$/.test(key||'') || keys.has(key) ||
       !/^[a-zA-Z0-9_-]+$/.test(topic||'') || (topic!==last && topics.has(topic)))
      throw Error('Use distinct chapter IDs and keep each topic together.');
    keys.add(key);
    topics.add(topic);
    last=topic;
    if(chapter.listen){
      const {band,bandLabel,key:detail,listen:{id,title,cue,start,end}}=chapter;
      const file='media/'+basename(band);
      if(!/^media\/[\w.-]+\.(mp3|wav|m4a|flac|ogg)$/i.test(file) || !cue?.trim() ||
         ![start,end,chapter.duration].every(Number.isFinite) || !(0<=start && start<end && end<=chapter.duration))
        throw Error('Use a listening cue within the source duration.');
      bands[key]={file,label:bandLabel||title,keyName:detail,cueWhilePaused:true};
      slides.push({id,title,chapter:key,topic,kind:'listen',loopRange:chapter.listen.loop===true,
        audioCue:{start,end,label:'Listen'},blocks:[{id:id+'-cue',type:'paragraph',children:[],props:{},
          content:[{type:'text',styles:{},text:cue}]}]});
    }else{
      const {lesson}=single(id,{title:spec.title,instrument:spec.instrument,...chapter});
      first??=lesson;
      const practice=lesson.spineBands.practice;
      const room=chapter.shareWith??key;
      const signature=JSON.stringify([practice.file,practice.recordedScore.bars,practice.recordedScore.end,
        practice.recordedScore.straight,practice.recordedScore.melodyFile,topic]);
      if(room!==key && maps.get(room)!==signature)
        throw Error('Share only a previous take with the same topic, feel, role and measured grid.');
      maps.set(key,signature);
      bands[key]=practice;
      slides.push(...lesson.slides.map(s=>({...s,chapter:key,topic,practiceRoom:room,scoreOnSameGrid:lesson.musicXml})));
    }
    if(!grouped && keys.size===2){
      if(slides.length!==1 || spec.chapters[1]?.topic===topic || spec.chapters[1]?.id===topic)
        throw Error('Start with a single opening in its own topic.');
      slides.push(contents);
    }
  }
  if(grouped)slides.push(contents);
  if(!first || !spec.title || spec.chapters.length<2) throw Error('Supply a title, an opening and a study.');
  return validateProject({revision:1,comments:[],lesson:{...first,title:spec.title,tune:spec.title,
    ...('repertoire' in spec ? {repertoire:spec.repertoire} : {}),slides,spineBands:bands}});
}

async function make(id,file){
  const spec=JSON.parse(await readFile(file,'utf8'));
  const project=compose(id,spec);
  const assets=new Map();
  for(const chapter of spec.chapters??[spec]){
    const audio=resolve(dirname(file),chapter.band);
    const part=chapter.listen ? null : resolve(dirname(file),chapter.score);
    for(const path of [part,audio].filter(Boolean)){
      const name=basename(path).toLowerCase();
      if(assets.has(name) && assets.get(name)!==path) throw Error('Rename conflicting assets: '+name);
      assets.set(name,path);
    }
    const track=await stat(audio);
    if(!track.isFile() || !track.size)throw Error('Empty or missing backing');
    if(!part)continue;
    const xml=await readFile(part,'utf8');
    const firstPart=xml.match(/<part\b(?!-)[^>]*>([\s\S]*?)<\/part>/)?.[1];
    if(!firstPart?.includes('<chromatic>') || firstPart.match(/<measure\b/g)?.length!==chapter.bar_times.length-1)
      throw Error('Use a first part with explicit written-to-concert transpose and one measure per visit. Unfold repeats first.');
  }
  const folder=personalLesson(id);
  await mkdir(new URL('../',folder),{recursive:true});
  await mkdir(folder);
  await mkdir(new URL('media/',folder));
  for(const path of assets.values()) await copyFile(path,new URL('media/'+basename(path),folder));
  await writeFile(new URL('lesson.json',folder),JSON.stringify(project,null,2)+'\n');
  await writeFile(new URL('index.html',folder),'<!doctype html><html lang="en" data-reader="true"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+id+' · Yardbird</title><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>');
  await checkDownbeats(project.lesson,folder,{preview:true});
  console.log('Open the new sequence with npm run demo -- '+id);
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  await make(...process.argv.slice(2));
