import {practiceLayer,scoreLayer} from '../src/score-layer.mjs';
import {scoreRoute} from '../src/score-route.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beatPath, fitScore, takeBarMap, cueTime} from '../src/score-layout.mjs';
import {scoreMoment,recordedLoop} from '../src/recorded-score.mjs';

test('balance whole phrases across landscape and portrait, zoom wins over automatic fitting',()=>{
  const fit=(length,width,height,extra)=>fitScore({width,height,length,density:6,...extra});
  assert.equal(fit(4,720,810,{density:10}).bars,1);
  assert.equal(fit(4,720,810,{density:10,manual:2}).bars,2);
  assert.equal(fit(8,1080,415).bars,4);
  assert.equal(fit(8,730,810).bars,2);
  assert.equal(fit(12,1100,390).bars,4);
  assert.equal(fit(12,740,750).bars,3);
  assert.equal(fit(12,746,654,{density:3}).bars,3);
  assert.equal(fit(10,1160,450).bars,5);
  assert.ok(fit(10,1160,450,{density:13}).bars<5);
  assert.equal(fit(10,1160,450,{manual:2}).bars,2);
  assert.equal(fit(10,770,790,{manual:5}).bars,5);
  assert.ok(fit(60,1060,380,{manual:1}).rows<4);
  assert.equal(fit(52,1086,510).rows,4);
  assert.ok(fit(8,1086,530).pageWidth<fit(52,1086,510).pageWidth);
});

test('native backing uses consecutive measured downbeats and printed bar numbers, never note sync',()=>{
  const map=takeBarMap([1,3,5.1,7.2,9.5],15,16);
  assert.deepEqual(map.bars.map(([bar])=>bar),[15,16,15,16]);
  assert.equal(map.barFollowOnly,true);
  assert.deepEqual(recordedLoop(map,15,16,6),{start:5.1,end:9.5});
  assert.deepEqual(takeBarMap([1,3,5.1,7.2,9.5],5,6,2).bars.map(x=>x[1]),[5.1,7.2]);
  assert.equal(takeBarMap([2,4,5],1,3),null);
  assert.equal(takeBarMap([2,4,4],1,2),null);
});

test('note / rest cues interpolate in the selected recorded visit, preferring measured note starts',()=>{
  const visit={start:5,end:7};
  assert.equal(cueTime(visit,1.5,4),5.75);
  assert.equal(cueTime(visit,1.5,4,5.81),5.81);
  assert.equal(cueTime(visit,1.5,4,1.81),5.75);
  assert.equal(cueTime(visit,1,3),5+2/3);
});

test('the playhead crosses engraved notes and rests on the measured clock even without a lead',()=>{
  const written={beats:4,events:[{beat:0,rest:true},{beat:2,rest:true},{beat:2.5},{beat:3}]};
  const at=beatPath(written,[130,190,220,245],100,300,false);
  const map=takeBarMap([1,3,6],1,1);
  // Same printed bar, two different visits. No pitch is attributed to the band.
  for (const [start,end] of [[1,3],[3,6]]) {
    for (const [beat,x] of [[0,130],[1,160],[2,190],[2.5,220],[3,245],[3.5,272.5]]) {
      const now=scoreMoment(map,cueTime({start,end},beat,4),true,[written]);
      assert.equal(now.sounds,false);
      assert.equal(at(now.beat),x);
    }
  }
  assert.equal(scoreMoment(map,6,true,[written]),null);
});

test('a full-bar rest spans both barlines and the playhead stops in an unprinted answer',()=>{
  const at=beatPath({events:[{beat:0,rest:true}],beats:4},[80],10,150,false);
  assert.equal(at(0),10);
  assert.equal(at(2),80);
  const map={bars:[[1,0]],answers:{1:2},end:4,barFollowOnly:true};
  assert.equal(at(scoreMoment(map,3,false).beat),undefined);
});

test('a short pickup uses its printed duration and swung attacks land with the guide',()=>{
  const pickup={beats:1,events:[{beat:0},{beat:.5}]};
  const map={bars:[[1,2,4,false]],end:5,barFollowOnly:true};
  const at=beatPath(pickup,[10,60],0,100,true);
  const now=scoreMoment(map,4,false,[pickup]);
  assert.equal(now.beat,2/3);
  assert.equal(at(now.beat),60);
});

test('a later exercise maps only its own excerpt on subsequent choruses',()=>{
  const map=takeBarMap([0,2,4,6,8,10,12,14,16],1,2,1,4);
  assert.deepEqual(map.bars.map(x=>x[0]),[0,1,2,0,0,1,2,0]);
  assert.deepEqual(recordedLoop(map,1,2,12),{start:10,end:14});
});


function hornRoute(current,bandOffset=1){
  const map={score:'horn.xml',bars:Array.from({length:40},(_,i)=>[i+13,138+i*2]),end:218,bandOffset};
  const source={file:'band.mp3',group:'horn',guide:'guide.mp3',recordedScore:map};
  const slides=[['b',20,22],['a',17,20],['c',40,43],['flute',7,8],['score']].map(([id,from,to])=>({
    id,blocks:[{type:from?'engravedExcerpt':'scoreViewer',props:{file:map.score,from,to}}]
  }));
  return scoreRoute(slides,current,current==='flute'?{...source,recordedScore:null}:source,()=>source);
}
test('follow consecutive written excerpts regardless of teaching order, then use the full score',()=>{
  assert.equal(hornRoute('a').next(21),'b');
  assert.equal(hornRoute('b').next(23),'score');
  assert.equal(hornRoute('c').next(44),'score');
  assert.equal(hornRoute('c').next(43),undefined);
  assert.equal(hornRoute('score').next(44),undefined);
  assert.equal(hornRoute('flute').next(44),undefined);
});
test('return to the recorded bar from an unmapped excerpt only during a mapped visit',()=>{
  const route=hornRoute('flute');
  assert.equal(route.at(137,false),undefined);
  assert.equal(route.at(138,true),undefined);
  assert.equal(route.at(139,true),'score');
  assert.equal(route.at(216,false),'score');
  assert.equal(route.at(218,false),undefined);
  assert.equal(route.at(NaN,false),undefined);
  const clipped=hornRoute('c',-130);
  assert.equal(clipped.at(7.99,true),undefined);
  assert.equal(clipped.at(8,true),'score');
  assert.equal(clipped.at(88,true),undefined);
  assert.equal(clipped.at(8,false),undefined);
});
test('do not transfer across unmatched audio, a different score, or a gap',()=>{
  const source={file:'a.mp3',group:'study',recordedScore:{score:'a.xml',bars:[[1,0],[2,1],[3,2],[4,3]],end:4,bandOffset:0}};
  const slides=['opening','other','unrelated','later'].map((id,i)=>({
    id,blocks:[{type:'engravedExcerpt',props:{file:id==='unrelated'?'b.xml':'a.xml',from:[1,3,3,4][i],to:i===0?2:4}}]
  }));
  const route=scoreRoute(slides,'opening',source,s=>s.id==='other'?{...source,file:'b.mp3'}:source);
  assert.equal(route.next(3),undefined);
  assert.equal(route.next(4),undefined);
  assert.equal(route.at(3.4,false),'later');
});

test('alternate bands retain each printed visit and fractional beat, including loops',async()=>{
  const {recordingToScore,scoreToRecording,scoreMoment}=await import('../src/recorded-score.mjs');
  const map={bars:[[1,10],[2,12],[1,15]],end:17,bandOffset:0,backingTimes:[1,4,6,9]};
  assert.equal(recordingToScore(map,5,true),13.5);
  assert.equal(scoreToRecording(map,13.5,true),5);
  assert.equal(scoreToRecording(map,17,true),9);
  assert.equal(scoreToRecording(map,16,false),16);
  assert.deepEqual(scoreMoment(map,7.5,true),{bar:1,beat:2,sounds:true});
  assert.equal(scoreMoment(map,10,true),null);
  assert.equal(scoreMoment(map,.25,true),null);
  assert.equal(scoreToRecording(map,4,true),undefined);
  assert.equal(recordingToScore({bandOffset:-5},7,true),12);
  assert.equal(scoreToRecording({bandOffset:-5},12,true),7);
});

const line={measures:[{number:4},{number:5}],bars:[{notes:[{midi:60}]},{notes:[{midi:62}]}],times:[0,2,4]};

test('a written part alone cannot establish synchronisation with a recording',()=>{
  const solo=scoreLayer(line);
  assert.equal(practiceLayer({tempo:120,start:0},solo).independent,true);
  assert.equal(scoreLayer(line,{bars:[[1,0]],end:2}).independent,true);
  assert.equal(scoreLayer(line,{bars:[[4,0],[5,2]],end:1}).independent,true);
});

test('recorded repeats follow measured visits, leaving unprinted bars silent',()=>{
  const map={bars:[[3,0],[4,2],[5,4],[0,6],[4,8],[5,10],[6,12]],end:14,
    backingTimes:[1,3,5.1,7,9,11.3,13,15]};
  const result=scoreLayer(line,map);
  assert.deepEqual(result.times,[3,5.1,7,9,11.3,13]);
  assert.deepEqual(result.bars,[...line.bars,{notes:[]},...line.bars]);
  assert.deepEqual(scoreLayer(line,{bars:[[4,1],[5,3]],end:5,bandOffset:1}).times,[2,4,6]);
});

test('a dedicated performance timeline takes precedence over a stand-alone score',()=>{
  const timeline=[0.1,2.1,4.2];
  const band={bars:line.bars,guideTimes:line.times,timeline};
  assert.deepEqual(practiceLayer(band,scoreLayer(line)),{bars:line.bars,times:timeline});
});

test('calls keep the answer in the loop and the guide leaves it silent',()=>{
  const map={bars:[[4,1,4],[5,5,4]],answers:{4:3,5:7},end:9};
  const layer=scoreLayer(line,map);
  assert.deepEqual(layer.times,[1,3,5,7,9]);
  assert.deepEqual(layer.bars,[line.bars[0],{notes:[]},line.bars[1],{notes:[]}]);
  assert.deepEqual(recordedLoop(map,4,4,1),{start:1,end:5});
  assert.equal(scoreMoment(map,2,false).beat,2);
  assert.equal(scoreMoment(map,3,false).sounds,false);
});
test('a transcription can return to the whole score from a different chapter on the same grid',()=>{
  const recording={group:'verse',file:'band.mp3',recordedScore:{score:'tune.xml',bars:[[1,0],[2,1]],end:2}};
  const slides=['verse','whole'].map((id,i)=>({id,blocks:[{type:'engravedExcerpt',props:{file:'tune.xml',from:1,to:i+1}}]}));
  const route=bars=>scoreRoute(slides,'verse',recording,()=>({...recording,group:'whole',recordedScore:{...recording.recordedScore,bars}}));
  assert.equal(route(recording.recordedScore.bars).at(1.5,true),'whole');
  assert.equal(route([[1,0],[2,1.3]]).at(1.5,true),undefined);
});
