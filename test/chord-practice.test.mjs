import test from 'node:test';
import assert from 'node:assert/strict';
import {chartBand, chartSlots, staffSpan, changeWindow, changeMap, timedChart, validVamp} from '../src/chord-practice.mjs';
import {keyWarmup, guideStudy} from '../src/key-warmup.mjs';
import {scoreMoment, recordedLoop} from '../src/recorded-score.mjs';

const props={tonic:'D',scale:'Mixolydian',changes:'D7|G7|D7|D7|G7|G♯bass|D7|B7|Em7|A7|D7|A7'};
const chart=keyWarmup(props);
const times=Array.from({length:13},(_,i)=>.5+i*1.6);
const band={file:'media/band.mp3',start:times[0],end:times.at(-1),barTimes:times};
const vamp={file:'media/pair.mp3',barTimes:[.02,1.58,3.18,4.76,6.31,7.88,9.49],tempo:152};
const study={file:'media/line.musicxml',swing:true,vamp};

test('widen a written bar to two, three or four complete measures, including split chords',()=>{
  const bars=[['D7'],['G7'],['D7'],['Am7','D7'],['G7']];
  const slots=chartSlots(bars,8);
  assert.deepEqual(slots.slice(3,5).map(c=>[c.bar,c.beat]),[[11,1],[11,3]]);
  assert.deepEqual(changeWindow(slots,4,2),{index:3,endIndex:5,label:'Bars 11–12'});
  assert.deepEqual(changeWindow(slots,2,3),{index:2,endIndex:5,label:'Bars 10–12'});
  assert.deepEqual(changeWindow(slots,5,4),{index:1,endIndex:5,label:'Bars 9–12'});
  assert.equal(changeWindow(slots,0,6),null);
});

test('recording swaps retain the entire selected span on the new chart clock',()=>{
  const staffLoop={index:1,endIndex:3,start:0,end:1};
  const cut=chartBand({...band,staffLoop},props);
  assert.equal(cut.staffLoop.start,times[1]);
  assert.equal(cut.staffLoop.end,times[4]);
  const whole=chartBand({...band,staffLoop:{index:null}},props);
  assert.equal(whole.staffLoop.start,band.start);
  assert.equal(whole.staffLoop.end,band.end);
  const scoreLoop={first:3,last:4,start:1,end:3};
  assert.deepEqual(chartBand({...band,staffLoop:scoreLoop}).staffLoop,scoreLoop);
});

test('the alternate band runs through every measured pair and returns to the original for wider cuts',()=>{
  const withStudy={...props,changeStudy:study};
  const playing=chartBand({...band,staffLoop:{index:0,endIndex:1,vamp:true}},withStudy);
  assert.equal(playing.file,vamp.file);
  assert.equal(playing.staffLoop.end,9.49);
  const map=changeMap(study,playing,chart.bars);
  assert.deepEqual(map.bars.map(b=>b[0]),[1,2,1,2,1,2]);
  assert.equal(scoreMoment(map,4.8,true).bar,2);
  assert.equal(scoreMoment(map,4.8,true).sounds,false);
  assert.deepEqual(recordedLoop(map,1,1,3.5),{start:3.18,end:4.76});
  const wider=chartBand({...band,staffLoop:{index:0,endIndex:2}},withStudy);
  assert.equal(wider.file,band.file);
  assert.equal(wider.staffLoop.end,times[3]);
  assert.equal(changeMap(study,wider,chart.bars).bars.length,12);
});

test('a cut never plays the vamp under a different key or bar pair or an invalid timing map',()=>{
  assert.equal(validVamp({...vamp,barTimes:[0,1,2,3]}),false);
  assert.equal(validVamp({...vamp,barTimes:[0,2,1,3,4]}),false);
  assert.equal(validVamp({...vamp,file:'https://example.test/a.mp3'}),false);
  const withStudy={...props,changeStudy:study};
  const pair={index:0,endIndex:1,vamp:true};
  assert.equal(chartBand({...band,keys:[1],staffLoop:pair},withStudy,1).file,band.file);
  assert.equal(chartBand({...band,staffLoop:{...pair,index:1,endIndex:2}},withStudy).file,band.file);
});

test('guide tones move from the third to the seventh, passing bass stays a bass note',()=>{
  const study=guideStudy([['D7'],['G7','D7'],['G♯bass']]);
  assert.deepEqual(study.targets,['F♯','F','F♯','G♯']);
  assert.equal(study.xml.match(/<measure /g).length,3);
  assert.equal(study.xml.match(/<pitch>/g).length,4);
});

test('only marked complete repeats can reuse a shorter printed chart',()=>{
  const take={barTimes:[0,1.3,2.4,3.8,5.1]};
  assert.equal(timedChart(take,2),false);
  assert.equal(timedChart({...take,repeatBacking:true},2),true);
  assert.equal(timedChart({...take,repeatBacking:true},3),false);
  assert.equal(timedChart({barTimes:[0,1,1,3]},3),false);
  const map=changeMap(null,take,[['D7'],['G7']]);
  assert.equal(map.score,'inline-changes');
  assert.deepEqual(map.bars.map(b=>b[0]),[1,2,1,2]);
});

test('split chords keep their own audio boundary without inventing extra printed bars',()=>{
  const take={barTimes:[0,1.5,2.3,3]};
  const map=changeMap(null,take,[['D7'],['Em7','A7']]);
  assert.deepEqual(map.bars,[[1,0,4,false],[2,1.5,4,false]]);
  assert.equal(scoreMoment(map,2.4,true).bar,2);
  assert.equal(chartBand({...take,staffLoop:{index:1}},props).staffLoop.end,2.3);
});

test('staff selections retain the measured pass and printed bar offset on a repeated chart',()=>{
  const take={barTimes:[0,1.3,2,2.7,4.1,4.75,5.5],repeatBacking:true};
  const slots=chartSlots([['D7'],['Em7','A7']],50);
  const props={firstBar:50,changes:'D7 | Em7 A7'};
  const span=staffSpan(slots,{first:2,last:2,start:4.1,end:5.5});
  const selected=chartBand({...take,staffLoop:span},props);
  assert.deepEqual(selected.chartBarNumbers,[50,51,51]);
  assert.deepEqual(selected.staffLoop,{first:2,last:2,start:4.1,end:5.5,index:1,endIndex:2,label:'Bar 51'});
  const both=staffSpan(slots,{first:1,last:2,start:2.7,end:5.5});
  assert.equal(both.label,'Bars 50–51');
  assert.equal(chartBand({...take,staffLoop:both},props).staffLoop.start,2.7);
  assert.equal(chartBand({...take,staffLoop:{index:1,endIndex:2}},props).staffLoop.start,1.3);
});
