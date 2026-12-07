const frame = document.getElementById('lesson');
const media = () => document.querySelectorAll('audio,video');
document.addEventListener('play', event => {
  for (const other of media()) if (other !== event.target) other.pause();
  for (const other of frame.contentDocument?.querySelectorAll('audio,video') ?? []) other.pause();
}, true);
frame.addEventListener('load', () => {
  frame.contentDocument.addEventListener('play', () => {
    for (const other of media()) other.pause();
  }, true);
});
const player = document.getElementById('montuno');
const buttons = [...document.querySelectorAll('[data-take]')];
for (const button of buttons) button.addEventListener('click', () => {
  if (button.getAttribute('aria-pressed') === 'true') return;
  const time = player.currentTime;
  const playing = !player.paused;
  for (const item of buttons) {
    item.disabled = true;
    item.setAttribute('aria-pressed', String(item === button));
  }
  player.onloadedmetadata = () => {
    player.currentTime = Math.min(time, player.duration);
    for (const item of buttons) item.disabled = false;
  };
  player.onerror = () => { for (const item of buttons) item.disabled = false; };
  player.src = 'showcase/' + button.dataset.take + '.mp3';
  if (playing) player.play().catch(() => {});
});
