import {playbackBeat} from './recorded-score.mjs';

export function scorePages(total, from, to, barsPerLine, rowsPerPage) {
  if (from < 1 || from > to || to > total) throw new Error('This range is outside the score.');
  const capacity = barsPerLine * rowsPerPage;
  const pages = [];
  // Give the requested passage its own page boundaries while keeping the original score and its ties intact.
  for (const [first, last] of [[1, from - 1], [from, to], [to + 1, total]]) {
    for (let start = first; start <= last; start += capacity) {
      const end = Math.min(start + capacity - 1, last);
      const lineStarts = [];
      for (let bar = start + barsPerLine; bar <= end; bar += barsPerLine) lineStarts.push(bar);
      pages.push({number:pages.length + 1, first:start, last:end, lineStarts});
    }
  }
  return pages;
}

// Prefer equal-length systems when doing so still fits the phrase, e.g. 4+4
// instead of 5+3. Budget more horizontal space for runs and accidentals.
export function fitScore({width,height,length,density,manual}) {
  const maxBars=Math.min(5,length);
  const perBar=128 + 12*Math.min(15,density);
  let bars=Math.max(1,Math.min(maxBars,Math.floor((width-52)/perBar)));
  if (manual) bars=Math.min(maxBars,manual);
  else if (length<=4 && density>=9 && width<height && height>=170*length) bars=1;
  else if (length<=16) {
    for(let n=bars-1;n>=2;n--){
      if (length%n===0 && (length/n===Math.ceil(length/bars) ||
          ((length%bars || width/bars<220) && length/n*157<=height && width/n<=380))) { bars=n;break; }
    }
  }
  const lines=Math.ceil(length/bars);
  // A single-staff system takes roughly 240 Verovio units with room for
  // chord names or articulations. Allow a partial last row to share the fit.
  const standard=560+bars*320;
  const rowHeight=Math.max(108,width*240/standard);
  const capacity=Math.max(1,Math.round(height/rowHeight));
  const rows=!manual && length<=16 && lines*94<=height ? lines : Math.min(lines,capacity);
  // In a tall frame, tighten the engraving itself to enlarge the notes.
  // Leave wider measures for accidental-heavy runs. Quantize to avoid
  // reloading the score for every tiny browser chrome change.
  const compact=Math.max(520+bars*180,300+bars*(150+16*Math.min(11,density)));
  const target=40*Math.ceil(width*rows*6/Math.max(1,height));
  const pageWidth=Math.min(standard,Math.max(Math.round(compact),target));
  return {bars,rows,pageWidth};
}

// A chart-backed practice take may play the same written phrase several
// times. Keep all complete passes so selecting a loop stays in this chorus.
export function takeBarMap(times,from,to,offset=0,cycle,staff) {
  const beats=n=>staff?.bars?.[n-1]?.beats || 4;
  const length=to-from+1;
  if (!times || !(length>0) || offset<0 || offset+length>=times.length ||
      times.some((t,i)=>!Number.isFinite(t) || (i>0 && t<=times[i-1]))) return null;
  if (cycle) {
    if (offset+length>cycle) return null;
    const bars=times.slice(0,-1).map((t,i)=>{
      const index=i%cycle-offset;
      // Preserve the boundary at the end of each shown excerpt. Bar zero
      // is never written, so following rests between visits to the phrase.
      return [index>=0 && index<length ? from+index : 0,t,beats(from+index),false];
    });
    return {bars,bandOffset:0,end:times.at(-1),barFollowOnly:true,straight:true};
  }
  const count=offset || (times.length-1)%length ? length : times.length-1;
  const bars=times.slice(offset,offset+count).map((t,i)=>[from+i%length,t,beats(from+i%length),false]);
  return {bars,bandOffset:0,end:times[offset+count],barFollowOnly:true,straight:true};
}

export function cueTime({start,end},beat,beats,measured) {
  if(measured>=start && measured<end) return measured;
  return start+(end-start)*(beats>0 ? Math.max(0,Math.min(1,beat/beats)) : 0);
}

// Engraving spacing is not proportional to duration. Pass through each
// printed attack (rests included), then travel to the closing barline.
export function beatPath({events,beats},centers,left,right,swing) {
  const anchors=[];
  if (centers.length===events.length && !(events.length===1 && events[0].rest)) {
    for (const [i,event] of events.entries()) {
      const beat=playbackBeat(event.beat,swing),x=centers[i];
      if (beat<beats && beat>(anchors.at(-1)?.beat ?? -1) && x>(anchors.at(-1)?.x ?? left) && x<right)
        anchors.push({beat,x});
    }
  }
  if (anchors[0]?.beat!==0) anchors.unshift({beat:0,x:left});
  anchors.push({beat:beats,x:right});
  return beat=>{
    if (!(beat>=0 && beat<beats)) return;
    const i=anchors.findIndex(a=>a.beat>beat);
    const a=anchors[i-1],b=anchors[i];
    return a.x+(b.x-a.x)*(beat-a.beat)/(b.beat-a.beat);
  };
}
