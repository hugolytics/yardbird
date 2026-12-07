import {createServer} from 'vite';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';

import {example, personalLesson, readLesson} from './personal-lesson.mjs';

const id = process.argv[2];
const directory = id ? personalLesson(id) : example;
await readLesson(directory);
const asset = 'media/verovio-5.7.0.js';
const file = new URL(asset, example);
const official = 'https://www.verovio.org/javascript/5.7.0/verovio-toolkit-wasm.js';
const expected = 'e930f75c09957f33a7f3f822d362c5f1e4df0fa40423487a71163781fa2568f7';
let engraving;
try {
  engraving = await readFile(file);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  const response = await fetch(official);
  if (!response.ok) throw Error('Could not download Verovio ('+response.status+').');
  engraving = Buffer.from(await response.arrayBuffer());
}
if (createHash('sha256').update(engraving).digest('hex')!==expected) throw Error('Verovio download failed its checksum.');
await writeFile(file,engraving);
if (id) await writeFile(new URL(asset, directory), engraving);
const server = await createServer({configFile:false,publicDir:false,envDir:'examples/side-door',server:{
  host:'127.0.0.1', port:4194,strictPort:true,
  fs:{deny:['**/.git/**','**/.env*','**/data/**','**/public/media/**','**/feedback/local/**','**/.practice-login','**/wrangler*.jsonc']}
}});
await server.listen();
const route = id ? 'my-lessons/' + id : 'examples/side-door';
console.log('Open http://127.0.0.1:4194/' + route + '/');
