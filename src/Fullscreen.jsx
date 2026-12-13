import React, {useEffect, useRef, useState} from 'react';
import {Maximize, Minimize, Share, X} from 'lucide-react';

function installed() {
  return navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
}

function appleMobile() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
}

function HomeScreenSteps() {
  return <ol>
    <li>In Safari, tap <strong>Share</strong> <Share size={15} aria-hidden="true"/>.</li>
    <li>Tap <strong>Add to Home Screen</strong>. Look under View More if needed.</li>
    <li>Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.</li>
  </ol>;
}

export function InstallHelp() {
  const dialog = useRef(null);
  if (!appleMobile() || installed()) return null;
  return <>
    <button className="quiet-button" type="button" aria-haspopup="dialog" onClick={()=>dialog.current.showModal()}>
      <Share size={17} aria-hidden="true"/> Add to Home Screen
    </button>
    <dialog className="fullscreen-help" ref={dialog} aria-label="Add Yardbird to Home Screen">
      <header><strong>Add Yardbird to Home Screen</strong>
        <button type="button" className="icon-control" aria-label="Close" onClick={()=>dialog.current.close()}><X size={19}/></button>
      </header>
      <HomeScreenSteps/>
      <p>Open Yardbird from its icon to practice without Safari’s tabs. You’ll still need an internet connection.</p>
    </dialog>
  </>;
}

function fullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement;
}

export function Fullscreen() {
  const [active, setActive] = useState(() => Boolean(fullscreenElement()));
  const help = useRef(null);
  useEffect(() => {
    const sync = () => setActive(Boolean(fullscreenElement()));
    const explain = () => help.current?.showModal();
    const events = {fullscreenchange:sync, webkitfullscreenchange:sync,
      fullscreenerror:explain, webkitfullscreenerror:explain};
    for (const [name, handler] of Object.entries(events)) document.addEventListener(name, handler);
    return () => {
      for (const [name, handler] of Object.entries(events)) document.removeEventListener(name, handler);
    };
  }, []);
  if (installed() && !active) return null;
  async function toggle() {
    try {
      if (fullscreenElement()) {
        await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
      } else {
        const root = document.documentElement;
        if (document.fullscreenEnabled !== false && root.requestFullscreen)
          await root.requestFullscreen({navigationUI:'hide'});
        else if (document.webkitFullscreenEnabled !== false && root.webkitRequestFullscreen)
          await root.webkitRequestFullscreen();
        else help.current.showModal();
      }
    } catch {
      help.current?.showModal();
    }
  }
  const label = active ? 'Exit full screen' : 'Full screen';
  return <>
    <button className="icon-control" type="button" aria-label={label} title={label} onClick={toggle}>
      {active ? <Minimize size={19}/> : <Maximize size={19}/>}
    </button>
    <dialog ref={help} className="fullscreen-help" aria-label="Open without browser controls">
      <header><strong>Open without browser controls</strong>
        <button type="button" className="icon-control" aria-label="Close" onClick={()=>help.current.close()}><X size={20}/></button>
      </header>
      <p>This browser couldn’t switch to full screen.</p>
      {appleMobile() ? <HomeScreenSteps/>
        : <p>Open the lesson in its own browser tab and use the browser’s full screen command.</p>}
    </dialog>
  </>;
}
