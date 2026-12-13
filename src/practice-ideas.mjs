// Each pitch is a chromatic distance and a staff-step distance from the written root.
const major = [[0,0],[2,1],[4,2],[5,3],[7,4],[9,5],[10,6],[12,7]];
const families = {
  mix: {scale:major, tones:[major[0],major[2],major[4],major[6]], suffix:'7'},
  penta: {scale:[[0,0],[2,1],[4,2],[7,4],[9,5],[12,7]], tones:[[0,0],[4,2],[7,4],[9,5]], suffix:'6'},
  harmonic: {scale:[[0,0],[2,1],[3,2],[5,3],[7,4],[8,5],[11,6],[12,7]], tones:[[0,0],[3,2],[7,4],[12,7]], suffix:'m'},
  diminished: {scale:[[0,0],[3,2],[6,4],[9,6],[12,7]], tones:[[0,0],[3,2],[6,4],[9,6]], suffix:'7♭9'},
};
export const harmonyNames = {
  'montuno-e':'E major pentatonic / E6', 'montuno-b':'B Mixolydian / B7',
  'montuno-em':'E harmonic minor / Em', 'montuno-leading':'D♯ diminished seventh / B7♭9',
  'blues-i':'F♯7 / tonic', 'blues-iv':'B7 / subdominant', 'blues-v':'C♯7 / dominant',
};
// Root MIDI uses written E-flat alto pitch. The sounding part is nine semitones lower.
const harmonies = {
  'montuno-e':['penta',64,'E','latin'], 'montuno-b':['mix',71,'B','latin'],
  'montuno-em':['harmonic',64,'E','latin'], 'montuno-leading':['diminished',63,'D#','latin'],
  'blues-i':['mix',66,'F#','shuffle'], 'blues-iv':['mix',71,'B','shuffle'], 'blues-v':['mix',61,'C#','shuffle'],
};
export const patterns = {'blues-lower':'Blues scale · lower tetrachord','blues-upper':'Blues scale · upper notes','blues-line':'Join the blues scale',tones:'Chord tones', lower:'Lower group', upper:'Upper group', whole:'Join the groups', resolve:'Connect two chords', pickup:'Swung half-step pickup', third:'Hear the third', 'third-answer':'Offbeat into the third'};
Object.assign(patterns,{
  'chord-workout':'Chord tones, scale and reply', 'major-blues-line':'Major blues colour', 'guide-third':'Third into seventh', 'guide-seventh':'Seventh into third',
  'quick-lick':'Lick · lean into IV', 'common-lick':'Lick · keep the fifth', 'turn-lick':'Lick · fall from V to IV'
});
export const changesChord=pattern=>['resolve','pickup','guide-third','guide-seventh','quick-lick','common-lick','turn-lick'].includes(pattern);
const letters = 'CDEFGAB';
const natural = [0,2,4,5,7,9,11];
const names = ['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const mod = (n,m) => ((n%m)+m)%m;
const formatPitch = p => p.letter + (p.alter > 0 ? '♯'.repeat(p.alter) : '♭'.repeat(-p.alter));
function spelling(midi, letter) {
  const index = mod(letter,7);
  const alter = mod(midi-natural[index]+6,12)-6;
  return {midi, letter:letters[index], alter, octave:(midi-alter-natural[index])/12-1};
}
function rootLetter(midi, original, shift) {
  if (!shift) return letters.indexOf(original[0]);
  return letters.indexOf(names[mod(midi,12)][0]);
}
function buildHarmony(id, shift) {
  const [family, original, name, groove] = harmonies[id];
  const root = original+shift;
  const letter = rootLetter(root,name,shift);
  const chord = family === 'diminished' ? root-4 : root;
  const chordLetter = family === 'diminished' ? letter-2 : letter;
  const definition = families[family];
  const note = ([offset,step]) => spelling(root+offset,letter+step);
  const intervals = family === 'harmonic' ? [0,3,7] : family === 'penta' ? [0,4,7,9] :
    family === 'diminished' ? [0,4,10,13] : [0,4,7,10];
  const suffix = definition.suffix;
  return {groove, scale:definition.scale.map(note), tones:definition.tones.map(note),
    chordRoot:spelling(chord,chordLetter), intervals, suffix,
    written:formatPitch(spelling(chord,chordLetter))+suffix,
    concert:names[mod(chord-9,12)]+suffix};
}
export const playedBeat = note => note.swingBeat ?? note.beat;
export const playedLength = note => note.swingLength ?? note.length;
export function scaleTitle(harmony, shift) {
  const {scale,written} = buildHarmony(harmony,shift);
  const family = harmonies[harmony][0];
  const name = {mix:'Mixolydian',penta:'major pentatonic',harmonic:'harmonic minor',diminished:'diminished on '+written}[family];
  return formatPitch(scale[0])+' '+name;
}
const destinations = {'montuno-e':'montuno-b','montuno-b':'montuno-e','montuno-em':'montuno-leading',
  'montuno-leading':'montuno-em','blues-i':'blues-iv','blues-iv':'blues-i','blues-v':'blues-iv'};
// Four answering bars following the original two-bar cell. Numbers are scale
// degrees on the sounding chord; durations are counted in written eighths.
const shuffleAnswers = {
  resolve:['r:2 1:2 3:2 5:2','3:4 2:2 1:2','5:2 7:2 5:2 3:2','1:3 2:1 3:2 r:2'],
  'common-lick':['r:1 5:1 r:1 5:1 6:1 5:1 3:2','1:3 2:1 3:1 2:1 1:2','3:2 5:t 6:t 5:t 7:1 6:1 5:2','1:2 3:1 2:1 1:1 r:3'],
  'quick-lick':['1:3 b3:1 3:1 5:1 6:1 5:1','7:3 5:1 r:4','r:1 1:1 b3:1 3:1 5:t 6:t 5:t 3:2','7:2 6:1 5:1 3:1 r:3'],
  'turn-lick':['r:1 5:1 7:1 5:1 3:2 1:2','3:1 5:1 7:1 5:1 3:2 r:2','5:2 7:1 6:1 5:t 4:t 3:t 1:2','3:3 2:1 1:2 r:2'],
  'pickup':['r:1 1:1 r:1 1:1 b3:1 3:1 5:2','7:2 6:1 5:1 3:1 r:3','r:3 1:1 b3:1 3:1 5:1 3:1','7:2 5:t 6:t 5:t 3:2 r:2'],
  'guide-third':['r:2 1:2 2:2 3:2','7:4 5:2 r:2','5:1 3:3 2:2 3:2','7:6 5:2'],
  'guide-seventh':['5:2 6:2 7:4','3:3 2:1 1:2 r:2','r:3 5:1 6:2 7:2','3:4 5:2 3:2']
};
export function practiceIdea(harmony, pattern, shift = 0) {
  const first=ideaCell(harmony,pattern,shift);
  if (!harmony.startsWith('blues-') || !shuffleAnswers[pattern]) return first;
  const swung=t=>t%1===.5 ? Math.floor(t)+2/3 : t;
  const register=first[0].notes.at(-1).midi;
  const answers=shuffleAnswers[pattern].map((line,i)=>{
    const chord=first[i%2].chord, notes=[];
    let cursor=0;
    for (const token of line.split(' ')) {
      const [degree,ticks]=token.split(':');
      const units=ticks==='t' ? 4 : Number(ticks)*6;
      if (degree!=='r') {
        const third=chord.scale[2];
        const pitch=degree==='b3' ? spelling(third.midi-1,letters.indexOf(third.letter)) : chord.scale[Number(degree)-1];
        const octaves=Math.round((register-pitch.midi)/12);
        const beat=cursor/12, end=(cursor+units)/12;
        notes.push({...pitch,midi:pitch.midi+12*octaves,octave:pitch.octave+octaves,beat,length:units/12,
          swingBeat:swung(beat),swingLength:swung(end)-swung(beat)});
      }
      cursor+=units;
    }
    return {chord,notes};
  });
  return first.concat(answers);
}
function ideaCell(harmony, pattern, shift) {
  const home = buildHarmony(harmony,shift);
  const split = Math.ceil(home.scale.length/2);
  const segment = pattern === 'lower' ? home.scale.slice(0,split) :
    pattern === 'upper' ? home.scale.slice(split) : home.tones;
  function bar(chord, pitches) {
    // All four beats are accounted for. A short group sustains its final pitch.
    return {chord, notes:pitches.map((pitch,index) => ({...pitch,beat:index,
      length:index===pitches.length-1 ? 4-index : 1}))};
  }
  if (pattern==='chord-workout' && harmony.startsWith('blues-')) {
    const s=home.scale, t=home.tones;
    return [
      bar(home,t),bar(home,[t[3],t[2],t[1],t[0]]),
      bar(home,s.slice(0,4)),bar(home,s.slice(4)),
      bar(home,[s[6],s[5],s[4],s[3]]),bar(home,[s[2],s[1],s[0]]),
      {chord:home,notes:[{...t[0],beat:.5,length:.5,swingBeat:2/3,swingLength:1/3},
        {...t[1],beat:1,length:1},{...t[2],beat:2,length:.5,swingLength:2/3},
        {...t[3],beat:2.5,length:1.5,swingBeat:2+2/3,swingLength:4/3}]},
      bar(home,[t[2],s[1],t[0]])
    ];
  }
  if (['blues-lower','blues-upper','blues-line'].includes(pattern)) {
    const degree=letters.indexOf(home.chordRoot.letter);
    const pitches=[[0,0],[3,2],[5,3],[6,4],[7,4],[10,6],[12,7]].map(([step,letter])=>
      spelling(home.chordRoot.midi+step,degree+letter));
    const lower=bar(home,pitches.slice(0,4)),upper=bar(home,pitches.slice(4));
    if (pattern==='blues-line') {
      const degrees=indices=>bar(home,indices.map(i=>pitches[i]));
      return [lower,upper,degrees([6,5,4]),degrees([3,2,1,0]),degrees([0,1,2,4]),degrees([5,4,1,0])];
    }
    return [pattern==='blues-lower'?lower:upper];
  }
  if(pattern==='major-blues-line'){
    const lettersFromRoot=letters.indexOf(home.chordRoot.letter);
    const notes=[[0,0],[2,1],[3,2],[4,2],[7,4],[9,5],[12,7]].map(([step,degree])=>
      spelling(home.chordRoot.midi+step,lettersFromRoot+degree));
    const degrees=indices=>bar(home,indices.map(i=>notes[i]));
    return [degrees([0,1,2,3]),degrees([4,5,6]),degrees([6,5,4,3]),degrees([2,3,1,0]),
      degrees([0,2,3,5]),degrees([4,3,1,0])];
  }
  if(['guide-third','guide-seventh','quick-lick','common-lick','turn-lick'].includes(pattern)){
    const next=buildHarmony(destinations[harmony],shift);
    // Keep an arrival near the preceding voice even across octave boundaries.
    const near=(p,anchor)=>{
      const octaves=Math.round((anchor.midi-p.midi)/12);
      return {...p,midi:p.midi+octaves*12,octave:p.octave+octaves};
    };
    const note=(p,beat,length,swingBeat=beat,swingLength=length)=>({...p,beat,length,swingBeat,swingLength});
    const pair=(a,b)=>[{chord:home,notes:a},{chord:next,notes:b}];
    const third=home.tones[1],seventh=home.tones[3];
    if(pattern==='guide-third' || pattern==='guide-seventh'){
      const a=pattern==='guide-third'?third:seventh;
      const b=near(pattern==='guide-third'?next.tones[3]:next.tones[1],a);
      return pair([note(a,0,4)],[note(b,0,4)]);
    }
    if(pattern==='quick-lick'){
      const blue=spelling(third.midi-1,letters.indexOf(third.letter));
      return pair([note(blue,.5,.5,2/3,1/3),note(third,1,1),note(home.tones[2],2,.5),note(third,3,1)],
        [note(near(next.tones[3],third),0,2),note(near(next.tones[2],third),2.5,.5,2+2/3,1/3)]);
    }
    if(pattern==='common-lick'){
      const fifth=home.tones[2],root=near(next.tones[0],fifth);
      return pair([note(fifth,1,1),note(third,2,.5),note(fifth,3,1)],[note(root,0,2),note(near(next.tones[1],root),3,.5)]);
    }
    const landing=near(next.tones[1],third);
    return pair([note(home.tones[0],.5,.5,2/3,1/3),note(third,1,1),note(home.tones[2],2,1),note(third,3,1)],
      [note(landing,0,1.5),note(near(next.tones[0],landing),2,.5)]);
  }
  if (pattern === 'third') return [{chord:home,notes:[{...home.tones[0],beat:0,length:2},{...home.tones[1],beat:2,length:2}]}];
  if (pattern === 'third-answer') return [{chord:home,notes:[{...home.tones[0],beat:.5,length:.5},{...home.tones[1],beat:1,length:2}]},
    {chord:home,notes:[{...home.tones[0],beat:.5,length:.5},{...home.tones[1],beat:1,length:.5}]}];
  if (pattern === 'pickup') {
    const next = buildHarmony(destinations[harmony],shift);
    const third = home.tones[1];
    const blueThird = spelling(third.midi-1,letters.indexOf(third.letter));
    const phrase = (chord,events) => ({chord,notes:events.map(([pitch,beat,length,swingBeat,swingLength])=>
      ({...pitch,beat,length,swingBeat,swingLength}))});
    return [phrase(home,[[blueThird,.5,.5,2/3,1/3],[third,1,1,1,.82],[home.tones[2],2.5,1,2+2/3,.77]]),
      phrase(next,[[next.tones[0],.5,1.5,2/3,1.38]])];
  }
  if (pattern === 'whole') return [bar(home,home.scale.slice(0,split)),bar(home,home.scale.slice(split))];
  if (pattern === 'resolve') {
    const next = buildHarmony(destinations[harmony],shift);
    const targets = harmony === 'montuno-b' ? [next.tones[1],next.tones[0]] : next.tones.slice(0,2);
    let previous = home.tones.at(-1).midi;
    const landing = targets.map(pitch=>{
      const octaveShift = Math.round((previous-pitch.midi)/12);
      previous = pitch.midi+12*octaveShift;
      return {...pitch,midi:previous,octave:pitch.octave+octaveShift};
    });
    return [bar(home,home.tones),bar(next,landing)];
  }
  return [bar(home,segment)];
}
export function chartText(bars,field) {
  return bars.map(bar=>bar.chord[field]).filter((chord,i,all)=>!i || chord!==all[i-1]).join(' → ');
}
export function ideaScore(bars) {
  const kinds = {bass:'other','':'major','maj7':'major-seventh','sus4':'suspended-fourth','m7':'minor-seventh','7':'dominant','6':'major-sixth','m':'minor','7♭9':'dominant'};
  const measures = bars.map(({chord,notes},index)=>{
    const root = chord?.chordRoot;
    const harmony = !root ? '' : '<harmony><root><root-step>'+root.letter+'</root-step><root-alter>'+root.alter+'</root-alter></root><kind text="'+chord.suffix+'">'+kinds[chord.suffix]+'</kind>'+
      (chord.suffix==='7♭9' ? '<degree><degree-value>9</degree-value><degree-alter>-1</degree-alter><degree-type>add</degree-type></degree>' : '')+'</harmony>';
    const accidentals = new Map();
    const glyphs = {'-2':'flat-flat','-1':'flat','0':'natural','1':'sharp','2':'double-sharp'};
    // Twelve divisions per quarter represent straight sixteenths, swung
    // written eighths, and explicitly notated eighth-note triplets.
    const rhythms={3:'16th',4:'eighth',6:'eighth',9:'eighth',12:'quarter',18:'quarter',24:'half',36:'half',48:'whole'};
    const events=[];
    function append(pitch,start,ticks) {
      if (!ticks) return;
      if (!rhythms[ticks]) {
        if (pitch || ticks<3) throw new Error('Unsupported written duration: '+ticks);
        const first=[24,12,6,3].find(value=>value<ticks);
        append(null,start,first);append(null,start+first,ticks-first);return;
      }
      events.push({pitch,start,ticks});
    }
    let cursor=0;
    for (const note of notes) {
      const start=Math.round(note.beat*12),ticks=Math.round(note.length*12);
      append(null,cursor,start-cursor);
      append(note,start,ticks);
      cursor=start+ticks;
    }
    append(null,cursor,48-cursor);
    const notation=events.map(({pitch,start,ticks},i)=>{
      let accidental='';
      if (pitch) {
        const key=pitch.letter+pitch.octave;
        if ((accidentals.get(key) ?? 0)!==pitch.alter) accidental='<accidental>'+glyphs[pitch.alter]+'</accidental>';
        accidentals.set(key,pitch.alter);
      }
      const value=pitch ? '<pitch><step>'+pitch.letter+'</step><alter>'+pitch.alter+'</alter><octave>'+pitch.octave+'</octave></pitch>' : '<rest/>';
      const triplet=ticks===4;
      const tuplet=triplet && start%12!==4 ? '<tuplet type="'+(start%12===0?'start':'stop')+'"/>' : '';
      const articulation=pitch?.articulation ? '<articulations><'+pitch.articulation+'/></articulations>' : '';
      const marks=tuplet || articulation ? '<notations>'+tuplet+articulation+'</notations>' : '';
      let beams='';
      for (let level=1;level<=2;level++) {
        const limit=level===1?6:3;
        if (!pitch || ticks>limit) break;
        const joins=e=>e?.pitch && e.ticks<=limit && Math.floor(e.start/12)===Math.floor(start/12);
        const prev=joins(events[i-1]),next=joins(events[i+1]);
        if (prev || next) beams+='<beam number="'+level+'">'+(prev && next?'continue':prev?'end':'begin')+'</beam>';
      }
      return '<note>'+value+'<duration>'+ticks+'</duration><type>'+rhythms[ticks]+'</type>'+
        ([9,18,36].includes(ticks)?'<dot/>':'')+accidental+
        (triplet?'<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>':'')+beams+marks+'</note>';
    }).join('');
    return '<measure number="'+(index+1)+'">'+(!index?'<attributes><divisions>12</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>':'')+harmony+notation+'</measure>';
  }).join('');
  return '<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Alto</part-name></score-part></part-list><part id="P1">'+measures+'</part></score-partwise>';
}
