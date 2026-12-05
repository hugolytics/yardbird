const letters = 'CDEFGAB';
const naturals = [0,2,4,5,7,9,11];
const pcNames = ['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const mod = (x,n) => (x%n+n)%n;

function transpose(value, shift) {
  const match = /^([A-G])([#b]?)(\d)$/.exec(value);
  if (!match) throw new Error('Invalid study pitch: '+value);
  const degree = letters.indexOf(match[1]);
  const midi = 12*(1+Number(match[3]))+naturals[degree]+({'#':1,b:-1,'':0}[match[2]])+shift;
  // All three source charts are in written E. Choose the staff steps from the
  // destination tonic so accidentals retain their harmonic meaning.
  const steps = letters.indexOf(pcNames[mod(4+shift,12)][0])-letters.indexOf('E');
  const index = mod(degree+steps,7);
  const alter = mod(midi-naturals[index]+6,12)-6;
  return {midi,letter:letters[index],alter,octave:(midi-alter-naturals[index])/12-1};
}

export function studyBars(study, partId, shift) {
  const part = study.parts[partId];
  return part.lines.map((line,i)=>{
    const chordName = study.chart[part.start+i];
    const [,root,accidental,suffix] = /^([A-G])([#b]?)(.*)$/.exec(chordName);
    const chordRoot = transpose(root+accidental+'4',shift+study.shift);
    const notes = [];
    // Existing lengths count eighth notes. "t" is one eighth-note triplet.
    // Keep an integer clock so three triplet attacks land exactly on the next beat.
    const straightBeats=new Set();
    let cursor=0;
    for (const token of line.trim().split(/\s+/)) {
      const [value,duration]=token.split(':');
      const ticks=duration==='t' ? 4 : Number(duration)*6;
      if (!Number.isInteger(ticks) || ticks<=0) throw new Error('Invalid study duration: '+token);
      if (ticks%6 || cursor%6) straightBeats.add(Math.floor(cursor/12));
      const accent=value.endsWith('!'), short=value.endsWith('.');
      const pitch=accent || short ? value.slice(0,-1) : value;
      if (pitch!=='r') {
        const note={...transpose(pitch,shift+study.shift),beat:cursor/12,length:ticks/12};
        if (accent || short) note.articulation=accent?'accent':'staccato';
        notes.push(note);
      }
      cursor+=ticks;
    }
    if (cursor!==48) throw new Error('Study measure must fill four beats: '+line);
    if (study.groove==='shuffle') {
      const swing=t=>t%1===.5 && !straightBeats.has(Math.floor(t)) ? Math.floor(t)+2/3 : t;
      for (const note of notes) {
        note.swingBeat=swing(note.beat);
        note.swingLength=swing(note.beat+note.length)-note.swingBeat;
      }
    }
    return {chord:{chordRoot,suffix,groove:study.groove ?? 'latin'},notes};
  });
}
export function studyKey(study, shift) {
  const offset = shift+study.shift;
  return 'Alto '+pcNames[mod(4+offset,12)]+' · Concert '+pcNames[mod(7+offset,12)];
}
export function studyFile(study,shift,tempo) {
  if (study.backingFile) return shift ? study.backingFile.replace('.mp3','-key-'+shift+'.mp3') : study.backingFile;
  return 'media/study-'+study.id+'-'+shift+'-'+tempo+'.mp3';
}
