import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {presentationChapters,validateProject} from '../src/model.mjs';
import {keyWarmup,chordPractice} from '../src/key-warmup.mjs';
import {scoreMoment,recordedLoop} from '../src/recorded-score.mjs';

const project=JSON.parse(readFileSync(new URL('../data/architect-of-extensions.json',import.meta.url)));
const {lesson}=validateProject(project);
const asset=file=>existsSync(new URL('../public/'+file,import.meta.url));

test('every take room has four unique Suno recordings, a chart introduction and playable examples',()=>{
  const ids=new Set();
  for(const [key,takes] of Object.entries(lesson.chapterTakes)){
    assert.ok(takes.length>=4);
    for(const t of takes){assert.match(t.id,/^[a-f0-9-]{36}$/);assert.ok(!ids.has(t.id));ids.add(t.id);}
    const chapter=presentationChapters(lesson.slides).find(c=>c.key===key);
    assert.ok(chapter.slides[0].blocks.some(b=>b.type==='keyWarmup'));
    assert.ok(chapter.slides.slice(1).some(s=>s.blocks.some(b=>b.type==='engravedExcerpt')));
  }
});

test('each exact chart and section loop refers to its own staff and recording',()=>{
  for(const slide of lesson.slides){
    if(slide.warmupAudio){
      const props=slide.blocks.find(b=>b.type==='keyWarmup').props;
      const {bars,chords}=keyWarmup(props);
      const {barTimes,file,start,end}=slide.warmupAudio;
      assert.ok(asset(file),slide.id);
      assert.equal(barTimes.length,bars.flat().length+1,slide.id);
      assert.equal(barTimes[0],start);assert.equal(barTimes.at(-1),end);
      assert.ok(barTimes.slice(1).every((t,i)=>t>barTimes[i]));
      for(const c of chords)assert.ok(chordPractice(c.symbol).scaleNotes.length);
    }
    const p=lesson.recordingPairs[slide.recordingPair];
    if(!p)continue;
    assert.ok(asset(p.file)&&asset(p.guide)&&asset(p.recordedScore.score),slide.id);
    assert.ok(slide.blocks.some(b=>b.props.file===p.recordedScore.score));
    const {start,end}=slide.audioCue;
    assert.ok(start<end && end<=p.recordedScore.end+.001,slide.id);
  }
  const recado=lesson.recordingPairs['recado-full'].recordedScore;
  assert.equal(scoreMoment(recado,120,false).bar,57);
  assert.equal(scoreMoment(recado,240,false).bar,113);
  assert.ok(Math.abs(scoreMoment(recado,360+60/112,false).beat-1)<.00001);
  const mintzer=lesson.recordingPairs.shuffle.recordedScore;
  for(const ch of 'bcdefgh'){
    const slide=lesson.slides.find(s=>s.id==='ext-mintzer-'+ch);
    const score=slide.blocks.find(b=>b.type==='engravedExcerpt').props;
    assert.equal(score.to-score.from+1,12);
    const loop=recordedLoop(mintzer,score.from,score.to,slide.audioCue.start);
    assert.ok(Math.abs(loop.start-slide.audioCue.start)<.001 && Math.abs(loop.end-slide.audioCue.end)<.001);
  }
});
