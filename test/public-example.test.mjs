import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateProject} from '../src/model.mjs';
import {recordedLoop,scoreMoment} from '../src/recorded-score.mjs';

const root=new URL('../examples/side-door/',import.meta.url);
test('Side Door ships an alto chart and two mixes on the same four-bar timeline', async()=>{
  const {lesson}=validateProject(JSON.parse(await readFile(new URL('lesson.json',root),'utf8')));
  const band=lesson.spineBands.groove;
  const {recordedScore:map}=band;
  for(const name of [band.guide,band.file])assert.ok((await readFile(new URL(name,root))).length>0);
  const score=await readFile(new URL(map.score,root),'utf8');
  assert.equal((score.match(/<measure number=/g)??[]).length,map.bars.length);
  assert.deepEqual(recordedLoop(map,3,4,0),{start:map.bars[2][1],end:map.end});
  assert.equal(scoreMoment(map,map.bars[2][1],false).bar,3);
  assert.deepEqual(scoreMoment(map,5.25,true),scoreMoment(map,5.25,false));
});
