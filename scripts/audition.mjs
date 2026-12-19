// Run against a local demo in a temporary browser profile. No remote lesson media.
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {personalLesson,readLesson} from './personal-lesson.mjs';
import assert from 'node:assert/strict';

const [id,...slides]=process.argv.slice(2);
await readLesson(personalLesson(id),{preview:true});
assert(slides.length && slides.every(s=>/^[\w-]+$/.test(s)), 'Supply lesson ID and one or more engraved slide IDs.');
const port=Number(process.env.YARDBIRD_PORT || 4194);
const root='http://127.0.0.1:'+port;
const executablePath=[process.env.CHROME_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p && existsSync(p));
assert(executablePath,'Set CHROME_PATH to a local Chrome or Chromium browser.');
const browser=await chromium.launch({executablePath});
try {
  const page=await browser.newPage();
  const errors=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url())});
  await page.route('**/*',r=>new URL(r.request().url()).origin===root ? r.continue() : r.abort());
  for(const slide of slides){
    await page.setViewportSize({width:1194,height:740});
    await page.goto(root+'/my-lessons/'+id+'/#/'+slide);
    await page.reload();
    const bars=page.locator('section.present g.measure:visible');
    await bars.first().waitFor();
    const dismiss=page.getByRole('button',{name:'Got it'});
    await dismiss.click({timeout:1200}).catch(()=>{});
    assert.equal(new URL(page.url()).hash,'#/'+slide);
    const play=page.locator('.practice-play:visible').first();
    await play.click();
    // With a decoded loop the media element stays paused. The transport
    // slider follows both the audio-thread clock and normal streaming.
    const seek='.spine-band input[type="range"]';
    await page.locator('.spine-band .practice-play[aria-label="Pause playback"]').waitFor();
    const at=await page.locator(seek).inputValue();
    await page.waitForFunction(({seek,at})=>Math.abs(Number(document.querySelector(seek)?.value)-Number(at))>.08,{seek,at});
    const group=page.getByRole('group',{name:'Score and backing'});
    const modes=group.getByRole('button');
    const names=[];
    const count=await modes.count();
    for(let i=count-1;i>=0;i--){
      if(await modes.nth(i).isDisabled()) continue;
      names.push(await modes.nth(i).innerText());
      await modes.nth(i).click();
      await page.waitForTimeout(230);
      assert.equal(await modes.nth(i).getAttribute('aria-pressed'),'true');
    }
    await play.click();
    await page.setViewportSize({width:390,height:844});
    await page.waitForTimeout(700);
    await bars.first().waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page overflow on '+slide);
    console.log(slide,await bars.count(),'visible measures on phone. Transport advanced. Selected',names);
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
