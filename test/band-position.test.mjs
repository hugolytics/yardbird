import test from 'node:test';
import assert from 'node:assert/strict';
import {matchingLoop,matchingTime,positionLabel} from '../src/band-position.mjs';

test('switch recordings on the same beat, including a shorter second take',()=>{
  assert.equal(matchingTime([1,3,7,9],[0,2,4],5),3);
  assert.equal(matchingTime([1,3,7,9],[0,2,4],8),1);
  assert.equal(matchingTime([1,3,7,9],[0,2,4],.5),undefined);
  assert.equal(matchingTime([1,3,7,9],[0,2,4],9),undefined);
});
test('label only measured bars and count a continuous vamp in pairs',()=>{
  const band={barTimes:[1,3,5,7,9]};
  assert.equal(positionLabel(band,0),'');
  assert.equal(positionLabel(band,5),'Bar 3');
  assert.equal(positionLabel(band,9),'');
  assert.equal(positionLabel({...band,changeTimes:[0,1,2,3,4]},3.25),'Bar 2');
});

test('staff loop keeps both bar boundaries when changing take',()=>{
  const loop={first:2,last:3,start:5,end:7,label:'Bars 2–3'};
  const times=[0,1,2,3,4,5,6,7,8];
  assert.deepEqual(matchingLoop(times,[0,2,4,6,8],loop),{...loop,start:2,end:6});
  assert.equal(matchingLoop(times,[0,1,2,3],loop),null);
  assert.equal(matchingLoop(times,undefined,loop),null);
});

test('transport names the printed bar through split chords, repeats and alternate vamps',()=>{
  const band={barTimes:[0,1,2,3,4,5,6],chartBarNumbers:[50,51,51]};
  assert.deepEqual(band.barTimes.map(t=>positionLabel(band,t)),
    ['Bar 50','Bar 51','Bar 51','Bar 50','Bar 51','Bar 51','']);
  assert.equal(positionLabel({...band,changeTimes:[0,1,2,3,4]},2.5),'Bar 50');
});

test('full playback can start at zero while keeping a measured phrase for looping',async()=>{
  const {nativeTakeBand}=await import('../src/spine-band.mjs');
  const band=nativeTakeBand({file:'media/test.mp3',barTimes:[28,30,32,34,36],fromStart:true},{first:2,last:3});
  assert.equal(band.fromStart,true);
  assert.deepEqual(band.barTimes,[30,32,34]);
  assert.equal(band.start,30);
  assert.equal(band.end,34);
});
