import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planFor, positionAt, validateProject, pinComment, applyReview } from '../src/model.mjs';
import { createStore } from '../store.mjs';
import { scorePages } from '../src/score-layout.mjs';

const fixture = () => {
  const beat = 60 / 84;
  return {
    revision:1,
    lesson:{
      id:'blue-bossa-pocket', title:'One bar in the pocket', bpm:84, trackDuration:71.979,
      tracks:{backing:'media/backing.mp3', demonstration:'media/demonstration.mp3'},
      measures:Array.from({length:12}, (_, index) => ({
        number:index + 1, image:'media/call.png',
        start:(4 + index * 8) * beat, answer:(8 + index * 8) * beat, end:(12 + index * 8) * beat,
      })),
      slides:[{
        id:'moving-the-cell', title:'Moving the cell', kind:'practice',
        blocks:[
          {id:'moving-the-cell-range', type:'practice', props:{from:4, to:6, countIn:4, cue:'Keep counting.'}},
          {id:'next-cue', type:'paragraph', props:{}, content:[]},
        ],
      }],
    },
    comments:[],
  };
};
const practice = project => project.lesson.slides.find(slide => slide.id === 'moving-the-cell').blocks.find(block => block.type === 'practice');
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, actual + ' ≠ ' + expected);

test('shortening the notation range selects the same portion of the full backing', async () => {
  const { lesson } = await fixture();
  const long = planFor(lesson, { from: 4, to: 6, countIn: 4 }, 'backing');
  const short = planFor(lesson, { from: 4, to: 4, countIn: 4 }, 'backing');
  near(long.start, 20);
  near(long.end, 37.143);
  near(short.start, long.start);
  near(short.end, 25.714);
  assert.deepEqual(short.measures.map(bar => bar.number), [4]);
  near(short.countSeconds, 60 / 84 * 4);
});

test('playback uses the track clock for calls, answers, wraps, and contextual lead-in', async () => {
  const { lesson } = await fixture();
  const practice = { from: 4, to: 6, countIn: 4 };
  const plan = planFor(lesson, practice, 'backing');
  assert.equal(positionAt(plan, 1, true).phase, 'count');
  assert.deepEqual(positionAt(plan, plan.countSeconds, false), { phase: 'call', bar: 4, trackTime: 20 });
  assert.equal(positionAt(plan, plan.countSeconds + 3, false).phase, 'answer');
  assert.equal(positionAt(plan, plan.countSeconds + plan.end - plan.start + 0.2, true).bar, 4);
  assert.equal(positionAt(plan, plan.countSeconds + plan.end - plan.start + 0.2, false).phase, 'done');
  const context = planFor(lesson, practice, 'context');
  near(context.start, 17.143);
  assert.equal(positionAt(context, .2, false).phase, 'context');
  const edge = planFor(lesson, { from: 12, to: 12, countIn: 4 }, 'context');
  near(edge.end, 71.429);
});

test('a private pin follows its block and applying it updates the exercise and review together', async () => {
  const project = await fixture();
  const target = practice(project);
  const pinned = pinComment(project, { slideId: 'moving-the-cell', blockId: target.id, bar: 4, text: 'Give me two bars to count in.' }, { id:'pilot-test', createdAt:'2026-11-22T16:00:00.000Z' });
  const slide = pinned.lesson.slides.find(item => item.id === 'moving-the-cell');
  slide.blocks.reverse();
  const { project: resolved, block } = applyReview(pinned, 'pilot-test', { countIn: 8 }, 'Changed to eight clicks.');
  assert.equal(practice(resolved).props.countIn, 8);
  assert.equal(block.id, target.id);
  assert.equal(resolved.comments[0].status, 'resolved');
  assert.equal(resolved.comments[0].bar, 4);
  assert.equal(practice(project).props.countIn, 4);
  validateProject(resolved);
});

test('the write store prevents a stale tab from overwriting an agent change', async () => {
  const original = await fixture();
  const directory = await mkdtemp(join(tmpdir(), 'blue-bossa-test-'));
  const path = join(directory, 'project.json');
  const { writeFile, rm } = await import('node:fs/promises');
  try {
    await writeFile(path, JSON.stringify(original));
    const store = createStore(path);
    const changed = structuredClone(original);
    practice(changed).props.countIn = 8;
    const saved = await store.save(changed, original.revision);
    assert.equal(saved.revision, original.revision + 1);
    await assert.rejects(store.save(original, original.revision), {status:409});
    assert.equal(practice(await store.read()).props.countIn, 8);
  } finally {
    await rm(directory, {recursive:true, force:true});
  }
});

test('a scored passage uses its own pulse and stays inside its section', () => {
  const { lesson } = fixture();
  for (const [index, section] of [['1','major'], ['2','major'], ['3','compound'], ['4','compound']]) {
    const m = lesson.measures[Number(index) - 1];
    if (section === 'compound') {
      m.start = 100 + (Number(index) - 3) * 2 * 60 / 68;
      m.end = m.start + 2 * 60 / 68;
    }
    Object.assign(m,{group:section,bpm:section === 'major' ? 84 : 68, meter:section === 'major' ? '4/4' : '6/8', answer:null});
  }
  const plan = planFor(lesson,{from:3,to:3,countIn:2},'backing');
  near(plan.beat,60/68);
  near(plan.start,100);
  near(plan.countSeconds,2*60/68);
  assert.equal(positionAt(plan,plan.countSeconds,false).phase,'play');
  near(planFor(lesson,{from:3,to:3,countIn:2},'context').start,100);
  assert.throws(() => planFor(lesson,{from:2,to:3,countIn:2},'backing'),/same practice section/);
});

test('slow matched audio uses the original score clock for notes and loops', () => {
  const {lesson} = fixture();
  const passage = {from:4, to:5, countIn:4};
  const speed = .75;
  const tracks = {backing:'media/slow-backing.mp3', demonstration:'media/slow-guide.mp3'};
  const normal = planFor(lesson,passage,'demonstration');
  const slow = planFor(lesson,passage,'demonstration',{speed,tracks});
  assert.equal(slow.file,tracks.demonstration);
  near(slow.countSeconds,normal.countSeconds / speed);
  const offset = normal.measures[1].start - normal.start + .25;
  const actual = positionAt(slow,slow.countSeconds + offset / speed,false);
  assert.equal(actual.bar,5);
  near(actual.trackTime,normal.start + offset);
  const length = (slow.end - slow.start) / speed;
  assert.equal(positionAt(slow,slow.countSeconds + length + .1,true).bar,4);
});

test('notation zoom changes line breaks without dropping the edge bars of a passage', () => {
  const normal = scorePages(24,1,24,3,3);
  assert.deepEqual(normal[0],{number:1,first:1,last:9,lineStarts:[4,7]});
  const zoomed = scorePages(24,1,24,2,2);
  assert.deepEqual(zoomed[0],{number:1,first:1,last:4,lineStarts:[3]});
  const passage = scorePages(24,9,12,1,2).filter(page => page.first >= 9 && page.last <= 12);
  assert.deepEqual(passage.map(({first,last,lineStarts}) => [first,last,...lineStarts]),[[9,10,10],[11,12,12]]);
});
