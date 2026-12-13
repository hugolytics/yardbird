import {createContext,useContext,useLayoutEffect,useMemo} from 'react';
import {pianoPlan} from './hear-plan.mjs';
import {scoreLayer} from './score-layer.mjs';

// A visible staff can belong to a dock even when it has no band timing.
// BandContext alone cannot tell an unaligned chart from a standalone score.
export const ScoreDock=createContext(null);
export function useDockScore({source,from,to,transpose,measures,band,map}){
  const dock=useContext(ScoreDock);
  const register=dock?.register;
  const tempo=dock?.tempo;
  const swing=map ? !map.straight : band?.kind==='chorus';
  // Some score views recompute their maps on every transport tick.
  const timings=useMemo(()=>register && source ? JSON.stringify({measures,map}) : null,
    [register,source,measures,map]);
  const score=useMemo(()=>{
    if(!register || !source)return null;
    const {measures,map}=JSON.parse(timings);
    try{
      const plan=pianoPlan({xml:source.xml,from,to,transpose,measures,tempo,swing});
      return scoreLayer(plan,map);
    }catch{ return null; }
  },[register,source,from,to,transpose,tempo,swing,timings]);
  useLayoutEffect(()=>{
    if(!register || !score)return;
    register(score);
    return ()=>register(current=>current===score ? null : current);
  },[register,score]);
  return dock;
}
