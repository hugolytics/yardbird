const $=id=>document.getElementById(id);
const music=await fetch('music.json').then(r=>r.json());
const chords=['D7','G7','D7','D7','G7','G♯°7','D7','B7','Em7','A7','D7','A7'];
const bookChords=['F♯7','B7','F♯7','F♯7','B7','B7'];
const tones={'D7':'D F♯ A C','G7':'G B D F','G♯°7':'G♯ B D F','B7':'B D♯ F♯ A','Em7':'E G B D','A7':'A C♯ E G','F♯7':'F♯ A♯ C♯ E'};
const ns='http://www.w3.org/2000/svg';
const wrap=(x,n)=>((x%n)+n)%n;
const swing=b=>Math.floor(b)+(b%1 ? 2/3 : 0);
let room='relay',take='chorus',first=0,last=1,cursor=0,repeat=true,guide=false,picking=false,anchor=null,range=null;
let ctx,band,guided,bandGain,guideGain,started=0,origin=0,playing=false,revision=0,toolkit,ready=false,loading=false;
const cache=new Map();
const grid=()=>room==='book'?music.bookGrid:music[take];
const bars=()=>music[room==='book'?'book':'relay'];
const names=()=>room==='book'?bookChords:chords;
const at=(bar,beat=0)=>grid()[bar]+(grid()[bar+1]-grid()[bar])*beat/4;
function indexAt(t){
 const g=grid();let i=g.findIndex((v,k)=>k>0&&v>t)-1;
 return i<0?g.length-2:i;
}
function bounds(){
 if(range)return [at(range[0]),grid()[range[1]+1]];
 return take==='vamp'?[grid()[0],grid().at(-1)]:[at(first),grid()[last+1]];
}
function now(){
 if(!playing)return cursor;
 const [a,b]=bounds(),t=origin+ctx.currentTime-started;
 return t<b?t:repeat?a+wrap(t-a,b-a):b;
}
function stop(){
 cursor=now();playing=false;loading=false;revision++;
 for(const n of [band,guided]){if(n){n.onended=null;try{n.stop()}catch{}n.disconnect()}}
 band=guided=null;
 for(const n of [bandGain,guideGain])n?.disconnect();
 bandGain=guideGain=null;
}
async function buffer(path){
 if(!cache.has(path))cache.set(path,fetch(path).then(r=>{if(!r.ok)throw Error('Missing '+path);return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).catch(e=>{cache.delete(path);throw e}));
 return cache.get(path);
}
function volumes(){
 if(!bandGain)return;
 bandGain.gain.value=room==='book'&&guide?0:.84;
 guideGain.gain.value=guide ? .84 : 0;
}
async function start(){
 closeStream();stop();const rev=revision;loading=true;buttons();
 try{
 ctx??=new AudioContext();await ctx.resume();
 const book=room==='book';const vamp=take==='vamp';
 const [bed,lead]=await Promise.all([buffer(book?'book-file.wav':vamp?'vamp-full.mp3':'chorus.wav'),buffer(book?'book-guide.wav':vamp?'vamp-guide.wav':'relay-guide.wav')]);
 if(rev!==revision)return;
 const [a,b]=bounds();if(cursor<a || cursor>=b-.002)cursor=a;
 started=ctx.currentTime+.025;origin=cursor;
 function source(buf,gain){const n=ctx.createBufferSource();n.buffer=buf;n.connect(gain);gain.connect(ctx.destination);n.loop=repeat;n.loopStart=a;n.loopEnd=b;
 if(repeat)n.start(started,cursor);else n.start(started,cursor,b-cursor);return n}
 bandGain=ctx.createGain();guideGain=ctx.createGain();volumes();
 band=source(bed,bandGain);guided=source(lead,guideGain);
 band.onended=()=>{if(rev===revision){stop();cursor=a;buttons()}};
 playing=true;loading=false;buttons();
 }catch(e){if(rev===revision){stop();$('hint').textContent='Playback could not start. '+e.message;buttons()}}
}
function toggle(){if(playing||loading){stop();buttons()}else start()}
function button(parent,label,active,fn){const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-pressed',active);b.onclick=fn;parent.append(b)}
function setup(nextRoom,nextTake,lo,hi){
 const running=playing,previousRoom=room,oldBar=now(),oldIdx=indexAt(oldBar),oldBeat=(oldBar-at(oldIdx))/(grid()[oldIdx+1]-at(oldIdx));
 stop();room=nextRoom;take=nextTake;first=lo;last=hi;range=null;picking=false;anchor=null;
 cursor=at(first);if(previousRoom===room && oldIdx>=0){const target=nextTake==='vamp'||previousRoom==='relay'&&hi===1?oldIdx%2:oldIdx;if(target>=lo&&target<=hi)cursor=at(target,4*Math.max(0,Math.min(.999,oldBeat)))}
 if(previousRoom!==room)guide=room==='book';
 $('practice').hidden=false;$('mont').hidden=true;render();if(running)start()
}
function closeStream(){
 $('alternate').open=false;$('embed').replaceChildren();
}
$('alternate').ontoggle=()=>{
 if(!$('alternate').open){$('embed').replaceChildren();return}
 stop();buttons();const frame=document.createElement('iframe');frame.title='Rehearsal Groove · alternate take';frame.src=music.alternateEmbed;frame.allow='autoplay';frame.style='border:0;width:100%;height:155px';$('embed').replaceChildren(frame);
};
function mountRoom(r){
 closeStream();
 for(const b of document.querySelectorAll('[data-room]'))b.setAttribute('aria-pressed',b.dataset.room===r);
 document.querySelectorAll('#comparisons audio').forEach(x=>x.pause());
 if(r==='mont'){stop();$('practice').hidden=true;$('mont').hidden=false;return}
 setup(r,'chorus',0,r==='book'?3:1);
}
function notation(){
 const form=bars();let measures='';
 for(let i=first;i<=last;i++){
  const events=form[i].map(([p,d],j)=>{
   const dur={.5:8,1:4,2:2,4:1}[d],id='e-'+i+'-'+j;
   if(!p)return '<rest xml:id="'+id+'" dur="'+dur+'"/>';
   const acc=p.includes('#')?' accid="s"':p.includes('b')?' accid="f"':'';
   return '<note xml:id="'+id+'" pname="'+p[0].toLowerCase()+'" oct="'+p.at(-1)+'" dur="'+dur+'"'+acc+'/>';
  }).join('');
  if(i>first && (i-first)%4===0)measures+='<sb/>';
  measures+='<measure n="'+(i+1)+'" xml:id="bar-'+i+'"><staff n="1"><layer n="1">'+events+'</layer></staff><harm staff="1" tstamp="1" place="above">'+names()[i]+'</harm></measure>';
 }
 return '<mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><meiHead><fileDesc><titleStmt><title>Alto</title></titleStmt><pubStmt/></fileDesc></meiHead><music><body><mdiv><score><scoreDef meter.count="4" meter.unit="4"><staffGrp><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/></staffGrp></scoreDef><section>'+measures+'</section></score></mdiv></body></music></mei>';
}
function draw(){
 if(!ready)return;
 toolkit.setOptions({breaks:'encoded',header:'none',footer:'none',pageWidth:last-first<3?1250:1780,pageHeight:3500,adjustPageHeight:true,svgViewBox:true,scale:45,justifyVertically:false,minLastJustification:0});
 toolkit.loadData(notation());$('score').innerHTML=toolkit.renderToSVG(1);
 for(const m of $('score').querySelectorAll('g.measure')){
  const box=m.getBBox(),idx=Number(m.id.split('-')[1]),rect=document.createElementNS(ns,'rect');
  rect.setAttribute('x',box.x);rect.setAttribute('y',box.y);rect.setAttribute('width',box.width);rect.setAttribute('height',box.height);
  rect.setAttribute('fill','transparent');rect.setAttribute('pointer-events','all');m.prepend(rect);
  m.setAttribute('role','button');m.setAttribute('tabindex','0');m.setAttribute('aria-label','Bar '+(idx+1)+', '+names()[idx]);
  m.onclick=e=>{
   const events=[...m.querySelectorAll('.note,.rest')];
   const center=n=>{const b=n.getBoundingClientRect();return b.x+b.width/2};
   const el=e.target.closest('.note,.rest')??events.reduce((a,b)=>Math.abs(e.clientX-center(a))<=Math.abs(e.clientX-center(b))?a:b);
   select(idx,Number(el.id.split('-')[2]));
  };
  m.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();select(idx,0)}};
 }
 paintRange();updateClock()
}
function select(idx,note){
 const g=grid(),phys=take==='vamp'?Math.min(g.length-3,Math.floor(indexAt(now())/2)*2)+idx:idx;
 if(picking){
  if(anchor===null){anchor=phys;$('hint').textContent='Now tap the last bar. Tap the same bar for a one-bar loop.';paintRange();return}
  const playingBefore=playing||loading;stop();range=[Math.min(anchor,phys),Math.max(anchor,phys)];anchor=null;picking=false;repeat=true;cursor=at(range[0]);buttons();paintRange();if(playingBefore)start();return
 }
 const running=playing||loading;stop();
 if(range&&(phys<range[0]||phys>range[1])){range=null;paintRange()}
 const beat=bars()[idx].slice(0,note).reduce((s,n)=>s+n[1],0);
 cursor=at(phys,swing(beat));buttons();updateClock();if(running)start()
}
function paintRange(){
 const span=anchor!==null?[anchor,anchor]:range;
 $('score').querySelectorAll('.measure').forEach(m=>{const i=+m.id.split('-')[1];const active=span&&(take==='vamp'?(span[1]-span[0]>=1||i===span[0]%2):i>=span[0]&&i<=span[1]);m.firstElementChild.setAttribute('class',active?'range-bg':'')})
}
function buttons(){
 $('score').classList.toggle('sounding',guide && playing);
 $('play').disabled=!ready;$('play').textContent=loading?'Cancel':playing?'Ⅱ Pause':'▶ Play';$('repeat').setAttribute('aria-pressed',repeat);$('guide').setAttribute('aria-pressed',guide);$('guide').textContent=room==='book'?'Recorded sax':'Piano guide';
 $('selectLoop').setAttribute('aria-pressed',picking);$('selectLoop').textContent=picking?'Cancel selection':range?'Clear selection':'Select loop';
 $('hint').textContent=picking?'Tap the first bar of your loop.':range?'Selected bars '+(take==='vamp'?range[0]%2+1:range[0]+1)+'–'+(take==='vamp'?range[1]%2+1:range[1]+1)+'. Tap a note to set the cursor.':'Tap a note or rest to place the cursor. Select loop, then tap the first and last bars.';
}
function updateClock(){
 if(!ready||$('practice').hidden)return;
 const t=Math.max(bounds()[0],Math.min(now(),grid().at(-1)-.0001)),physical=indexAt(t),i=take==='vamp'?physical%2:physical,beat=(t-at(physical))*4/(grid()[physical+1]-at(physical));let n=0,off=0;
 for(const [,d] of bars()[i]){if(beat+.001<swing(off+d))break;off+=d;n++}
 const visual=$('score').querySelector('[id="e-'+i+'-'+Math.min(n,bars()[i].length-1)+'"]');
 const previous=$('score').querySelector('.at-note');
 if(visual!==previous){
  previous?.classList.remove('at-note');visual?.classList.add('at-note');
  $('score').querySelector('.play-line')?.remove();
  if(visual){
   const b=visual.getBBox(),line=document.createElementNS(ns,'line');
   for(const [k,v] of Object.entries({x1:b.x-38,x2:b.x-38,y1:b.y-24,y2:b.y+b.height+24}))line.setAttribute(k,v);
   line.setAttribute('class','play-line');visual.parentNode.append(line);
  }
 }
 $('where').textContent='Bar '+(i+1)+' · beat '+Math.min(4,Math.floor(beat+1.001))+(take==='vamp'?' · pass '+(Math.floor(physical/2)+1)+'/75':'');
}
function render(){
 const book=room==='book';$('alternate').hidden=book||!music.alternateEmbed;$('meta').textContent=book?'Blues News · Jack Wilkins · alto F♯ · concert A':'Corner Pocket Relay · written alto D · concert F';
 $('title').textContent=book?(first===0?'Steal the pickup':'Hear what Wilkins changed'):'Hear the quick change';
 $('task').textContent=book?(first===0?'Keep the two C♯ pickups on the “ands” of 3 and 4. On your next pass keep the rests, invent two new ending notes, then sing your answer.':'Listen to bar 6. The rhythm of bar 2 returns, but C becomes B. Try your own one-note substitution.'):(last===1?'Play F♯ on the “and” of 4 over D7. Land on F as G7 arrives. Next pass, delay that F until the “and” of 1.':last===2?'Carry F into the returning D7. Next time resolve it to F♯. Leave a beat of silence and listen to what changed.':last===3?'Give the pickup a two-bar answer. Keep its offbeat entrance and leave the last two beats open.':'Play one chorus from memory. Bring back the pickup when you hear the quick change, and choose a new ending at the turnaround.');
 $('scoreLabel').textContent=book?'Blues News · printed bars '+(first+1)+'–'+(last+1):'Alto practice line · swing eighths';
 $('choices').replaceChildren();for(const [name,lo,hi] of book?[['Opening four bars',0,3],['Wilkins’s answer · bars 5–6',4,5]]:[['Two chords',0,1],['Add the return',0,2],['Four bars',0,3],['Whole chorus',0,11]])button($('choices'),name,first===lo&&last===hi,()=>setup(room,hi===1?take:'chorus',lo,hi));
 $('toneLine').textContent=Array.from(new Set(names().slice(first,last+1))).map(c=>c+' · '+tones[c]).join('　 /　 ');
 $('takes').replaceChildren();if(!book){button($('takes'),'Relay rhythm section',take==='chorus',()=>setup('relay','chorus',first,last));button($('takes'),'Dedicated two-chord vamp',take==='vamp',()=>setup('relay','vamp',0,1))}
 $('takeInfo').textContent=book?'Use Recorded sax to switch between the publisher’s demo and backing at the same place.':take==='vamp'?'The band plays 75 consecutive pairs from the new take at 152 BPM. The score repeats while the accompaniment develops.':'The band plays the selected bars from the original rhythm-section chorus.';
 draw();buttons()
}
$('play').onclick=toggle;
$('repeat').onclick=()=>{const r=playing||loading;stop();repeat=!repeat;buttons();if(r)start()};
$('guide').onclick=()=>{guide=!guide;volumes();buttons()};
$('selectLoop').onclick=()=>{if(range&&!picking){const r=playing||loading;stop();range=null;buttons();paintRange();if(r)start();return}if(!picking){stop();}picking=!picking;anchor=null;buttons();paintRange()};
for(const b of document.querySelectorAll('[data-room]'))b.onclick=()=>mountRoom(b.dataset.room);
for(const [file,title] of [['original','1 · Original Suno performance'],['reduced','2 · Same passage, sax reduced'],['cut','3 · Two-bar edit in the lesson'],['guide','4 · Same edit with sampled alto']]){
 const s=document.createElement('section'),t=document.createElement('b'),a=document.createElement('audio');t.textContent=title;a.src='mont-'+file+'.mp3';a.controls=true;a.preload='none';a.onplay=()=>document.querySelectorAll('#mont audio').forEach(other=>{if(other!==a)other.pause()});s.append(t,a);$('comparisons').append(s)
}
addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!e.target.closest('button,audio')&&!$('practice').hidden){e.preventDefault();toggle()}});
const lib=document.createElement('script');lib.src='verovio.js';lib.onload=()=>{const init=()=>{toolkit=new window.verovio.toolkit();ready=true;render()};if(window.verovio.module.calledRun)init();else window.verovio.module.onRuntimeInitialized=init};lib.onerror=()=>$('hint').textContent='The score library could not load.';document.head.append(lib);
cursor=grid()[0];mountRoom(location.hash==='#montuno'?'mont':location.hash==='#etude'?'book':'relay');setInterval(updateClock,45);
