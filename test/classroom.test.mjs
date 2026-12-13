import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,cp,symlink,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readLesson,starter} from '../scripts/personal-lesson.mjs';
import {copyLesson} from '../scripts/lesson-assets.mjs';
import {spineBand} from '../src/spine-band.mjs';

test('a classroom exports the selected files, omits comments and rejects collisions',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'yardbird-class-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const folder=pathToFileURL(join(dir,'source')+'/');
  await cp(starter('half-step'),folder,{recursive:true});
  const project=await readLesson(folder);
  const out=join(dir,'out'), seen=new Map();
  project.comments=[{text:'teacher only'}];
  project.lesson.sourcePages=['media/scan.png'];
  await writeFile(new URL('media/not-assigned.mp3',folder),'other lesson');
  await copyLesson(project,folder,out,'lessons/half-step.json',seen);
  assert.deepEqual((await readdir(join(out,'media'))).sort(),['half-step.musicxml','relay.mp3']);
  const result=JSON.parse(await readFile(join(out,'lessons/half-step.json')));
  assert.deepEqual(result.comments,[]);
  assert.equal(result.lesson.sourcePages,undefined);
  const other=pathToFileURL(join(dir,'second')+'/');
  await cp(folder,other,{recursive:true});
  await writeFile(new URL('media/relay.mp3',other),'different audio');
  await assert.rejects(copyLesson(project,other,out,'lessons/second.json',seen),/unique filename/);
  await symlink(join(dir,'source/media/relay.mp3'),join(dir,'second/media/link.mp3'));
  project.lesson.tracks.backing='media/link.mp3';
  await assert.rejects(copyLesson(project,other,out,'lessons/second.json'),/file type/);
});

test('both public lessons have recorded bar maps for every displayed score',async()=>{
  for(const name of ['side-door','half-step']){
    const {lesson}=await readLesson(starter(name));
    for(const slide of lesson.slides){
      const band=spineBand(lesson,{},slide,0,{});
      const {file,from,to}=slide.blocks.find(b=>b.type==='engravedExcerpt').props;
      assert.equal(band.recordedScore.score,file);
      assert.equal(band.start,band.recordedScore.bars[from-1][1]);
      assert.equal(band.end,band.recordedScore.bars[to]?.[1]??band.recordedScore.end);
    }
  }
  assert.match(await readFile(new URL('media/half-step.musicxml',starter('half-step')),'utf8'),/<chromatic>0<\/chromatic>/);
});
