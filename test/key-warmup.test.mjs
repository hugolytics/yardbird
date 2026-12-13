import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {keyWarmup} from '../src/key-warmup.mjs';
import {presentationChapters,validateProject} from '../src/model.mjs';
import {spineBand} from '../src/spine-band.mjs';

for (const name of ['project','montuno','montuno-solo','blues-news']) test(name+' warm-ups have readable scores, backings or explicit score-only practice and reachable return links',()=>{
  const {lesson}=validateProject(JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url))));
  const route=presentationChapters(lesson.slides);
  const seen=new Set();
  for(const column of route) for(const slide of column.slides) {
    if(slide.keyIntro) assert.ok(seen.has(slide.keyIntro),slide.id);
    const block=slide.blocks.find(b=>b.type==='keyWarmup');
    if(!block) continue;
    seen.add(slide.id);
    const band=spineBand(lesson,column,slide,0,{});
    if(slide.scoreOnly) {
      assert.equal(slide.id,'montuno-compound-one-key');
      assert.equal(band,null);
      assert.match(block.props.cue,/^Score only/);
    } else if(!band) assert.ok(slide.blocks.find(b=>b.type==='track')?.props.file || lesson.chapterTakes?.[slide.streamRoom ?? column.key]?.length,slide.id);
    else {
      assert.ok(existsSync(new URL('../public/'+band.file,import.meta.url)),band.file);
      assert.ok(band.end>band.start && !band.bars,slide.id);
      if(block.props.phraseScore) {
        assert.equal(band.recordedScore.score,block.props.phraseScore);
        assert.equal(band.guide,band.recordedScore.melodyFile);
      } else assert.ok(!band.guide,slide.id);
    }
    for(const shift of band?.keys ? band.keys.map(([n])=>n) : [0]) {
      const chart=keyWarmup(block.props,shift);
      assert.ok(chart.xml.includes('<pitch>') && !chart.xml.includes('undefined'),slide.id);
      assert.equal(chart.scaleNotes[0],chart.scaleNotes.at(-1),slide.id);
      assert.ok(chart.chords.every(c=>c.notes.length),slide.id);
    }
  }
  assert.ok(seen.size>=3);
});

test('Corner Pocket Relay distinguishes the passing bass from a chord and spells its jazz turnaround',()=>{
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  const opening=lesson.slides.findIndex(s=>s.id==='fresh-relay');
  const chart=keyWarmup(lesson.slides[opening].blocks[0].props);
  assert.deepEqual(chart.scaleNotes,['D','E','F♯','G','A','B','C','D']);
  assert.deepEqual(chart.bars[5],['G♯bass']);
  assert.deepEqual(chart.chords.find(c=>c.symbol==='B7').notes,['B','D♯','F♯','A']);
  assert.equal(lesson.slides[opening+1].sharedBacking,'fresh-relay');
});

test('Relay loops individual recorded bars and shows the matching alto material',async()=>{
  const {chordPractice}=await import('../src/key-warmup.mjs');
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  const chapter=presentationChapters(lesson.slides).find(c=>c.key==='fresh-relay');
  const form=keyWarmup(chapter.slides[0].blocks[0].props);
  for (const take of lesson.spineBands['fresh-relay'].recordings) {
    for(const slide of chapter.slides.filter(s=>s.chapter===chapter.key)) {
      const band=spineBand(lesson,chapter,slide,0,{recording:take.file});
      assert.equal(band.file,take.file);
      assert.equal(band.barTimes.length,form.bars.length+1);
      assert.ok(band.barTimes.slice(1).every((t,i)=>t>band.barTimes[i]));
    }
  }
  assert.deepEqual(chordPractice('G7').scaleNotes,['G','A','B','C','D','E','F','G']);
  assert.deepEqual(chordPractice('Em7').scaleNotes,['E','F♯','G','A','B','C♯','D','E']);
  assert.deepEqual(chordPractice('G♯bass').scaleNotes,['G♯']);
});

test('the shared Relay lesson exposes only its selected recordings',()=>{
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  const chapter=presentationChapters(lesson.slides).find(c=>c.key==='fresh-relay');
  const band=spineBand(lesson,chapter,chapter.slides[0],0,{});
  assert.deepEqual(band.recordings.map(r=>r.file),[
    'media/corner-pocket-relay-rhythm.mp3','media/corner-pocket-relay.mp3'
  ]);
});
