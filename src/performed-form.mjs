// Take one measured downbeat per visit, including the second visit to repeated bars.
// Passes can differ when a player skips a turnaround or takes a coda.
export function performedBars(sections, downbeats) {
  const order = sections.flatMap(({from,to}) => {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from<1 || to<from) throw new Error('Invalid printed bar range');
    return Array.from({length:to-from+1},(_,i)=>from+i);
  });
  if (order.length!==downbeats.length || downbeats.some((s,i)=>!Number.isFinite(s) || i>0 && s<=downbeats[i-1])) {
    throw new Error('Each performed bar needs its own increasing downbeat');
  }
  return order.map((bar,i)=>[bar,downbeats[i]]);
}
