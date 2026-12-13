import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {chaptersFor} from '../src/model.mjs';
import {spineBand,nativeTakeBand} from '../src/spine-band.mjs';
const docs=['montuno','montuno-solo'].map(id=>JSON.parse(readFileSync(new URL('../data/'+id+'.json',import.meta.url))).lesson);
const lesson={slides:docs.flatMap(l=>l.slides)};
for(const key of ['chapterTakes','spineBands','studies']) lesson[key]=Object.assign({},...docs.map(l=>l[key]));
lesson.measures=docs[0].measures;
lesson.practiceKeys=docs[0].practiceKeys;
const chapters=chaptersFor(lesson.slides);
test('each Montuno audio spine owns its source performances, including alternate mixes',()=>{
  const owners=new Set();
  const streamOwners=new Set();
  for(const [room,takes] of Object.entries(lesson.chapterTakes)){
    if(chapters.find(c=>c.key===room)?.slides.every(s=>s.kind==='listen'))continue;
    for (const take of takes){assert.ok(!streamOwners.has(take.id),room);streamOwners.add(take.id);}
  }
  for(const column of chapters){
    const definition=lesson.spineBands[column.key];
    if (column.slides.every(s=>s.streamRoom)) {
      for(const slide of column.slides){
        const takes=lesson.chapterTakes[slide.streamRoom];assert.ok(takes?.length,slide.id);
        for(const take of takes.filter(t=>t.file)){
          const band=nativeTakeBand(take,slide.takeBars);
          assert.ok(existsSync(new URL('../public/'+band.file,import.meta.url)));
          assert.ok(band.end>band.start && band.keyName);
          if(slide.takeBars)assert.equal(band.barTimes.length,slide.takeBars.last-slide.takeBars.first+2);
        }
      }
      continue;
    }
    if (lesson.chapterTakes?.[column.key]) {
      for (const take of lesson.chapterTakes[column.key]) {assert.ok(!owners.has(take.id));owners.add(take.id);}
      assert.ok(column.slides.every(s=>s.blocks.every(b=>b.type==='keyWarmup' || (b.type==='study' && lesson.studies[b.props.piece].referenceRecording))));
      continue;
    }
    if(!definition){
      assert.ok(column.slides.every(s=>s.blocks.every(b=>!['track','study','idea','practice'].includes(b.type))));
      continue;
    }
    for(const source of definition.sources){assert.ok(!owners.has(source),source);owners.add(source);}
    for(const slide of column.slides){
      const b=spineBand(lesson,column,slide,0,{});
      if(slide.streamRoom){assert.equal(b,null);assert.ok(lesson.chapterTakes[slide.streamRoom].length>=1);continue;}
      if(slide.scoreOnly){
        assert.match(slide.id,/^montuno-compound-(one-key|one|two)$/);
        assert.equal(b,null);
        assert.ok(['practice','keyWarmup'].includes(slide.blocks[0].type));
        continue;
      }
      if(slide.id==='montuno-workshop-score'){
        assert.equal(b,null);
        assert.equal(slide.blocks.length,1);
        assert.equal(slide.blocks[0].props.file,'media/montuno-worksheet.musicxml');
        assert.deepEqual(slide.jumps,['montuno-major-one','montuno-minor-one','montuno-compound-one']);
        continue;
      }
      assert.ok(existsSync(new URL('../public/'+b.file,import.meta.url)),slide.id);
      assert.ok(b.keyName && b.chords && b.end>b.start,slide.id);
      if(b.kind==='recording')for(const block of slide.blocks.filter(x=>x.type==='track'))assert.equal(block.props.file,b.file,slide.id);
    }
  }
});
test('depth changes the cue, horizontal movement changes the recording',()=>{
  const get=(id,key=0,setting={})=>{const column=chapters.find(c=>c.slides.some(s=>s.id===id));return spineBand(lesson,column,column.slides.find(s=>s.id===id),key,setting);};
  for(const room of ['bells','balcony','major-one','tres']){
    const intro='montuno-'+room+'-key';
    const slides=lesson.slides.filter(s=>s.id===intro || s.keyIntro===intro);
    assert.ok(slides.length>=4);
    for(const slide of slides){
      if(slide.practiceRoom){
        const source=lesson.chapterTakes[intro][0].id;
        assert.ok(lesson.spineBands[slide.practiceRoom].sources.includes(source));
        if(docs[0].allowSynthHorn===false){assert.equal(get(slide.id).guide,undefined);assert.ok(get(slide.id).recordedScore.barFollowOnly);}
        else assert.ok(get(slide.id).guide);
      }else{
        assert.equal(slide.streamRoom,intro);
        assert.equal(get(slide.id),null);
      }
    }
  }
  const third=lesson.slides.find(s=>s.id==='montuno-third-answer');
  assert.ok(third.streamRoom ? lesson.chapterTakes[third.streamRoom][0].file : get(third.id).file);

});
test('the blues course resolves every practice key and guide to local assets and keeps each band in one chapter',()=>{
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  const owners=new Set();
  for(const column of chaptersFor(lesson.slides)){
    const spec=lesson.spineBands[column.key];
    if(!spec)continue;
    for(const id of spec.sources){assert.ok(!owners.has(id),id);owners.add(id);}
    for(const slide of column.slides)for(const key of [-5,-4,-3,-2,-1,0,1,2,3,4,5,6]){
      const b=spineBand(lesson,column,slide,key,{});
      if(slide.sharedBacking && !spec.recordings) {
        assert.equal(b,null);
        const owner=lesson.slides.find(s=>s.id===slide.sharedBacking);
        assert.ok(owner.blocks.some(block=>block.type==='track' && block.props.file));
        assert.ok(slide.blocks.some(block=>['keyWarmup','engravedExcerpt'].includes(block.type)));
        continue;
      }
      for(const path of [b.file,b.guide].filter(Boolean))assert.ok(existsSync(new URL('../public/'+path,import.meta.url)),path);
      assert.ok(b.keyName && b.chords && b.end>b.start,slide.id);
    }
  }
  const masters=['opening','billie','parker-alice','hummin'].map(chapter=>lesson.spineBands[chapter].file);
  assert.equal(new Set(masters).size,4);
  for(const master of masters) assert.match(master,/\.mp3$/);
});

test('Suno trades keep one band across depth, transpose the lick and leave two answer bars',()=>{
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  for(const [chapter,piece] of [['porch','porch'],['after-hours','after']]){
    const column=chaptersFor(lesson.slides).find(c=>c.key===chapter);
    const opening=column.slides[0];
    const trade=column.slides.find(s=>s.blocks.some(b=>b.type==='study' && b.props.part==='trade'));
    for(let key=-5;key<=6;key++) for(const tempo of lesson.studies[piece].tempos){
      const settings={group:chapter,tempo};
      const home=spineBand(lesson,column,opening,key,settings);
      const answer=spineBand(lesson,column,trade,key,settings);
      assert.equal(home.file,answer.file);
      assert.ok(existsSync(new URL('../public/'+answer.file,import.meta.url)));
      assert.equal(answer.tempo,tempo);
      assert.deepEqual(answer.bars.slice(2,4).map(b=>b.notes.length),[0,0]);
      assert.ok(answer.bars[0].notes.length && answer.bars[1].notes.length);
      assert.equal(answer.bars[0].notes[0].midi-key,64+lesson.studies[piece].shift);
      assert.equal(answer.cycleSeconds,lesson.studies[piece].chart.length*240/tempo);
    }
  }
});

test('Montuno score follows the Rivera performance and every new trade leaves answer space',()=>{
  const slides=lesson.slides;
  const resolve=id=>{
    const slide=slides.find(s=>s.id===id);
    return spineBand(lesson,chapters.find(c=>c.key===slide.chapter),slide,0,{});
  };
  const full=resolve('montuno-horns-score');
  assert.equal(full.recordedScore.bars.length,40);
  assert.deepEqual(full.recordedScore.bars[0],[13,full.start]);
  for(const id of ['a','b','c']){
    const slide=slides.find(s=>s.id==='montuno-horn-'+id);
    const band=resolve(slide.id);
    assert.deepEqual(band.recordedScore.bars.find(([n])=>n===slide.blocks[0].props.from),[slide.blocks[0].props.from,band.start]);
  }
  for(const piece of ['thirds','bells','balcony','coro','guajeo','strings','patio','clave','cuerda','campana']){
    const lines=lesson.studies[piece].parts.trade.lines;
    assert.equal(lines.length,8);
    assert.deepEqual([2,3,6,7].map(i=>lines[i]),Array(4).fill('r:8'));
  }
  for(const id of ['montuno-minor-one-key','montuno-third-key','montuno-open-strings-key','montuno-son-patio-key']){
    const slide=slides.find(s=>s.id===id);
    const band=resolve(id) ?? nativeTakeBand(lesson.chapterTakes[slide.streamRoom][0],slide.takeBars);
    assert.ok(band.barTimes.length>=slide.blocks[0].props.changes.split('|').length+1);
    assert.equal(band.barTimes.at(-1),band.end);
  }
});

test('four scored scale warm-ups lead to two complete groove studies and old bookmarks still resolve',()=>{
  const [pocket,solo]=docs;
  const room=pocket.slides.filter(slide=>slide.chapter==='scale-room');
  assert.equal(room.length,6);
  assert.equal(room.filter(s=>s.blocks[0].type==='keyWarmup').length,4);
  for(const s of room) {
    const b=spineBand(pocket,{key:s.chapter},s,0,{});
    if(pocket.allowSynthHorn===false){
      assert.equal(b.guide,undefined);assert.ok(b.recordedScore.barFollowOnly);
      assert.equal(b.recordedScore.melodyFile,undefined);assert.equal(s.loopRange,false);assert.equal(b.fromStart,true);
    }else assert.ok(b.guide && b.file!==b.guide && b.recordedScore.melodyFile===b.guide);
    if(s.id.endsWith('-groove')){
      const staff=s.blocks.at(-1).props;
      assert.equal(staff.to-staff.from+1,12);
      for(const bar of [15,16,19,20]) assert.ok(!b.recordedScore.noteEvents?.[bar]);
    }
  }
  assert.equal(pocket.slideAliases['montuno-penta-upper'],'montuno-penta-key');
  assert.equal(pocket.linkedSlides['montuno-minor-two'].lesson,'montuno-solo');
  assert.equal(solo.slides[1].kind,'contents');
  for(const doc of docs) for(const s of doc.slides) for(const id of s.jumps??[])
    assert.ok(doc.slides.some(x=>x.id===id) || doc.linkedSlides[id],id);
});
