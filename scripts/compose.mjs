// Compile an agent's reviewed practice sequence without inheriting example metadata.
import {stat,mkdir,readFile,copyFile,writeFile} from 'node:fs/promises';
import {basename,dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateProject} from '../src/model.mjs';
import {personalLesson} from './personal-lesson.mjs';

export function compose(id, spec) {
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
  const slides=exercises.map(({id,title,from,to,cue})=>{
    if(!cue?.trim() || !Number.isInteger(from)||!Number.isInteger(to)||from<1||to>bars||to<from)
      throw Error('Check the cue and inclusive bar range for '+id);
    return {id,title,chapter:'practice',kind:'practice',
      audioCue:{start:grid[from-1],end:grid[to],label:'Bars '+from+'–'+to},
      blocks:[{id:id+'-cue',type:'paragraph',props:{},children:[],
        content:[{type:'text',styles:{},text:cue}]},
        {id:id+'-part',type:'engravedExcerpt',props:{file:musicXml,label:instrument,from,to,complete:true},children:[]}]};
  });
  const practice={file:band,label:spec.bandLabel||title,keyName:key,chords:changes.join(' | '),tempo:bpm,
    startWithGuide:false,cueWhilePaused:true,recordedScore:{score:musicXml,bandOffset:0,
      straight:feel==='straight',barFollowOnly:true,end:grid.at(-1),
      bars:measures.map(m=>[m.number,m.start,beats,false])}};
  return validateProject({revision:1,comments:[],lesson:{id,title,tune:title,instrument,bpm,beatUnit:4,
    trackDuration:spec.duration,musicXml,tracks:{backing:band,demonstration:band},
    slides,measures,spineBands:{practice}}});
}

async function make(id,file){
  const spec=JSON.parse(await readFile(file,'utf8'));
  const project=compose(id,spec);
  const paths=[spec.score,spec.band].map(f=>resolve(dirname(file),f));
  const xml=await readFile(paths[0],'utf8');
  const firstPart=xml.match(/<part\b(?!-)[^>]*>([\s\S]*?)<\/part>/)?.[1];
  if(!firstPart?.includes('<chromatic>') || firstPart.match(/<measure\b/g)?.length!==project.lesson.measures.length)
    throw Error('Use a first part with explicit written-to-concert transpose and one measure per visit. Unfold repeats first.');
  const track=await stat(paths[1]);
  if(!track.isFile() || !track.size)throw Error('Empty or missing backing');
  const folder=personalLesson(id);
  await mkdir(new URL('../',folder),{recursive:true});
  await mkdir(folder);
  await mkdir(new URL('media/',folder));
  for(const path of paths) await copyFile(path,new URL('media/'+basename(path),folder));
  await writeFile(new URL('lesson.json',folder),JSON.stringify(project,null,2)+'\n');
  await writeFile(new URL('index.html',folder),'<!doctype html><html lang="en" data-reader="true"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+id+' · Yardbird</title><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>');
  console.log('Open the new sequence with npm run demo -- '+id);
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  await make(...process.argv.slice(2));
