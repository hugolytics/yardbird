import { localMedia, positionAt } from './model.mjs';

import {playerFor} from './loop-clock.mjs';
let context;
let currentTransport;
const loaded = new Map();

export function interruptTransport() {
  currentTransport?.interrupt();
}

export function pauseLessonAudio(except) {
  document.querySelectorAll('audio[data-lesson-audio]').forEach(audio => {
    if (audio !== except && playerFor(audio)!==except) playerFor(audio).pause();
  });
}

function bufferFor(url) {
  if (!loaded.has(url)) {
    const pending = fetch(url).then(response => {
      if (!response.ok) throw new Error('The local audio file is unavailable.');
      return response.arrayBuffer();
    }).then(bytes => context.decodeAudioData(bytes)).catch(error => {
      loaded.delete(url);
      throw error;
    });
    loaded.set(url, pending);
    if (loaded.size > 5) loaded.delete(loaded.keys().next().value);
  }
  return loaded.get(url);
}

function countClick(time, accent) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = accent ? 1360 : 920;
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(accent ? .18 : .12, time + .003);
  gain.gain.exponentialRampToValueAtTime(.001, time + .055);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
  oscillator.start(time);
  oscillator.stop(time + .06);
  return oscillator;
}

export function startTransport(plan, looping, onPosition, onError, onInterrupted) {
  interruptTransport();
  pauseLessonAudio();
  let stopped = false;
  let frame = 0;
  let source;
  const clicks = [];

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (currentTransport?.stop === stop) currentTransport = null;
    cancelAnimationFrame(frame);
    for (const click of clicks) click.stop();
    if (source) {
      source.stop();
      source.disconnect();
    }
  };
  currentTransport = {
    stop,
    interrupt() {
      stop();
      onInterrupted();
    },
  };

  async function start() {
    context ??= new AudioContext();
    await context.resume();
    const buffer = plan.renderAudio ? await plan.renderAudio(path => bufferFor(localMedia(path))) : await bufferFor(localMedia(plan.file));
    if (stopped) return;
    const startAt = plan.start / plan.speed;
    const endAt = plan.end / plan.speed;
    if (endAt > buffer.duration + .001) throw new Error('This range goes past the end of the audio.');
    const begins = context.currentTime + .075;
    const audioBegins = begins + plan.countSeconds;
    source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = looping;
    source.loopStart = startAt;
    source.loopEnd = endAt;
    source.connect(context.destination);
    if (looping) source.start(audioBegins, startAt);
    else source.start(audioBegins, startAt, endAt - startAt);
    for (let index = 0; index < plan.countIn; index++) {
      clicks.push(countClick(begins + index * plan.beat, index % plan.accentEvery === 0));
    }

    function tick() {
      if (stopped) return;
      const elapsed = Math.max(0, context.currentTime - begins);
      const position = positionAt(plan, elapsed, looping);
      onPosition(position);
      if (position.phase === 'done') stop();
      else frame = requestAnimationFrame(tick);
    }

    tick();
  }

  void start().catch(error => {
    if (!stopped) onError(error);
    stop();
  });
  return stop;
}
