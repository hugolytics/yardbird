import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {cp,mkdir,mkdtemp,readFile,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {downbeatPlan} from '../scripts/downbeats.mjs';
import {compose} from '../scripts/compose.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const spec=JSON.parse(await readFile(join(root,'examples/author/sequence.json'),'utf8'));
const take={id:'a',file:'media/a.m4a',times:[1,3,5,7,9],changes:['Bm6','C♯ø7 F♯7','Bm6','C♯°7']};

test('written changes are transposed, duplicates grouped, changed maps and alternates checked',()=>{
  const band={arrangements:[take,{...take,file:'media/b.m4a',id:'b'}]};
  const lesson={instrument:'E♭ alto',slides:[],spineBands:{one:band,two:band,
    three:{arrangements:[{...take,times:[0,2,4,6,8]}]}}};
  const {jobs,pending}=downbeatPlan(lesson);
  assert.deepEqual(pending,[]);
  assert.equal(jobs.length,3);
  assert.deepEqual(jobs[0].spec.concert_chords,['Dm6','Em7b5 A7','Dm6','Edim7']);
  assert.deepEqual(jobs[0].uses,['one/a','two/a']);
  assert.equal(jobs[1].file,'media/b.m4a');
  assert.equal(jobs[2].spec.bar_times[0],0);
  lesson.writtenToConcert=0;
  assert.equal(downbeatPlan(lesson).jobs[0].spec.concert_chords[0],'Bm6');
});

test('composed grids use the actual backing clock and leave concert chords unchanged',()=>{
  const {lesson}=compose('test',{...spec,instrument:'E♭ alto'});
  const map=lesson.spineBands.practice.recordedScore;
  map.bandOffset=.25;
  let plan=downbeatPlan(lesson);
  assert.equal(plan.jobs[0].spec.bar_times[0],.25);
  assert.deepEqual(plan.jobs[0].spec.concert_chords,spec.concert_chords);
  map.backingTimes=spec.bar_times.map(t=>t*1.1);
  assert.deepEqual(downbeatPlan(lesson).jobs[0].spec.bar_times,map.backingTimes);
  map.melodyFile=lesson.spineBands.practice.file;
  assert.equal(downbeatPlan(lesson).jobs.length,0);
});

test('listening sources are excluded while missing maps, short takes and other meters are flagged',()=>{
  const lesson={slides:[{chapter:'hear',kind:'listen'}],spineBands:{
    hear:{file:'media/reference.mp3'},
    plain:{file:'media/unknown.mp3'},
    short:{...take,times:[0,2,4]},
    waltz:{...take,meter:'3/4'}
  }};
  const {jobs,pending}=downbeatPlan(lesson);
  assert.equal(jobs.length,0);
  assert.equal(pending.length,3);
  assert.ok(!pending.join().includes('reference'));
  assert.throws(()=>downbeatPlan({...lesson,spineBands:{bad:{...take,file:'../bad.mp3'}}}));
});

// Public showcase CI deliberately has no audio environment. With authoring
// installed, exercise real commands and actual audio in a disposable project.
test('compose, check and build automatically challenge the playback map', {
  skip:!existsSync(join(root,'.yardbird/audio/bin/python'))
},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'yardbird-downbeats-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await cp(join(root,'scripts'),join(dir,'scripts'),{recursive:true});
  await mkdir(join(dir,'.yardbird'));
  for(const name of ['src','node_modules','tools','.yardbird/audio','.yardbird/bin']){
    if(existsSync(join(root,name)))await symlink(join(root,name),join(dir,name),'dir');
  }
  const run=(script,...args)=>{
    const r=spawnSync(process.execPath,['scripts/'+script+'.mjs',...args],{cwd:dir,encoding:'utf8'});
    return {code:r.status,log:r.stdout+r.stderr};
  };
  const id='automatic';
  const create=run('compose',id,join(root,'examples/author/sequence.json'));
  assert.equal(create.code,0,create.log);
  assert.match(create.log,/Downbeats .*supported/);
  const check=run('lesson','check',id);
  assert.equal(check.code,0,check.log);
  assert.match(check.log,/cached/);
  const manifest=join(dir,'my-lessons',id,'lesson.json');
  const data=JSON.parse(await readFile(manifest,'utf8'));
  data.lesson.spineBands.practice.recordedScore.bandOffset=60/spec.tempoBpm;
  await writeFile(manifest,JSON.stringify(data));
  for(const r of [run('lesson','check',id),run('build-classroom',id)]){
    assert.notEqual(r.code,0,r.log);
    assert.match(r.log,/Downbeat mismatch/);
  }
  assert.ok(!existsSync(join(dir,'dist-classroom')));
  const index=JSON.parse(await readFile(join(dir,'.yardbird/work/downbeats',id,'index.json')));
  assert.equal(index.results[0].decision,'mismatch');
});
