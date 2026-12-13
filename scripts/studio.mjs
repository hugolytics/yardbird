// Entry point for the agent. Keep the player install light and the model runtimes private.
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync} from 'node:fs';
import {resolve, delimiter} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const home=resolve('.yardbird');
const [command,...args]=process.argv.slice(2);
const python=resolve(home,'audio/bin/python');
function run(bin,...argv) {
  const r=spawnSync(bin,argv,{stdio:'inherit'});
  if(r.error) throw r.error;
  if(r.status!==0)process.exit(r.status||1);
}
if(process.platform==='win32')throw Error('Use a Linux checkout inside WSL for authoring.');
if(command==='setup'){
  if(!existsSync('node_modules/vite/package.json')) run('npm','ci');
  mkdirSync(home,{recursive:true});
  // uv can provision Python without changing the machine's default interpreter.
  let uv='uv';
  if(spawnSync(uv,['--version']).status!==0){
    const target=resolve(home,'bootstrap');
    uv=resolve(target,'bin/uv');
    if(!existsSync(uv))run('python3','-m','pip','install','--target',target,'uv==0.8.4');
    process.env.PYTHONPATH=target;
  }
  if(!existsSync(python))run(uv,'venv','--python','3.11',resolve(home,'audio'));
  run(python,'tools/author/setup_tools.py',uv,...args.filter(arg=>arg!=='--codex-suno'));
  const {installEngraver}=await import('./engraver.mjs');
  const {example}=await import('./personal-lesson.mjs');
  await installEngraver(example);
  if(args.includes('--codex-suno')){
    const url='https://api.suno.com/mcp';
    const list=spawnSync('codex',['mcp','list','--json'],{encoding:'utf8'});
    if(list.status!==0)throw Error('Codex CLI required to register Suno. Existing settings left untouched.');
    const servers=JSON.parse(list.stdout);
    const existing=servers.find(server=>server.name==='suno');
    if(existing && (existing.transport?.url!==url || existing.enabled===false))
      throw Error('A different or disabled suno entry already exists. Verify it before continuing.');
    if(!existing)run('codex','mcp','add','suno','--url',url);
    else console.log('Direct Suno server already configured. Confirm the account in the agent.');
  }
}else{
  if(!existsSync(python))throw Error('Run npm run setup in this checkout first.');
  process.env.PATH=resolve(home,'bin')+delimiter+process.env.PATH;
  run(python,'tools/author/studio.py',...(command?[command,...args]:[]));
}
