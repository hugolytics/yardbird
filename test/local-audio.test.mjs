import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateProject,embedLink} from '../src/model.mjs';
import {localAudioSnapshot} from '../hosting/local-audio.mjs';

test('a remote player cannot stand in for a practice recording',()=>{
  const project=JSON.parse(readFileSync(new URL('../examples/side-door/lesson.json',import.meta.url)));
  project.lesson.chapterTakes={groove:[{id:'one'}]};
  assert.throws(()=>validateProject(project), /local media/);
  project.lesson.chapterTakes.groove[0].file='media/test.mp3';
  assert.doesNotThrow(()=>validateProject(project));
  assert.equal(embedLink('https://suno.com/embed/'+'f'.repeat(36),'suno'),undefined);
  assert.ok(embedLink('https://www.youtube-nocookie.com/embed/abcdefghijk','youtube'));
});

test('older saved lessons pick up local audio without overwriting owner edits',()=>{
  const project = (take,props)=>({revision:7,lesson:{id:'song',chapterTakes:{groove:[take]},
    slides:[{id:'a',blocks:[{id:'track',type:'track',props}]}]}});
  const old=project({id:'old'},{embed:'legacy',label:'My title'});
  const next=project({id:'new',replaces:'old',file:'media/b.mp3'},{file:'media/a.mp3'});
  const result=localAudioSnapshot(old,next);
  assert.deepEqual(result.lesson.slides[0].blocks[0].props,{label:'My title',file:'media/a.mp3'});
  assert.equal(result.lesson.chapterTakes.groove[0].file,'media/b.mp3');
  assert.equal(result.revision,7);
});

test('the installed app opens at the library with its own icons',()=>{
  const base=new URL('../public/',import.meta.url);
  const manifest=JSON.parse(readFileSync(new URL('manifest.webmanifest',base),'utf8'));
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.start_url,'./');
  for(const image of manifest.icons) {
    const png=readFileSync(new URL(image.src,base));
    assert.equal(image.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20));
  }
});
