import React,{useEffect,useRef} from 'react';
import {CircleHelp} from 'lucide-react';
import {driver} from 'driver.js';
import 'driver.js/dist/driver.css';

const seenKey='yardbird.lesson-navigation.v1';
let seenInTab=false;

export function LessonTour({footer,hasDepth,showHelp,autoStart=true}) {
  const active=useRef(null);
  function open() {
    if(active.current?.isActive() || !footer.current) return;
    const tour=driver({
      animate:false,allowClose:true,disableActiveInteraction:true,overlayClickBehavior:'close',
      popoverClass:'yardbird-tour',showButtons:['close','next'],doneBtnText:'Got it',closeBtnLabel:'Dismiss tour',
      steps:[{element:footer.current,popover:{
        side:'top',align:'start',title:hasDepth?'Two ways through a lesson':'Moving through a lesson',
        description:hasDepth
          ? '<p><strong>Next topic.</strong> Tap →, press the right arrow key, or swipe left.</p><p><strong>Go deeper.</strong> For another lick or exercise on the same topic, tap ↓, press the down arrow key, or swipe up. Swipe down to come back.</p><p><kbd>Space</kbd> advances one slide at a time, including the deeper ones.</p>'
          : '<p>Tap the arrows, swipe left or right, or use the arrow keys. Press <kbd>Space</kbd> for the next slide.</p>'
      }}],
      onDestroyed:()=>{active.current=null;}
    });
    active.current=tour;
    tour.drive();
    seenInTab=true;
    try {localStorage.setItem(seenKey,'1');} catch { /* Private browsing can disable storage. */ }
  }
  useEffect(()=>{
    let seen=seenInTab;
    try {seen ||= localStorage.getItem(seenKey)==='1';} catch {}
    const frame=seen || !autoStart?null:requestAnimationFrame(open);
    return ()=>{if(frame!==null)cancelAnimationFrame(frame);active.current?.destroy();};
  },[]);
  return showHelp?<button className="icon-control" aria-label="Show navigation tour" title="Show navigation tour" onClick={open}><CircleHelp size={18}/></button>:null;
}
