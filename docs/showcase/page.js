const frame = document.getElementById('lesson');
const media = () => document.querySelectorAll('audio,video');
document.addEventListener('play', event => {
  for (const other of media()) if (other !== event.target) other.pause();
  frame.contentDocument?.dispatchEvent(new Event('yardbird-pause'));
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

const examples=[...document.querySelectorAll('[data-demo]')];
const hints=document.querySelector('.directions');
for(const link of examples)link.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(link.hasAttribute('aria-current'))return;
  for(const other of examples)other.removeAttribute('aria-current');
  link.setAttribute('aria-current','true');
  frame.title=link.dataset.demo==='alto'?'Play Side Door on alto saxophone':'Play Half Step on concert flute';
  frame.src=link.href;
  document.querySelector('#open').href=link.href;
  hints.innerHTML=link.dataset.demo==='alto'
    ? '<span><b>↑ Swipe up</b> for a written answer over the same groove.</span><span><b>← Swipe left</b> for a swing band at 152 BPM.</span>'
    : '<span><b>↑ Swipe up</b> to delay the landing.</span><span><b>↑ Once more</b> to trade four bars with the band.</span>';
});
document.querySelector('#copy').addEventListener('click',async({currentTarget:button})=>{
  const prompt=document.querySelector('#brief');
  try{await navigator.clipboard.writeText(prompt.textContent);button.textContent='Copied';}
  catch{window.getSelection().selectAllChildren(prompt);button.textContent='Copy the selected text';}
  setTimeout(()=>button.textContent='Copy prompt',2500);
});

// Reviewed attacks of the sax call on the public guide. The band has no cue.
const notes = [...document.querySelectorAll('#call span')];
const attacks = [.30, .57, .85, 1.46, 1.84, 2.10];
let frameId;
function followCall() {
  cancelAnimationFrame(frameId);
  const playing = !player.paused && buttons[0].getAttribute('aria-pressed') === 'true';
  const t = player.currentTime;
  notes.forEach((note,i)=>note.classList.toggle('sounding',playing && t>=attacks[i] && t<attacks[i+1]));
  if(playing)frameId=requestAnimationFrame(followCall);
}
for (const event of ['play','pause','seeked','emptied'])player.addEventListener(event,followCall);
