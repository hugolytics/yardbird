// The same eight written bars return over successive, uninterrupted cycles.
// Each pass has its own downbeats, even when the tempo hardly moves.
export function locate(band,t){
  const grid=band.timeline;
  if(!grid || t<grid[0] || t>=grid.at(-1))return null;
  const i=grid.findIndex(v=>v>t)-1;
  const n=i%8;
  const f=(t-grid[i])/(grid[i+1]-grid[i]);
  const first=band.guideTimes;
  return {i,n,origin:i-n,at:first[n]+f*(first[n+1]-first[n])};
}
