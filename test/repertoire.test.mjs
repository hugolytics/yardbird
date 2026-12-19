import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compose} from '../scripts/compose.mjs';
import {checkDownbeats} from '../scripts/downbeats.mjs';
import {checkRepertoire} from '../scripts/repertoire.mjs';

// Tiny original lead part with a split turnaround. The accompaniment files are
// existence markers. Audio alignment has its own integration test.
const writtenBars=['Dm7','Dm7','G7','G7','Cmaj7','Cmaj7','Em7 A7','Dm7'];
function score(role) {
  const melody=['DFA','ACF','BDF','GFD','EGB','BGE','GEC','DFA'];
  if(role==='variation')melody[1]='AFC';
  const harmony=c=>'<harmony><root><root-step>'+c[0]+'</root-step></root><kind text="'+c.slice(1)+'">other</kind></harmony>';
  const note=(n,d=1)=>'<note>'+(n?'<pitch><step>'+n+'</step><octave>4</octave></pitch>':'<rest/>')+'<duration>'+d+'</duration></note>';
  return '<score-partwise><part id="lead">'+writtenBars.map((bar,i)=>{
    const [a,b]=bar.split(' '),[x,y,z]=melody[i];
    const music=role==='reply'&&i===7 ? note(null,4) : note(x)+note(y)+(b?harmony(b):'')+note(z,2);
    return '<measure number="'+(i+1)+'">'+harmony(a)+music+'</measure>';
  }).join('')+'</part></score-partwise>';
}

async function fixture(t) {
  const dir=await mkdtemp(join(tmpdir(),'yardbird-score-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const folder=pathToFileURL(dir+'/');
  await mkdir(new URL('media/',folder));
  for(const name of ['band','source'])await writeFile(new URL('media/'+name+'.wav',folder),'fixture');
  const tune={title:'Homeward',writtenBars:[...writtenBars],etude:'form'};
  const lesson={id:'example',instrument:'Piano',repertoire:[tune],spineBands:{},slides:[]};
  for(const role of ['source','form','variation','reply','chorus','recall']){
    const slide={id:role,kind:role==='source'?'listen':'practice',blocks:[],audioCue:{start:0,end:16}};
    lesson.slides.push(slide);
    tune[role]=role;
    if(role==='source'){lesson.spineBands.source={file:'media/source.wav'};continue;}
    if(role==='recall'){slide.keyIntro='form';continue;}
    const file='media/'+role+'.musicxml';
    await writeFile(new URL(file,folder),score(role));
    slide.blocks.push({type:'engravedExcerpt',props:{file,from:1,to:8}});
    lesson.spineBands[role]={file:'media/band.wav',concertChords:[...writtenBars],
      recordedScore:{score:file,barFollowOnly:true,bars:writtenBars.map((_,i)=>[i+1,2*i,4,false]),end:16}};
  }
  for(const s of lesson.slides)s.topic='home';
  tune.teachers=['form','variation'].map((slide,i)=>{
    const row={teacher:'Tutor '+i,source:'Workshop '+i,passage:'bars 1–2',idea:'Move one attack',kind:'video',slide};
    lesson.slides.find(s=>s.id===slide).blocks.push({type:'paragraph',content:[{type:'text',text:row.teacher+' · '+row.passage}]});
    return row;
  });
  return {folder,lesson,tune};
}

test('existing lessons stay optional and composer retains declared routes',async()=>{
  await checkRepertoire({});
  const spec=JSON.parse(await readFile(new URL('../examples/author/sequence.json',import.meta.url)));
  const repertoire=[{title:'Homeward',writtenBars}];
  assert.deepEqual(compose('homeward',{...spec,repertoire}).lesson.repertoire,repertoire);
  await assert.rejects(checkRepertoire({repertoire:[]}),/each standard/);
});

test('one unfolded chorus, changed line, silent answer and direct reveal pass',async t=>{
  const {lesson,folder}=await fixture(t);
  await checkRepertoire(lesson,folder);
});

test('automatic checks reject a short model, a substitute band and unsupported recall',async t=>{
  const {lesson,folder}=await fixture(t);
  lesson.slides[1].blocks[0].props.to=4;
  lesson.slides.at(-1).keyIntro='warmup';
  lesson.spineBands.chorus.concertChords[6]='A7';
  await assert.rejects(checkDownbeats(lesson,folder),error=>{
    assert.match(error.message,/whole 8-bar form, found 4/);
    assert.match(error.message,/Backing .* at bar 7/);
    assert.match(error.message,/recall .*one-tap/);
    return true;
  });
});

test('read actual events, including note durations and harmonic rhythm',async t=>{
  const {lesson,folder}=await fixture(t);
  const replace=(name,xml)=>writeFile(new URL('media/'+name+'.musicxml',folder),xml);
  await replace('variation',score('form'));
  await replace('reply',score('form'));
  await replace('chorus',score('form').replace('text="7">other</kind></harmony><note><pitch><step>C',
    'text="7">other</kind><offset>-1</offset></harmony><note><pitch><step>C'));
  await assert.rejects(checkRepertoire(lesson,folder),error=>{
    assert.match(error.message,/Change the written line/);
    assert.match(error.message,/full rest bar/);
    assert.match(error.message,/harmonic rhythm/);
    return true;
  });
});

test('no padding a study with a copied bar, no lost ending and no shared tasks across standards',async t=>{
  const {lesson,folder,tune}=await fixture(t);
  await writeFile(new URL('media/form.musicxml',folder),score('form').replaceAll(/<step>.<\/step>/g,'<step>E</step>'));
  lesson.slides[2].audioCue.end=8;
  lesson.repertoire.push({...tune,title:'Another'});
  await assert.rejects(checkRepertoire(lesson,folder),error=>{
    assert.match(error.message,/three distinct bars/);
    assert.match(error.message,/Cue omits/);
    assert.match(error.message,/Another .*own slide/);
    return true;
  });
});

test('alternate arrangements must match the actual entry, even with correct printed harmony',async t=>{
  const {lesson,folder}=await fixture(t);
  const take={file:'media/band.wav',id:'swing',title:'Swing',label:'Swing',tempo:120,
    changes:['F7',...writtenBars],first:2,times:Array.from({length:10},(_,i)=>i*2)};
  lesson.spineBands.variation.arrangements=[take,{...take,id:'second'}];
  await checkRepertoire(lesson,folder);
  take.first=1;
  await assert.rejects(checkRepertoire(lesson,folder),/variation .*Backing .* at bar 1/);
});

test('a later chorus must match the staff revealed after the blind attempt',async t=>{
  const {lesson,folder}=await fixture(t);
  lesson.slides.at(-1).audioCue={start:16,end:32};
  const band=lesson.spineBands.recall={file:'media/band.wav',
    barTimes:Array.from({length:17},(_,i)=>i*2),concertChords:[...writtenBars]};
  await checkRepertoire(lesson,folder);
  band.concertChords=[...writtenBars,...writtenBars];
  band.concertChords[14]='A7';
  await assert.rejects(checkRepertoire(lesson,folder),/recall .*Backing .* at bar 7/);
});

test('convert a concert backing to the written key and reject a shortened chorus',async t=>{
  const {lesson,folder}=await fixture(t);
  lesson.instrument='E♭ alto';
  for(const band of Object.values(lesson.spineBands))if(band.concertChords)
    band.concertChords=['Fm7','Fm7','B♭7','B♭7','E♭maj7','E♭maj7','Gm7 C7','Fm7'];
  await checkRepertoire(lesson,folder);
  lesson.slides.find(s=>s.id==='chorus').blocks[0].props.to=2;
  await assert.rejects(checkRepertoire(lesson,folder),/chorus .*whole 8-bar form/);
});

test('research must reach a credited, distinct, scored study within the tune',async t=>{
  const {lesson,folder,tune}=await fixture(t);
  const [a,b]=tune.teachers;
  tune.teachers=[];
  await assert.rejects(checkRepertoire(lesson,folder),/two independent teachers/);
  tune.teachers=[a,{...b,slide:'source'}];
  await assert.rejects(checkRepertoire(lesson,folder),/playable study/);
  tune.teachers=[a,{...b,teacher:'Someone else'}];
  await assert.rejects(checkRepertoire(lesson,folder),/Show the teacher/);
  tune.teachers=[a,{...b,source:a.source}];
  await assert.rejects(checkRepertoire(lesson,folder),/two independent teachers/);
  tune.teachers=[a,b];
  lesson.slides[2].topic='a-single-variation';
  await assert.rejects(checkRepertoire(lesson,folder),/Go deeper/);
});

test('a PDF link cannot replace a local transcription with an audible example',async t=>{
  const {lesson,folder,tune}=await fixture(t);
  const slide=lesson.slides[2];
  slide.blocks.push({type:'paragraph',content:[{type:'link',href:'https://example.org/study.PDF#page=2'}]});
  await assert.rejects(checkRepertoire(lesson,folder),/External PDF/);
  slide.blocks.pop();
  tune.teachers[1].kind='score';
  await assert.rejects(checkRepertoire(lesson,folder),/score transcription/);
  slide.blocks[0].props.label='Transcription · alternate ending';
  await checkRepertoire(lesson,folder);
  slide.blocks.shift();
  await assert.rejects(checkRepertoire(lesson,folder),/Missing staff/);
});

test('named solo sections allow a deep dive but cannot scatter single-page exercises',async t=>{
  const {lesson,folder,tune}=await fixture(t);
  for(const s of lesson.slides.slice(2,4))s.topic='solo';
  tune.topics=['home','solo'];
  lesson.slides.slice(4).forEach(s=>s.topic='perform');
  tune.topics.push('perform');
  await checkRepertoire(lesson,folder);
  lesson.slides[3].topic='perform';
  await assert.rejects(checkRepertoire(lesson,folder),/at least two pages/);
});

test('a remote reader or article cannot serve as in-player instruction',async t=>{
  const {lesson,folder}=await fixture(t);
  const link={type:'link',href:'https://example.org/reader/etude'};
  lesson.slides[0].blocks.push({type:'paragraph',content:[link]});
  await assert.rejects(checkRepertoire(lesson,folder),/in the player/);
  link.href='//example.org/file%2EPDF?download=1';
  await assert.rejects(checkRepertoire(lesson,folder),/External PDF/);
});

test('a repertoire opening can lead directly down into the first study',async()=>{
  const spec=JSON.parse(await readFile(new URL('../examples/author/sequence.json',import.meta.url)));
  const opening={id:'take',topic:'home',band:'record.wav',duration:10,
    listen:{id:'question',title:'Hear the pickup',start:1,end:8,cue:'Sing the pickup.'}};
  const plan={...spec,repertoire:[{title:'Homeward',writtenBars}],chapters:[opening,{...spec,id:'line',topic:'home'}]};
  const {lesson}=compose('homeward',plan);
  assert.equal(lesson.slides.at(-1).kind,'contents');
  assert.equal(lesson.slides[1].topic,'home');
  assert.equal(lesson.slides[1].kind,'practice');
});
