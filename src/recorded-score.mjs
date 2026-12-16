// Loop selections stay on the original performance clock. Interpolate only
// within a measured visit, never extrapolate from a different band's tempo.
function interpolateVisit(map,seconds,toBacking) {
  const count=map.bars.length;
  const source=i=>i===count ? map.end : map.bars[i][1];
  const backing=i=>map.backingTimes[i];
  const from=toBacking?source:backing, to=toBacking?backing:source;
  if (seconds<from(0) || seconds>from(count)) return;
  if (seconds===from(count)) return to(count);
  let i=0,high=count;
  while (i+1<high) {
    const mid=(i+high)>>1;
    if (from(mid)<=seconds) i=mid; else high=mid;
  }
  const fraction=(seconds-from(i))/(from(i+1)-from(i));
  return to(i)+fraction*(to(i+1)-to(i));
}
export function recordingToScore(map,seconds,backing) {
  if (!map || !backing || seconds==null) return seconds;
  return map.backingTimes ? interpolateVisit(map,seconds,false) : seconds-(map.bandOffset ?? 0);
}
export function scoreToRecording(map,seconds,backing) {
  if (!map || !backing || seconds==null) return seconds;
  return map.backingTimes ? interpolateVisit(map,seconds,true) : seconds+(map.bandOffset ?? 0);
}

// The map uses seconds in the recorded sax performance. Repeated printed bars can
// occur more than once. Native playbackRate changes the clock speed, not its units.
export function scoreMoment(map, seconds, backing, writtenBars) {
  const t = recordingToScore(map,seconds,backing);
  if (t==null) return null;
  const visits = map.bars;
  if (t < visits[0][1] || t >= map.end) return null;
  let low = 0, high = visits.length;
  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2);
    if (visits[mid][1] <= t) low = mid;
    else high = mid;
  }
  const [bar, start, count = 4, sounds = true] = visits[low];
  // For a bar-only grid the whole visit spans the printed measure, including
  // a partial pickup. Use the same units as cueTime and the written guide.
  const beats = (map.barFollowOnly && writtenBars?.[bar-1]?.beats) || count;
  const end = map.answers?.[bar] ?? visits[low + 1]?.[1] ?? map.end;
  if(t>=end)return {bar,beat:beats,sounds:false};
  return {bar, beat:beats * (t - start) / (end - start), sounds};
}

export function playbackBeat(t, swing) {
  return swing && Math.abs(t % 1 - .5) < .001 ? t + 1/6 : t;
}

// Preserve rests and ties in the read-through. Note order matches the sax staff
// in the three monophonic publisher parts. Swing pairs follow the recorded feel.
export function scoreNoteBeats(xml,swing=true) {
  const part = new DOMParser().parseFromString(xml, 'application/xml').querySelector('score-partwise > part');
  let divisions = 1;
  return Array.from(part?.children ?? []).filter(m => m.localName === 'measure').map(measure => {
    divisions = Number(measure.querySelector('attributes > divisions')?.textContent ?? divisions);
    const notes = [];
    let beat = 0;
    for (const note of measure.querySelectorAll(':scope > note')) {
      const duration = Number(note.querySelector('duration')?.textContent ?? 0) / divisions;
      if (note.querySelector('pitch')) notes.push({start:playbackBeat(beat,swing),end:playbackBeat(beat+duration,swing)});
      beat += duration;
    }
    return notes;
  });
}

export function recordedLoop(map, first, last, seconds) {
  // Choose the occurrence nearest playback for a repeated phrase, and only
  // accept endpoints in written order within that pass.
  const ranges=[];
  for (let i=0;i<map.bars.length;i++) {
    if (map.bars[i][0]!==first) continue;
    let j=i;
    while (j+1<map.bars.length && map.bars[j][0]<last && map.bars[j+1][0]>map.bars[j][0]) j++;
    if (map.bars[j][0]===last) ranges.push({start:map.bars[i][1], end:map.bars[j+1]?.[1]??map.end});
  }
  return ranges.sort((a,b)=>Math.max(a.start-seconds,seconds-a.end,0)-Math.max(b.start-seconds,seconds-b.end,0))[0];
}
