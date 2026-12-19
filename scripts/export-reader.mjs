import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {build} from 'vite';
import {localMedia,presentationChapters,validateProject} from '../src/model.mjs';
import {listeningSources} from '../src/listening-sources.mjs';
import {lessonCatalog} from '../src/lesson-catalog.mjs';
import {shifts,spineBand} from '../src/spine-band.mjs';
import {checkDownbeats} from './downbeats.mjs';

const single=process.argv[2]==='--montuno' ? 'montuno' : null;
const out=resolve(single ? 'dist-montuno' : 'dist-reader');
const lessons=lessonCatalog.map(lesson=>lesson.id).filter(id=>!single || id.startsWith('montuno'));
const files=new Set(['media/verovio-5.7.0.js','media/verovio-notice.txt']);
function collect(value) {
  if(typeof value==='string') {
    if(localMedia(value)) files.add(value);
  } else if(value && typeof value==='object') {
    Object.values(value).forEach(collect);
  }
}
await build({mode:'montuno-reader',build:{outDir:out,copyPublicDir:false}});
await mkdir(resolve(out,'lessons'),{recursive:true});
for(const id of lessons){
  const filename=id==='blue-bossa'?'project':id;
  const {lesson,revision}=validateProject(JSON.parse(await readFile('data/'+filename+'.json','utf8')));
  await checkDownbeats(lesson,new URL('../public/',import.meta.url));
  delete lesson.sourcePages;
  delete lesson.sourceEtudeId;
  collect(lesson);
  for(const s of lesson.slides) for(const b of s.blocks) collect(listeningSources[b.props.url]);
  for(const column of presentationChapters(lesson.slides)) for(const slide of column.slides) {
    const home=spineBand(lesson,column,slide,0,{});
    if(!home)continue;
    collect(home.recordings);
    for(const key of home.keys?.length ? shifts : [0]) for(const tempo of home.tempos ?? [home.tempo]) {
      const band=spineBand(lesson,column,slide,key,{group:slide.chapter,tempo,speed:home.kind==='workshop'?tempo/home.tempos[0]:1});
      collect([band.file,band.guide]);
    }
  }
  await writeFile(resolve(out,'lessons/'+id+'.json'),JSON.stringify({revision,lesson,comments:[]}));
}
await mkdir(resolve(out,'media'),{recursive:true});
const pending=files.values();
async function copyMedia() {
  for(const file of pending) {
    await copyFile(resolve('public',file),resolve(out,file));
  }
}
await Promise.all(Array.from({length:8},copyMedia));
for (const name of ['manifest.webmanifest','yardbird-180.png','yardbird-512.png'])
  await copyFile(resolve('public',name),resolve(out,name));
const index=resolve(out,'index.html');
await writeFile(index,(await readFile(index,'utf8')).replace('<html lang="en">','<html lang="en" data-reader="library"'+(single?' data-collection="montuno"':'')+'>'));
console.log('Exported '+lessons.length+' lessons and '+files.size+' media files.');

await writeFile(resolve(out,'.assetsignore'),'**/* *\n**/.DS_Store\n');
