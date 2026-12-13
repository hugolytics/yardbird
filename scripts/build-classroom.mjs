import {build} from 'vite';
import {copyFile,readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {personalLesson,readLesson,example} from './personal-lesson.mjs';
import {copyLesson} from './lesson-assets.mjs';
import {installEngraver} from './engraver.mjs';

const ids=[...new Set(process.argv.slice(2))];
if(!ids.length)throw Error('Choose lessons, e.g. npm run lesson:build -- quick-change');
const out=resolve('dist-classroom');
const catalog=[];
const projects=await Promise.all(ids.map(async id=>{
  const folder=personalLesson(id);
  const project=await readLesson(folder);
  const {lesson}=project;
  if(lesson.id!==id)throw Error('Lesson id must match its folder: '+id);
  return {folder,project};
}));
for(const {project:{lesson}} of projects){
  catalog.push({id:lesson.id,title:lesson.title,detail:[lesson.instrument,lesson.bpm+' BPM'].filter(Boolean).join(' · ')});
}
await build({
  configFile:false,mode:'classroom',base:'./',publicDir:false,envDir:false,
  build:{outDir:out,emptyOutDir:true},
  plugins:[{enforce:'pre',
    name:'classroom-catalog',
    resolveId(id){
      if(id==='./lesson-catalog.mjs')return '\0classroom';
      if(id==='./cover-images.js')return '\0covers';
      if(id.endsWith('/private-config/media.json'))return '\0media';
    },
    load(id){
      if(id==='\0classroom')return 'export const lessonCatalog='+JSON.stringify(catalog);
      if(id==='\0covers')return 'export const images={}';
      if(id==='\0media')return 'export default {longSunoTakes:{},listeningSources:{}}';
    }
  }]
});
const seen=new Map();
for(const {folder,project} of projects)
  await copyLesson(project,folder,out,'lessons/'+project.lesson.id+'.json',seen);
await installEngraver(pathToFileURL(out+'/'));
await copyFile(new URL('media/verovio-notice.txt',example),resolve(out,'media/verovio-notice.txt'));
for(const name of ['manifest.webmanifest','yardbird-180.png','yardbird-512.png'])
  await copyFile(resolve('public',name),resolve(out,name));
const page=resolve(out,'index.html');
await writeFile(page,(await readFile(page,'utf8')).replace('<html lang="en">','<html lang="en" data-reader="library">'));
console.log('Classroom built in dist-classroom. Lessons: '+ids.join(', ')+'. Media: '+[...seen.keys()].join(', '));
