import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {practiceIdea, ideaScore, harmonyNames, playedBeat, playedLength} from '../src/practice-ideas.mjs';
import {studyBars} from '../src/study.mjs';
import {validateProject, walkBlocks} from '../src/model.mjs';

test('the split scale and the joined scale use identical pitches and chord in every key',()=>{
  for (const harmony of Object.keys(harmonyNames)) for(let key=-5;key<=6;key++) {
    const halves=['lower','upper'].flatMap(pattern=>practiceIdea(harmony,pattern,key));
    assert.deepEqual(halves,practiceIdea(harmony,'whole',key));
    for (const bar of halves) assert.equal(bar.notes.reduce((sum,n)=>sum+n.length,0),4);
  }
});
test('written notation includes the altered notes, and the guide sounds a major sixth lower',()=>{
  const [bar]=practiceIdea('montuno-b','lower');
  assert.equal(bar.chord.written,'B7');
  assert.equal(bar.chord.concert,'D7');
  assert.deepEqual(bar.notes.map(p=>p.midi-9),[62,64,66,67]);
  assert.equal(ideaScore([bar]).match(/<accidental>sharp/g).length,2);
  const diminished=practiceIdea('montuno-leading','tones')[0];
  assert.deepEqual(diminished.notes.map(n=>n.midi),[63,66,69,72]);
  assert.equal(diminished.chord.written,'B7♭9');
});
test('the blues pickup keeps its swung timing and quick change through transposition',()=>{
  for(let key=-5;key<=6;key++) {
    const [tonic,subdominant]=practiceIdea('blues-i','pickup',key);
    assert.deepEqual([...tonic.notes,...subdominant.notes].map(n=>n.midi-9-key),[60,61,64,62]);
    assert.equal(playedBeat(tonic.notes[0]),2/3);
    assert.equal(tonic.notes[0].beat,.5);
    assert.equal((subdominant.chord.chordRoot.midi-tonic.chord.chordRoot.midi+12)%12,5);
  }
});
test('the target notes of the blues transitions survive every transposition',()=>{
  const transitions=[
    ['blues-i','guide-third',-1], ['blues-i','guide-seventh',-1],
    ['blues-i','quick-lick',-1], ['blues-iv','common-lick',0], ['blues-v','turn-lick',-2]
  ];
  for(const [harmony,pattern,interval] of transitions) for(let key=-5;key<=6;key++) {
    const [departure,arrival]=practiceIdea(harmony,pattern,key);
    assert.equal(arrival.notes[0].midi-departure.notes.at(-1).midi,interval,pattern);
  }
});
test('both local lessons validate and every referenced local score and recording is bundled',()=>{
  for (const name of ['montuno','montuno-solo','blues-news']) {
    const {lesson}=validateProject(JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url))));
    for (const slide of lesson.slides) walkBlocks(slide.blocks, block=>{
      if(block.props?.file) assert.ok(existsSync(new URL('../public/'+block.props.file,import.meta.url)),block.props.file);
    });
  }
});

test('the Montuno contents follows the opening and every practice key has a matched Suno band and guide',()=>{
  const {lesson}=JSON.parse(readFileSync(new URL('../data/montuno.json',import.meta.url)));
  assert.equal(lesson.slides[1].kind,'contents');
  for(const name of new Set(lesson.slides.filter(slide=>slide.kind!=='contents').map(slide=>slide.chapter))) {
    assert.ok(lesson.chapterTitles[name],name);
  }
  for(const version of lesson.practiceKeys) for(const pair of [version.tracks,version.slowTracks]) {
    for(const file of Object.values(pair)) {
      assert.match(file,/^media\/suno-/);
      assert.ok(existsSync(new URL('../public/'+file,import.meta.url)),file);
    }
  }
  for(const file of lesson.practiceBanks) assert.ok(existsSync(new URL('../public/'+file,import.meta.url)),file);
});

test('each repertoire score and alternate lick stays within its own continuous Suno take',async()=>{
  const {studyBars,studyFile}=await import('../src/study.mjs');
  const {lesson}=JSON.parse(readFileSync(new URL('../data/montuno.json',import.meta.url)));
  const {lesson:solo}=JSON.parse(readFileSync(new URL('../data/montuno-solo.json',import.meta.url)));
  Object.assign(lesson.studies,solo.studies);
  assert.deepEqual(Object.values(lesson.studies).filter(s=>s.tempos).map(s=>s.chart.length).sort((a,b)=>a-b),[8,8,12,16]);
  for(const study of Object.values(lesson.studies)) for(let key=-5;key<=6;key++){
    for(const bpm of study.tempos ?? []) assert.ok(existsSync(new URL('../public/'+studyFile(study,key,bpm),import.meta.url)));
    for(const [id,part] of Object.entries(study.parts)){
      assert.ok(part.start+part.lines.length<=study.chart.length);
      const bars=studyBars(study,id,key);
      assert.ok(bars.every(b=>b.notes.every(n=>n.beat+n.length<=4)));
      assert.ok(!ideaScore(bars).includes('undefined'));
    }
  }
});
test('The blues definition leads to the first quick-change étude and each chorus preset has local audio',()=>{
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  assert.equal(lesson.slides[1].kind,'contents');
  assert.equal(lesson.spineBands.opening.file,'media/blues-freddie.mp3');
  assert.equal(lesson.slides[2].warmupFor,'blues-listen-book');
  assert.equal(lesson.slides[3].id,'blues-listen-book');
  assert.equal(lesson.spineBands['first-etude'].guide,'media/blues-news-publisher-demo.mp3');
  for(const pair of [lesson.tracks,lesson.slowTracks,...lesson.chorusVersions.map(v=>v.tracks)]) {
    for(const f of Object.values(pair)) assert.ok(f.includes('sunday') && existsSync(new URL('../public/'+f,import.meta.url)));
  }
});

test('fresh Suno chapters keep their take across variations and reserve two bars for the player',async()=>{
  const {studyBars}=await import('../src/study.mjs');
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  const recordings=new Set();
  for(const [id,root] of [['lantern',2],['relay',5]]){
    const study=lesson.studies[id];
    const slides=lesson.slides.filter(s=>s.chapter==='fresh-'+id);
    const tracks=slides.flatMap(s=>s.blocks.filter(b=>b.type==='track'));
    assert.equal(tracks.length,1);
    assert.ok(tracks[0].props.continuesInChapter);
    recordings.add(tracks[0].props.embed);
    const opening=studyBars(study,'call',0);
    assert.equal((opening[0].chord.chordRoot.midi-9)%12,root);
    const trade=studyBars(study,'trade',0);
    assert.ok(trade[0].notes.length && trade[1].notes.length);
    assert.deepEqual(trade.slice(2,4).map(bar=>bar.notes.length),[0,0]);
    for(const part of Object.keys(study.parts)) assert.doesNotMatch(ideaScore(studyBars(study,part,0)),/undefined/);
  }
  assert.equal(recordings.size,2);
});

test('the blues presentation keeps six-bar licks and every exercise permalink',async()=>{
  const {presentationChapters}=await import('../src/model.mjs');
  const {studyBars}=await import('../src/study.mjs');
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  const route=presentationChapters(lesson.slides);
  const topics=route.filter(c=>!['opening','contents'].includes(c.key));
  assert.ok(topics.every(c=>c.slides.length>=4));
  for (const slide of lesson.slides) {
    const active=presentationChapters(lesson.slides,slide.id);
    assert.ok(active.some(c=>c.slides.includes(slide)),slide.id);
    for(const block of slide.blocks.filter(b=>b.type==='study')) {
      const study=lesson.studies[block.props.piece],part=study.parts[block.props.part];
      assert.ok(part.lines.length>=6);
      assert.ok(part.start+part.lines.length<=study.chart.length);
      const bars=studyBars(study,block.props.part,0);
      assert.ok(bars.filter(bar=>bar.notes.length).length>=6,slide.id);
      assert.ok(bars.flatMap(bar=>bar.notes).length>=12,slide.id);
      assert.ok(new Set(part.lines.filter(line=>line!=='r:8')).size>=3,slide.id);
    }
  }
  for(const [harmony,pattern] of [['blues-i','quick-lick'],['blues-iv','common-lick'],['blues-v','turn-lick']]) {
    const bars=practiceIdea(harmony,pattern,0);
    assert.equal(bars.length,6);
    assert.equal(new Set(bars.map(b=>JSON.stringify(b.notes))).size,6);
    assert.ok(bars.every(b=>b.notes.length && b.notes.every(n=>n.beat+n.length<=4)));
  }
});

test('the blues variations engrave and sound triplets and sixteenths at their written positions',()=>{
  const {lesson}=JSON.parse(readFileSync(new URL('../data/blues-news.json',import.meta.url)));
  const tripletBar=studyBars(lesson.studies.after,'chain',0)[1];
  const triplet=tripletBar.notes.filter(n=>n.length===1/3);
  assert.deepEqual(triplet.map(n=>Math.round(playedBeat(n)*12)),[24,28,32]);
  const xml=ideaScore([tripletBar]);
  assert.equal((xml.match(/<time-modification>/g) ?? []).length,3);
  assert.match(xml,/<tuplet type="start"\/>/);
  assert.match(xml,/<tuplet type="stop"\/>/);
  const sixteenths=studyBars(lesson.studies['hummin-replies'],'release',0)[0];
  assert.equal(sixteenths.notes.filter(n=>n.length===.25).length,4);
  assert.match(ideaScore([sixteenths]),/<type>16th<\/type>/);
  assert.match(ideaScore([sixteenths]),/<articulations><accent\/><\/articulations>/);
  for (const study of Object.values(lesson.studies)) for (const part of Object.keys(study.parts)) {
    const bars=studyBars(study,part,0);
    for(const bar of bars) {
      const events=bar.notes;
      for(let i=1;i<events.length;i++) assert.ok(playedBeat(events[i])+1e-8>=playedBeat(events[i-1])+playedLength(events[i-1]));
      const durations=[...ideaScore([bar]).matchAll(/<duration>(\d+)<\/duration>/g)];
      assert.equal(durations.reduce((sum,m)=>sum+Number(m[1]),0),48);
    }
  }
});
