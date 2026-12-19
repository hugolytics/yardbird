import test from 'node:test';
import assert from 'node:assert/strict';
import {arrangeBand,formPosition,validArrangement} from '../src/band-form.mjs';
import {matchingLoop,matchingTime} from '../src/band-position.mjs';
const recordedScore={score:'media/call.musicxml',barFollowOnly:true,bars:[[1,0,4],[2,2,4]]};
const take={label:'Sparse',file:'media/b.mp3',tempo:120,times:[0,1.9,4,6,8.2],changes:['Am','Dm','Bm7 E7','Am'],first:2};
test('an alternate follows its own measured bars, including the final release',()=>{
  const a=arrangeBand({recordedScore},take);
  assert.deepEqual(a.recordedScore.bars,[[1,1.9,4,false],[2,4,4,false]]);
  assert.equal(a.end,6);
  assert.equal(matchingTime([0,2,4],a.barTimes,3),5);
  assert.deepEqual(matchingLoop([0,2,4],a.barTimes,{start:2,end:4}),{start:4,end:6});
  assert.deepEqual(formPosition(take,4.999),{index:2,slot:0});
  assert.deepEqual(formPosition(take,5),{index:2,slot:1});
  assert.deepEqual(formPosition(take,6),{index:3,slot:0});
  assert.equal(formPosition(take,8.2),null);
});
test('reject incomplete charts, nonmonotone grids and out-of-range loops',()=>{
  assert.equal(validArrangement(take,recordedScore),true);
  for(const bad of [{changes:['Am']},{times:[0,1,1,2,3]},{first:4},{first:0},{tempo:0}]){
    assert.equal(validArrangement({...take,...bad},recordedScore),false);
  }
});
