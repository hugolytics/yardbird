// Optional, from the repository root with Playwright and its Chromium installed:
// npm run build:showcase && node scripts/check-score-gestures.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {preview} from 'vite';

const {chromium}=createRequire(import.meta.url)('playwright');
const server=await preview({configFile:false,publicDir:false,build:{outDir:'dist-showcase'},
  preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page=await browser.newPage({viewport:{width:1194,height:748},hasTouch:true});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('yardbird.lesson-navigation.v1','1'));
  await page.goto(server.resolvedUrls.local[0]+'play/#/the-pickup');
  const score=page.locator('#the-pickup .score-viewport');
  const bar=n=>score.locator('[data-score-bar="'+n+'"]');
  const audio=page.locator('.spine-band audio');
  const playing=()=>page.waitForFunction(()=>!document.querySelector('.spine-band audio').paused);
  async function checkLoop(expected) {
    await playing();
    await score.locator('.loop-measure').first().waitFor();
    assert.deepEqual(await score.locator('.loop-measure').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.scoreBar))),expected);
    assert.equal(new URL(page.url()).hash,'#/the-pickup');
  }
  await bar(1).locator('.notehead').first().click();
  await score.locator('.score-cursor').waitFor({state:'attached'});
  assert.ok(await audio.evaluate(a=>a.paused && a.currentTime>0));
  await bar(1).locator('.notehead').nth(1).dblclick();
  await playing();
  await bar(2).dragTo(bar(3));
  await checkLoop([2,3]);
  await page.locator('#the-pickup .staff-loop-toggle').click();

  // Playwright's touchscreen API only supports tap. Dispatch a real touch
  // sequence through Chromium to exercise gesture ownership in the deck.
  const cdp=await page.context().newCDPSession(page);
  async function touch(type,n){
    const box=n && await bar(n).boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:box ?
      [{x:box.x+box.width/2,y:box.y+box.height/2}] : []});
  }
  await page.locator('[data-score-hold]').waitFor({state:'detached'});
  await touch('touchStart',1);
  await page.locator('#the-pickup [data-score-hold]').waitFor();
  await touch('touchMove',3);
  await touch('touchEnd');
  await checkLoop([1,2,3]);
  assert.deepEqual(errors,[]);
  console.log('Passed score cue, double-click, mouse drag and touch hold-drag.');
} finally {
  await browser?.close();
  await server.close();
}
