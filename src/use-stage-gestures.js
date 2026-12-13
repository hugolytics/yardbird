import {useEffect} from 'react';

// Native audio, form widgets and pinch zoom retain their normal gestures.
const control = 'a, button, input, select, textarea, audio, video, iframe, [contenteditable=true]';
export function useStageGestures(root, enabled, navigate) {
  useEffect(() => {
    const stage = root.current;
    if (!stage || !enabled) return;
    let touch, wheelX=0, wheelY=0, lastWheel=-Infinity, consumed=false;
    function direction(x,y) {
      const ax=Math.abs(x), ay=Math.abs(y);
      if (ax > ay * 1.15) return [Math.sign(x),0];
      if (ay > ax * 1.15) return [0,Math.sign(y)];
      return null;
    }
    function start(e) {
      touch = e.touches.length===1 && !e.target.closest(control) ? e.touches[0] : null;
    }
    function cancel() { touch=null; }
    function end(e) {
      if (!touch || e.touches.length || e.target.closest('[data-score-hold]')) return cancel();
      const finger=Array.from(e.changedTouches).find(t=>t.identifier===touch.identifier);
      if (!finger) return cancel();
      const dx=finger.clientX-touch.clientX, dy=finger.clientY-touch.clientY;
      cancel();
      // A touch drag reveals the slide opposite the finger’s travel on either axis.
      const move=direction(-dx,-dy);
      if (move && Math.max(Math.abs(dx),Math.abs(dy))>=42) navigate.current(...move);
    }
    function wheel(e) {
      if (e.ctrlKey || e.metaKey || e.target.closest(control)) return;
      e.preventDefault();
      const now=performance.now();
      if (now-lastWheel>200) {wheelX=0;wheelY=0;consumed=false;}
      lastWheel=now;
      if (consumed) return;
      const unit=e.deltaMode===1 ? 16 : e.deltaMode===2 ? stage.clientHeight : 1;
      wheelX+=e.deltaX*unit;wheelY+=e.deltaY*unit;
      const move=direction(wheelX,wheelY);
      if (move && Math.max(Math.abs(wheelX),Math.abs(wheelY))>=40) {
        consumed=true;navigate.current(...move);
      }
    }
    stage.addEventListener('touchstart',start,{passive:true});
    stage.addEventListener('touchend',end,{passive:true});
    stage.addEventListener('touchcancel',cancel);
    stage.addEventListener('wheel',wheel,{passive:false});
    return ()=>{
      stage.removeEventListener('touchstart',start);stage.removeEventListener('touchend',end);
      stage.removeEventListener('touchcancel',cancel);stage.removeEventListener('wheel',wheel);
    };
  },[root,enabled,navigate]);
}
