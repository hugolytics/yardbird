// Build an opt-in lesson overlay from private lab inputs. No network access.
import {constants,copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {validVamp} from '../../src/chord-practice.mjs';
import {ideaScore} from '../../src/practice-ideas.mjs';

const [lab,source,output]=process.argv.slice(2);
if(!output) throw Error('Usage: node prepare-preview.mjs LAB_DIR ORIGINAL_BLUES_NEWS_JSON NEW_OUTPUT_DIR');
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const project=read(source);
const slide=project.lesson.slides.find(s=>s.id==='fresh-relay');
const warmup=slide?.blocks.find(b=>b.type==='keyWarmup')?.props;
const changes=warmup?.changes.split('|').map(c=>c.trim());
const exercise=read(join(lab,'exercise-notes.json'));
const vamp={file:'media/vamp-full.mp3',barTimes:read(join(lab,'vamp-times.json')),tempo:152,label:'Two-chord vamp'};
if(!validVamp(vamp) || exercise.length!==12 || changes?.length!==12 || changes[0]!=='D7' || changes[1]!=='G7')
  throw Error('Expected the measured Relay vamp and its twelve-bar written D study.');

// Preserve the lab pickup and rests. The passing bass does not imply a chord.
const xml=ideaScore(exercise.map((events,i)=>{
  const notes=[];
  let beat=0;
  for(const [pitch,length] of events) {
    if(pitch) {
      const match=/^([A-G])([#b]?)(\d)$/.exec(pitch);
      if(!match) throw Error('Invalid written pitch in bar '+(i+1));
      notes.push({letter:match[1],alter:{'#':1,b:-1,'':0}[match[2]],octave:Number(match[3]),beat,length});
    }
    beat+=length;
  }
  if(beat!==4) throw Error('Incomplete bar '+(i+1));
  const symbol=changes[i];
  const chord=symbol.endsWith('bass') ? null : {chordRoot:{letter:symbol[0],alter:0},suffix:symbol.slice(1)};
  return {notes,chord};
})).replaceAll('<root-alter>0</root-alter>','')
  .replace('<measure number="6">','<measure number="6"><direction placement="above"><direction-type><words>G♯ bass</words></direction-type></direction>');
warmup.changeStudy={
  file:'media/relay-quick-change.musicxml',swing:true,vamp,
  cues:[
    'Play F♯ on the “and” of four. Land on F as G7 arrives. Next pass, delay F by an eighth.',
    'Carry F over the return to D7, then resolve up to F♯. Leave a beat of silence.',
    'Answer the pickup with your own two bars. Keep the offbeat entrance and leave the last two beats free.',
    'Play the opening pickup from memory. Can you hear the return to D7 without looking?'
  ]
};

mkdirSync(output);
mkdirSync(join(output,'data'));
mkdirSync(join(output,'public/media'),{recursive:true});
copyFileSync(join(lab,'vamp-full.mp3'),join(output,'public',vamp.file),constants.COPYFILE_EXCL);
writeFileSync(join(output,'public',warmup.changeStudy.file),xml,{flag:'wx'});
writeFileSync(join(output,'data/blues-news.json'),JSON.stringify(project,null,2)+'\n',{flag:'wx'});
