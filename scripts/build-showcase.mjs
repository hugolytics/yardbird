import {cp,copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'vite';
import {starter,readLesson} from './personal-lesson.mjs';
import {copyLesson} from './lesson-assets.mjs';
import {installEngraver} from './engraver.mjs';

// Only the named public examples and showcase assets go to GitHub Pages.
const out=resolve('dist-showcase');
await mkdir(out,{recursive:true});
for(const asset of ['showcase','index.html','sitemap.xml'])
  await cp('docs/'+asset,resolve(out,asset),{recursive:true});
for(const [id,path] of [['side-door','play'],['half-step','flute']]){
  const folder=starter(id);
  const project=await readLesson(folder);
  const play=resolve(out,path);
  await build({
    configFile:false,root:'showcase/reader',base:'./',publicDir:false,envDir:false,
    build:{outDir:play,emptyOutDir:true},
    plugins:[{enforce:'pre',
      name:'public-example-only',
      resolveId(id){
        if(id==='./cover-images.js')return '\0public-covers';
        if(id.endsWith('/private-config/media.json'))return '\0public-media';
      },
      load(id){
        if(id==='\0public-covers')return 'export const images = {}';
        if(id==='\0public-media')return 'export default {longSunoTakes:{},listeningSources:{}}';
      }
    }]
  });
  const html=resolve(play,'index.html');
  await writeFile(html,(await readFile(html,'utf8')).replace('Side Door',id==='side-door'?'Side Door · Alto saxophone':'Half Step · Concert flute'));
  await copyLesson(project,folder,play,'lesson.json');
  await copyFile(new URL('media/verovio-notice.txt',folder),resolve(play,'media/verovio-notice.txt'));
  await installEngraver(pathToFileURL(play+'/'));
}
