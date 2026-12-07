import {cp, copyFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'vite';
import {example, readLesson} from './personal-lesson.mjs';
import {installEngraver} from './engraver.mjs';

const out = resolve('dist-showcase');
const play = resolve(out, 'play');
const {lesson} = await readLesson(example);
await build({
  configFile:false, root:'showcase/reader', base:'./', publicDir:false,
  build:{outDir:play, emptyOutDir:true},
  plugins:[{
    name:'public-example-only',
    resolveId(id) {
      if (id === './cover-images.js') return '\0public-covers';
      if (id.endsWith('/private-config/media.json')) return '\0public-media';
    },
    load(id) {
      if (id === '\0public-covers') return 'export const images = {}';
      if (id === '\0public-media') return 'export default {longSunoTakes:{},listeningSources:{}}';
    }
  }]
});
await cp('docs', out, {recursive:true});
await mkdir(resolve(play, 'media'), {recursive:true});
const files = new Set(['media/verovio-notice.txt']);
for (const band of Object.values(lesson.spineBands)) {
  for (const file of [band.file, band.guide, band.recordedScore?.score]) if (file) files.add(file);
}
for (const slide of lesson.slides) for (const block of slide.blocks) if (block.props.file) files.add(block.props.file);
for (const file of files) {
  if (!/^media\/[\w.-]+$/.test(file)) throw Error('Invalid public media path: ' + file);
  await copyFile(new URL(file,example), resolve(play,file));
}
await installEngraver(pathToFileURL(play + '/'));
await writeFile(resolve(play, 'lesson.json'), JSON.stringify({lesson,revision:1,comments:[]}));
