import test from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {arrangeBand,formPosition,validArrangement} from '../src/band-form.mjs';
import {matchingLoop,matchingTime} from '../src/band-position.mjs';
import {cueBoundary,queueCue,playerKey,cueWhilePlaying,needsCue} from '../src/continuity.mjs';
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

test('swiping across exercises keeps the active performance player mounted',()=>{
  const first={kind:'recording',file:'band.mp3',start:3,end:9,group:'a',recordedScore};
  const next={...first,group:'b',cueWhilePaused:true,start:9,end:16,recordedScore:{...recordedScore,score:'reply.xml'}};
  assert.equal(playerKey(first),playerKey(next));
  assert.equal(needsCue(first,next,8),true);
  assert.equal(needsCue(first,next,10),false);
  assert.equal(needsCue(first,{...next,recordedScore},8),false);
  assert.equal(needsCue(first,{...next,recordedScore:{...next.recordedScore,melodyFile:first.file}},8),false);
  assert.equal(playerKey({group:'workshop',kind:'workshop'}),'workshop');
});
test('a single cue retains play, pause and pending-load intent',()=>{
  for (const paused of [true,false]){
    const player={readyState:2,currentTime:1,paused};
    cueWhilePlaying(player,null,3);
    assert.deepEqual(player,{readyState:2,currentTime:3,paused});
    assert.deepEqual(cueWhilePlaying(player,{at:1,play:!paused},5),{at:5,play:!paused});
    assert.equal(player.currentTime,3);
  }
});

test('queue downbeats and pickups on measured bars, including uneven durations',()=>{
  const times=[1,3,6,8,10];
  assert.equal(cueBoundary(times,1.8,6),3);
  assert.equal(cueBoundary(times,2.4,7),4.5);
  assert.equal(cueBoundary(times,3.8,2),4.5);
  assert.equal(cueBoundary(times,3.01,6),undefined);
  assert.equal(cueBoundary(times,0,6),undefined);
  assert.equal(cueBoundary(times,9.9,6),undefined);
  assert.equal(cueBoundary(null,7,5),undefined);
});
test('a queued cue keeps playing until the edge and cancels on pause or manual seek',()=>{
  let frame;
  const player=Object.assign(new EventTarget(),{currentTime:.75,paused:false});
  const times=[0,2,4,6,8];
  globalThis.requestAnimationFrame=fn=>{frame=fn;return 1;};
  globalThis.cancelAnimationFrame=()=>{frame=null;};
  try{
    queueCue(player,times,6);
    frame();
    assert.equal(player.currentTime,.75);
    player.currentTime=2.01;
    frame();
    assert.equal(player.currentTime,6.01);
    assert.equal(player.paused,false);
    for(const event of ['pause','seeking','emptied']){
      player.currentTime=.75;
      queueCue(player,times,6);
      player.dispatchEvent(new Event(event));
      assert.equal(frame,null);
      assert.equal(player.currentTime,.75);
    }
  }finally{
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});

test('the published example maps the written loop, changed bass, split and return',async()=>{
  const doc=await readFile(new URL('../docs/playing-beyond-the-loop.md',import.meta.url),'utf8');
  const example=JSON.parse(doc.match(/```json\n([\s\S]*?)\n```/)[1]);
  assert.ok(validArrangement(example,recordedScore));
  const cue=arrangeBand({recordedScore},example);
  const chordAt=time=>{
    const pos=formPosition(example,time);
    return pos && example.changes[pos.index].split(/\s+/)[pos.slot];
  };
  assert.deepEqual(cue.barTimes,[2.01,4.03,6.01]);
  assert.equal(chordAt(cue.start),'C7');
  assert.equal(chordAt(cue.end-.001),'Bm6');
  assert.equal(chordAt(cue.end),'C♯°7');
  assert.equal(chordAt(10.999),'C♯ø7');
  assert.equal(chordAt(11),'F♯7');
  assert.equal(chordAt(14.1),'C7');
  assert.equal(chordAt(example.times.at(-1)),null);
});
