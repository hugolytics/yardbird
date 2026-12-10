import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scoreMoment} from '../src/recorded-score.mjs';
import {rangeFor, presentationChapters} from '../src/model.mjs';
import {scorePages} from '../src/score-layout.mjs';

const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
test('the shuffle trade is a single twelve-bar stop at the three wider densities',()=>{
  const slides=presentationChapters(lesson.slides,'blues-echo-1').flatMap(c=>c.slides);
  const index=slides.findIndex(s=>s.id==='blues-echo-1');
  assert.equal(slides[index+1].id,'blues-chorus');
  assert.equal(rangeFor(lesson,slides[index].blocks[0].props).length,12);
  for (const width of [3,4,5]) assert.equal(scorePages(12,1,12,width,Math.ceil(12/width)).length,1);
});
test('both étude mixes visit every scored bar, including repeated bars',()=>{
  for (const band of Object.values(lesson.spineBands).filter(b=>b.recordedScore)) {
    const map=band.recordedScore;
    assert.ok(band.file && band.guide);
    assert.ok(new Set(map.bars.map(([bar])=>bar)).size<map.bars.length);
    for (const [i,[bar,t]] of map.bars.entries()) {
      const end=map.bars[i+1]?.[1]??map.end;
      assert.ok(end>t);
      for (const backing of [true,false]) {
        const moment=scoreMoment(map,(t+end)/2+(backing?map.bandOffset:0),backing);
        assert.equal(moment.bar,bar);
        assert.ok(Math.abs(moment.beat-2)<.00001);
      }
    }
    assert.equal(scoreMoment(map,0,false),null);
    assert.equal(scoreMoment(map,map.end+1,false),null);
  }
});

test('Sunday workouts and Back Porch choruses are playable by swiping from the permanent links',async()=>{
  const {spineBand,sourceCycleTime}=await import('../src/spine-band.mjs');
  const chapters=presentationChapters(lesson.slides);
  const shuffle=chapters.find(c=>c.key==='shuffle-room'),porch=chapters.find(c=>c.key==='porch');
  for(const harmony of ['i','iv','v']){
    const id='blues-'+harmony+'-tones',index=shuffle.slides.findIndex(s=>s.id===id);
    for(const variant of ['lower','upper','whole']) assert.equal(lesson.slideAliases['blues-'+harmony+'-'+variant],id);
    const band=spineBand(lesson,shuffle,shuffle.slides[index],0,{});
    assert.equal(band.bars.length,8);
    assert.ok(band.bars.every(b=>b.chord.written===band.bars[0].chord.written));
    assert.equal(shuffle.slides[index+1].id,'blues-'+harmony+'-resolve');
  }
  const whole=shuffle.slides.find(s=>s.id==='sunday-full-line');
  const band=spineBand(lesson,shuffle,whole,2,{group:'shuffle-room',tempo:72});
  assert.equal(band.bars.length,12);assert.equal(band.rate,.75);
  assert.equal(sourceCycleTime(band,31.25),31.25);
  assert.equal(sourceCycleTime(band,32.5),2.5);
  assert.equal(sourceCycleTime(band,242.5),Infinity);
  assert.ok(porch.slides.filter(s=>s.blocks[0].type==='study' && lesson.studies.porch.parts[s.blocks[0].props.part].lines.length===8).length>=6);
});

test('Blues News follows the performed first ending before returning to bar two',async()=>{
  const {performedBars}=await import('../src/performed-form.mjs');
  const map=lesson.spineBands['first-etude'].recordedScore;
  assert.deepEqual(performedBars(map.sections,map.bars.map(([,t])=>t)),map.bars);
  for(const backing of [false,true]){
    const offset=backing?map.bandOffset:0;
    for(const [time,bar] of [[21.53,13],[23.10,2],[36.6,11],[39.59,14],[124.50,9],[126,10]]){
      assert.equal(scoreMoment(map,time+offset,backing).bar,bar);
    }
  }
  assert.throws(()=>performedBars([{from:2,to:13}],[1,2]));
});

test('rhythm studies use separate matched mixes and leave the written answer bars open', async () => {
  const {spineBand}=await import('../src/spine-band.mjs');
  for(const [file,room,length] of [['project','bossa-rhythm-choruses',16],['montuno','tres-rhythm-choruses',12]]){
    const {lesson}=JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url)));
    const slides=lesson.slides.filter(slide=>slide.practiceRoom===room);
    assert.equal(slides.length,3);
    for(const [i,slide] of slides.entries()){
      const band=spineBand(lesson,{key:slide.chapter},slide,0,{});
      const excerpt=slide.blocks.find(b=>b.type==='engravedExcerpt').props;
      assert.equal(band.group,room);
      assert.notEqual(band.file,band.guide);
      assert.equal(band.recordedScore.melodyFile,band.guide);
      assert.equal(excerpt.file,band.recordedScore.score);
      assert.equal(excerpt.from,1+i*length);
      assert.equal(excerpt.to,(i+1)*length);
      assert.equal(scoreMoment(band.recordedScore,band.start+.01,false).bar,excerpt.from);
      if(band.recordedScore.barFollowOnly){
        assert.equal(band.guide,undefined);
        assert.equal(band.recordedScore.noteEvents,undefined);
      }else if(i===2){
        for(let bar=excerpt.from;bar<=excerpt.to;bar++){
          const events=band.recordedScore.noteEvents[bar] ?? [];
          assert.equal(events.length===0,(bar-excerpt.from)%4>=2);
        }
      }
    }
  }
});

test('the six-chorus guide follows only the printed bars it actually plays',()=>{
  const {lesson}=JSON.parse(readFileSync(new URL('../data/project.json',import.meta.url)));
  const map=lesson.spineBands['take-six'].recordedScore;
  assert.equal(scoreMoment(map,43,false).sounds,true);
  assert.equal(scoreMoment(map,53,false).sounds,false);
  assert.equal(scoreMoment(map,203,false).sounds,false);
});
