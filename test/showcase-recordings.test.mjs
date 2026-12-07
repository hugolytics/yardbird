import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {example, readLesson} from '../scripts/personal-lesson.mjs';
import {recordedLoop} from '../src/recorded-score.mjs';

test('showcase audio, score and recorded loop use the same timeline', async () => {
  const {lesson} = await readLesson(example);
  const {groove, relay} = lesson.spineBands;
  for (const path of [groove.guide, groove.file, relay.file]) {
    const local = await readFile(new URL(path, example));
    const gallery = await readFile(new URL('../../docs/showcase/' + path.split('/').pop(), example));
    assert.deepEqual(gallery, local);
  }
  const call = groove.recordedScore;
  const score = await readFile(new URL(call.score, example), 'utf8');
  assert.equal(call.noteEvents[1].length, score.match(/<pitch>/g).length);
  assert.ok(call.noteEvents[1].every(([on, off]) => on < off && off <= call.bars[1][1]));
  const vamp = relay.recordedScore;
  assert.equal(vamp.barFollowOnly, true);
  assert.deepEqual(recordedLoop(vamp, 1, 2, 0), {start:0, end:vamp.bars[2][1]});
});
