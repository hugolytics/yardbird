import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitScore, takeBarMap, cueTime} from '../src/score-layout.mjs';
import {recordedLoop} from '../src/recorded-score.mjs';

test('balance whole phrases across landscape and portrait, zoom wins over automatic fitting',()=>{
  const fit=(length,width,height,extra)=>fitScore({width,height,length,density:6,...extra});
  assert.equal(fit(8,1080,415).bars,4);
  assert.equal(fit(8,730,810).bars,2);
  assert.equal(fit(12,1100,390).bars,4);
  assert.equal(fit(12,740,750).bars,3);
  assert.equal(fit(12,746,654,{density:3}).bars,3);
  assert.equal(fit(10,1160,450).bars,5);
  assert.ok(fit(10,1160,450,{density:13}).bars<5);
  assert.equal(fit(10,1160,450,{manual:2}).bars,2);
  assert.equal(fit(10,770,790,{manual:5}).bars,5);
  assert.ok(fit(60,1060,380,{manual:1}).rows<4);
  assert.equal(fit(52,1086,510).rows,4);
  assert.ok(fit(8,1086,530).pageWidth<fit(52,1086,510).pageWidth);
});

test('native backing uses consecutive measured downbeats and printed bar numbers, never note sync',()=>{
  const map=takeBarMap([1,3,5.1,7.2,9.5],15,16);
  assert.deepEqual(map.bars.map(([bar])=>bar),[15,16,15,16]);
  assert.equal(map.barFollowOnly,true);
  assert.deepEqual(recordedLoop(map,15,16,6),{start:5.1,end:9.5});
  assert.deepEqual(takeBarMap([1,3,5.1,7.2,9.5],5,6,2).bars.map(x=>x[1]),[5.1,7.2]);
  assert.equal(takeBarMap([2,4,5],1,3),null);
  assert.equal(takeBarMap([2,4,4],1,2),null);
});

test('note / rest cues interpolate in the selected recorded visit, preferring measured note starts',()=>{
  const visit={start:5,end:7};
  assert.equal(cueTime(visit,1.5,4),5.75);
  assert.equal(cueTime(visit,1.5,4,5.81),5.81);
  assert.equal(cueTime(visit,1.5,4,1.81),5.75);
  assert.equal(cueTime(visit,1,3),5+2/3);
});

test('a later exercise maps only its own excerpt on subsequent choruses',()=>{
  const map=takeBarMap([0,2,4,6,8,10,12,14,16],1,2,1,4);
  assert.deepEqual(map.bars.map(x=>x[0]),[0,1,2,0,0,1,2,0]);
  assert.deepEqual(recordedLoop(map,1,2,12),{start:10,end:14});
});
