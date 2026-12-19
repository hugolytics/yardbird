import {ideaScore} from './practice-ideas.mjs';
import {transposeChord} from './spine-band.mjs';

const letters='CDEFGAB';
const natural=[0,2,4,5,7,9,11];
const scaleIntervals={
  Dorian:[0,2,3,5,7,9,10,12], major:[0,2,4,5,7,9,11,12], Mixolydian:[0,2,4,5,7,9,10,12],
  'natural minor':[0,2,3,5,7,8,10,12], 'harmonic minor':[0,2,3,5,7,8,11,12],
  'Lydian dominant':[0,2,4,6,7,9,10,12], 'Lydian':[0,2,4,6,7,9,11,12],
  'minor blues':[0,3,5,6,7,10,12], 'major blues':[0,2,3,4,7,9,12],
  'major pentatonic':[0,2,4,7,9,12], 'diminished seventh':[0,3,6,9,12]
};
const shapes={bass:[0],'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],
  '6':[0,4,7,9],m6:[0,3,7,9],sus4:[0,5,7],'ø7':[0,3,6,10],'m7♭5':[0,3,6,10],dim7:[0,3,6,9],
  '7♯11':[0,4,7,10,18], '13♯11':[0,4,7,10,18,21], maj9:[0,4,7,11,14], m9:[0,3,7,10,14], '9':[0,4,7,10,14],
  '7♭5':[0,4,6,10], '7♭9':[0,4,7,10,13]};
const extraShapes = {
  '11':[[0,5,7,10,14],[0,3,4,6,8]], 'm11':[[0,3,7,10,14,17],[0,2,4,6,8,10]],
  '7♯5':[[0,4,8,10],[0,2,4,6]], '7♯9':[[0,4,7,10,15],[0,2,4,6,8]],
  '7♯5♯9':[[0,4,8,10,15],[0,2,4,6,8]], 'dim':[[0,3,6],[0,2,4]],
  '7sus4':[[0,5,7,10],[0,3,4,6]], '9sus4':[[0,5,7,10,14],[0,3,4,6,8]],
  '13':[[0,4,7,10,14,21],[0,2,4,6,8,12]]
};
const normalize = symbol => symbol.replaceAll('#','♯').replace(/(?<=[A-G0-9])b(?!ass)/g,'♭').replace('°','dim');
function shiftChord(symbol,shift) {
  return normalize(symbol).split('/').map(part=>transposeChord(part,shift)).join('/');
}
function chordPitches(root) {
  const suffix=root.suffix.split('/')[0];
  const standardSteps=[0,suffix==='sus4'?3:2,4,['6','m6'].includes(suffix)?5:6,suffix.includes('♯11')?10:8,12];
  const [intervals,steps]=extraShapes[suffix] ?? [shapes[suffix],standardSteps];
  if (!intervals) throw Error('Unsupported chord quality '+suffix);
  return notes(root,intervals,steps);
}
function parse(symbol) {
  const match=/^([A-G])([♯♭]?)(.*)$/.exec(symbol);
  if (!match) throw Error('Use a note name from A to G.');
  const [,letter,sign,suffix]=match;
  return {letter,alter:sign==='♯'?1:sign==='♭'?-1:0,suffix};
}
function notes(root,intervals,steps) {
  const base=letters.indexOf(root.letter);
  return intervals.map((distance,i)=>{
    const step=base+steps[i], index=step%7;
    const midi=60+natural[base]+root.alter+distance;
    const alter=midi-(60+12*Math.floor(step/7)+natural[index]);
    return {letter:letters[index],alter,octave:4+Math.floor(step/7),midi,
      name:letters[index]+(alter<0?'♭':'♯').repeat(Math.abs(alter))};
  });
}
export function keyWarmup({tonic,scale,changes},shift=0) {
  const intervals=scaleIntervals[scale];
  if (!intervals) throw Error('Choose a supported scale.');
  const written=shiftChord(tonic,shift), concert=shiftChord(tonic,shift-9);
  const scaleNotes=notes(parse(written),intervals,scale==='major pentatonic'?[0,1,2,4,5,7]:
    scale==='diminished seventh'?[0,2,4,6,7]:scale==='minor blues'?[0,2,3,4,4,6,7]:
    scale==='major blues'?[0,1,2,2,4,5,7]:[0,1,2,3,4,5,6,7]);
  const bars=changes.split('|').map(bar=>bar.trim().split(/\s+/).map(c=>shiftChord(c,shift)));
  const chords=[...new Set(bars.flat())].map(symbol=>{
    const tones=chordPitches(parse(symbol)).map(n=>n.name);
    return {symbol,notes:tones};
  });
  const scaleBar={notes:scaleNotes.map((n,i)=>({...n,beat:i/2,length:.5}))};
  // This is a fingering reference. The band follows the form printed below it.
  const xml=ideaScore([scaleBar]);
  return {written,concert,scaleNotes:scaleNotes.map(n=>n.name),bars,chords,xml};
}

export function chordPractice(symbol) {
  const root=parse(normalize(symbol));
  const {letter,alter}=root, suffix=root.suffix.split('/')[0];
  const tonic=letter+(alter<0?'♭':alter>0?'♯':'');
  if (suffix==='bass') {
    const [note]=notes(parse(tonic),[0],[0]);
    return {written:tonic,concert:transposeChord(tonic,-9),scale:'passing bass',scaleNotes:[tonic],
      xml:ideaScore([{notes:[{...note,beat:0,length:4}]}]),
      cue:'Match the passing bass, then leave three beats for the band. The chord quality here is uncertain.'};
  }
  const scale=({'':'major', maj7:'major',maj9:'major','6':'major',m:'natural minor',m7:'Dorian',m9:'Dorian',m6:'Dorian',
    'dim7':'diminished seventh','7♯11':'Lydian dominant','13♯11':'Lydian dominant'})[suffix] ?? 'Mixolydian';
  if (['7♭5','7♭9','ø7','m7♭5','dim','7♯9','7♯5','7♯5♯9'].includes(suffix)) {
    const chord=keyWarmup({tonic,scale:'major',changes:symbol}).chords[0];
    const pitches=chordPitches(root);
    return {written:tonic,concert:transposeChord(tonic,-9),scale:suffix+' arpeggio',scaleNotes:chord.notes,
      xml:ideaScore([{notes:pitches.map((p,i)=>({...p,beat:i/2,length:.5}))}]),
      cue:'Sing the chord tones. On the next pass, hold the altered tone until the harmony resolves.'};
  }
  return {...keyWarmup({tonic,scale,changes:symbol}),scale,
    cue:'Play the scale across two passes. On the next pass, land on a different chord tone each time the bar returns.'};
}

// Give the player one target per change. Stay near the previous third or
// seventh. A marked bass movement is a single note, never an inferred chord.
export function guideStudy(bars) {
  let previous;
  const distance=note=>Math.abs(((note.midi-previous.midi+126)%12)-6);
  const targets=[];
  const line=bars.map(bar=>({notes:bar.map((symbol,i)=>{
    const pitches=chordPitches(parse(normalize(symbol)));
    const candidates=[pitches[1] ?? pitches[0],pitches[3]].filter(Boolean);
    if(previous) candidates.sort((a,b)=>distance(a)-distance(b));
    const pitch=candidates[0];
    const octaves=Math.round(((previous?.midi ?? 69)-pitch.midi)/12);
    previous={...pitch,midi:pitch.midi+octaves*12,octave:pitch.octave+octaves};
    if(previous.midi<60){previous.midi+=12;previous.octave++;}
    if(previous.midi>81){previous.midi-=12;previous.octave--;}
    targets.push(previous.name);
    return {...previous,beat:4*i/bar.length,length:2/bar.length};
  })}));
  return {targets,xml:ideaScore(line)};
}
