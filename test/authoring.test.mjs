import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compose} from '../scripts/compose.mjs';
import {presentationChapters,validateProject} from '../src/model.mjs';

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

test('one opening, contents and grouped independent exercise maps',()=>{
  const chapter=(id,topic=id)=>({...plan,id,topic,exercises:[{...plan.exercises[0],id}]});
  const opening={...chapter('ear'),role:'recording'};
  const call=chapter('call','trade'), reply=chapter('reply','trade');
  const build=(...chapters)=>compose('session',{title:'Leave room',chapters}).lesson;
  const lesson=build(opening,call,reply);
  assert.deepEqual(presentationChapters(lesson.slides).map(c=>c.slides.length),[1,1,2]);
  assert.equal(lesson.spineBands.ear.recordedScore.melodyFile,lesson.spineBands.ear.file);
  assert.equal(lesson.spineBands.reply.recordedScore.melodyFile,undefined);
  assert.throws(()=>build(opening,call,{...reply,duration:.1}));
  assert.throws(()=>build(opening,call,call));
  assert.throws(()=>build(opening,call,chapter('gap'),reply));
});

test('listening opener, looped warm-up and new reply on the same recorded take',()=>{
  const opening={id:'start',band:plan.band,duration:12,listen:{id:'listen',title:'Hear it',cue:'Sing the pickup.',start:1,end:10}};
  const first={...plan,id:'guide',topic:'answers',exercises:[{...plan.exercises[0],loop:true,from:1,to:2,
    warmup:{tonic:'F',scale:'major',changes:'F7|Bb7'}}]};
  const reply={...plan,id:'answer',topic:'answers',shareWith:'guide',score:'reply.musicxml',exercises:[plan.exercises[2]]};
  const build=(...chapters)=>compose('listen-first',{title:'Leave room',chapters}).lesson;
  const lesson=build(opening,first,reply);
  assert.equal(lesson.slides[0].kind,'listen');
  assert.equal(lesson.slides[2].blocks[0].type,'keyWarmup');
  assert.equal(lesson.slides[2].loopRange,true);
  assert.equal(lesson.slides[3].practiceRoom,'guide');
  assert.equal(lesson.slides[3].scoreOnSameGrid,'media/reply.musicxml');
  assert.throws(()=>build({...opening,duration:5},first));
  assert.throws(()=>build(opening,first,{...reply,band:'other.mp3'}));
  assert.throws(()=>build(opening,first,{...reply,bar_times:plan.bar_times.map(t=>t*.99)}));
});

test('illustrated practice and separate source playback stay local and distinct',()=>{
  const project=compose('turnaround',plan);
  const {lesson}=project;
  const slide=lesson.slides[0];
  const sleeve=lesson.sleeve={image:'media/cover.webp',title:'Play the gaps',subtitle:'Answer the pickup.',
    listen:'Hear the first bar',ink:'#000000',paper:'#f9dc80'};
  const ref=slide.sourceExcerpt={file:'media/original.m4a',label:'Quartet',startAt:0,stopAt:5};
  assert.doesNotThrow(()=>validateProject(project));
  for (const invalid of [{file:'https://example.org/song.mp3'},{file:'media/../song.mp3'},
    {startAt:-1},{stopAt:0},{stopAt:Infinity},{cue:{}}]){
    slide.sourceExcerpt={...ref,...invalid};
    assert.throws(()=>validateProject(project),/original recording/);
  }
  slide.sourceExcerpt=ref;
  for (const invalid of [{image:'media/original.mp3'},{image:'../cover.webp'},{ink:'red'},{subtitle:''}]){
    lesson.sleeve={...sleeve,...invalid};
    assert.throws(()=>validateProject(project),/cover image/);
  }
  lesson.sleeve=sleeve;
  ref.file=lesson.spineBands.practice.file;
  slide.loopRange=true;
  slide.audioCue={start:4,end:8};
  assert.throws(()=>validateProject(project),/separate backing/);
  slide.audioCue={start:5,end:8};
  assert.doesNotThrow(()=>validateProject(project));
  slide.loopRange=false;
  assert.throws(()=>validateProject(project),/separate backing/);
});

test('the chord drill keeps the flattened fifth from the written turnaround',async()=>{
  const {chordPractice}=await import('../src/key-warmup.mjs');
  assert.deepEqual(chordPractice('A7b5').scaleNotes,['A','C♯','E♭','G']);
  assert.deepEqual(chordPractice('D7♭5').scaleNotes,['D','F♯','A♭','C']);
});
