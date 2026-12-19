import {createServer} from 'vite';
import {installEngraver} from './engraver.mjs';

import {example, personalLesson, readLesson} from './personal-lesson.mjs';

const port=Number(process.env.YARDBIRD_PORT || 4194);
const id = process.argv[2];
const directory = id ? personalLesson(id) : example;
await readLesson(directory,{preview:true});
await installEngraver(directory);
const server = await createServer({configFile:false,publicDir:false,envDir:'examples/side-door',server:{
  host:'127.0.0.1', port,strictPort:true,
  fs:{deny:['**/.yardbird/**','**/.git/**','**/.env*','**/data/**','**/public/media/**','**/feedback/local/**','**/.practice-login','**/wrangler*.jsonc']}
}});
await server.listen();
const route = id ? 'my-lessons/' + id : 'examples/side-door';
console.log('Open http://127.0.0.1:' + port + '/' + route + '/');
