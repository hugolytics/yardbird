import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {localMedia} from '../src/model.mjs';
import {nativeTakeBand} from '../src/spine-band.mjs';

test('the private library ships every backing and alternate as a playable asset', () => {
  for (const name of ['project','blues-news','architect-of-extensions','montuno','montuno-solo']) {
    const {lesson} = JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
    const tracks = lesson.slides.flatMap(s=>s.blocks.filter(b=>b.type==='track').map(b=>b.props));
    const takes = [...Object.values(lesson.chapterTakes ?? {}).flat(), ...lesson.slides.flatMap(s=>s.extraTakes ?? [])];
    for (const take of takes) assert.ok(nativeTakeBand(take)?.file, take.title);
    for (const item of [...tracks, ...takes]) {
      assert.ok(!item.embed && localMedia(item.file), name);
      assert.ok(existsSync(new URL('../public/'+item.file,import.meta.url)),item.file);
    }
  }
});
