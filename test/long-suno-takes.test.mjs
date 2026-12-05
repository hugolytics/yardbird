import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {longSunoTakes} from '../src/long-suno-takes.mjs';
import {embedLink} from '../src/model.mjs';

test('long practice performances replace short streams and preserve scored recordings', () => {
  const takes = ['architect-of-extensions','montuno','montuno-solo'].flatMap(name => {
    const {lesson} = JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
    return Object.values(lesson.chapterTakes).flat();
  });
  const ids = new Set();
  for (const [original, version] of Object.entries(longSunoTakes)) {
    assert.ok(takes.some(take => take.id === original && !take.file), original);
    assert.ok(version.originalSeconds < 60 && version.seconds >= 240);
    assert.ok(embedLink('https://suno.com/embed/'+version.id,'suno'));
    assert.ok(!takes.some(take => take.id === version.id) && !ids.has(version.id));
    ids.add(version.id);
  }
});
