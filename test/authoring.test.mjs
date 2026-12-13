import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compose} from '../scripts/compose.mjs';
import {presentationChapters} from '../src/model.mjs';

const plan=JSON.parse(await readFile(new URL('../examples/author/sequence.json',import.meta.url)));
test('compose builds an independent three-pass sequence over measured audio',()=>{
  const {lesson,comments}=compose('hold-the-third',plan);
  const {recordedScore:map}=lesson.spineBands.practice;
  assert.equal(lesson.id,'hold-the-third');
  assert.equal(lesson.measures.length,8);
  assert.deepEqual(comments,[]);
  assert.equal(presentationChapters(lesson.slides).length,1);
  assert.deepEqual(lesson.slides.map(s=>s.id),['two-notes','offbeat','trade']);
  assert.equal(lesson.slides[1].audioCue.start,plan.bar_times[4]);
  assert.equal(lesson.slides[1].audioCue.end,map.end);
  assert.equal(map.barFollowOnly,true);
  assert.equal(map.straight,false);
  assert.ok(map.bars.every(row=>!row[3]));
  assert.ok(!JSON.stringify(lesson).includes('../'));
});

test('reject unreviewed, incomplete or misaligned assignments',()=>{
  for(const bad of [{reviewed:false},{bar_times:[0,1,1]},{duration:1},{exercises:[]},
    {exercises:[{...plan.exercises[0],to:9}]},{score:'scan.pdf'},{band:'file.txt'}]){
    assert.throws(()=>compose('exercise',{...plan,...bad}));
  }
  assert.throws(()=>compose('../exercise',plan));
});
