import test from 'node:test';
import assert from 'node:assert/strict';
import {takeBarMap,cueTime} from '../src/score-layout.mjs';
test('pickup, waltz, 6/8 and 12/8 use measured visits and written quarter durations',()=>{
  const staff={bars:[1,3,3,6].map(beats=>({beats}))};
  const visit=takeBarMap([0,.5,2,3.5,6.5,7,8.5,10,13],1,4,0,4,staff);
  assert.deepEqual(visit.bars.map(b=>b[2]),[1,3,3,6,1,3,3,6]);
  assert.equal(cueTime({start:3.5,end:6.5},3,6),5);
});
