import {scoreMoment} from './recorded-score.mjs';

// A chapter can teach its phrases in any order. Keep the same performance
// and follow the printed bar numbers, never the order of the slides.
export function scoreRoute(slides,currentId,band,resolveBand) {
  if (!band) return null;
  let map=band.recordedScore;
  const parts=[];
  for (const slide of slides) {
    if (slide.streamRoom || slide.preferSuno || slide.compareTakes) continue;
    const block=slide.blocks.find(b=>b.type==='scoreViewer' || b.type==='engravedExcerpt');
    if (!block) continue;
    const other=slide.id===currentId ? band : resolveBand(slide);
    if (!other?.recordedScore || other.file!==band.file ||
        other.guide!==band.guide || other.recordedScore.score!==block.props.file) continue;
    // Adjacent excerpts may have independent chapter IDs. Only bridge them
    // when the recording, notation and complete playback map agree.
    if(other.group!==band.group && (band.guide || !map ||
        map.end!==other.recordedScore.end || map.bandOffset!==other.recordedScore.bandOffset ||
        JSON.stringify(map.bars)!==JSON.stringify(other.recordedScore.bars) ||
        JSON.stringify(map.backingTimes)!==JSON.stringify(other.recordedScore.backingTimes)))continue;
    map ??= other.recordedScore;
    if (map.score!==block.props.file) continue;
    const {from=1,to=Infinity}=block.props;
    parts.push({id:slide.id,from,to,whole:block.type==='scoreViewer' ||
      map.bars.every(([bar])=>bar>=from && bar<=to)});
  }
  if (!parts.length) return null;
  const active=parts.find(p=>p.id===currentId);
  const covers=(p,bar)=>bar>=p.from && bar<=p.to;
  const full=parts.find(p=>p.whole);
  return {
    at(seconds,backing,looping=false) {
      if (!Number.isFinite(seconds)) return;
      const bar=scoreMoment(map,seconds,backing)?.bar;
      if (!bar) return;
      // Changing slides resets practice loops. Recenter the current staff
      // when the selected loop already contains the playing bar.
      if (looping && active && covers(active,bar)) return active.id;
      if (full && covers(full,bar)) return full.id;
      return parts.find(p=>covers(p,bar))?.id;
    },
    next(bar) {
      if (!active || active.whole || bar<=active.to) return;
      const continuation=parts.find(p=>!p.whole && p.from>active.from && p.from<=active.to+1 && covers(p,bar));
      return continuation?.id ?? (full && covers(full,bar) ? full.id : undefined);
    }
  };
}
