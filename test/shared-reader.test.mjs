import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {ReaderDirectory} from '../hosting/readers.mjs';
import worker,{serveLesson} from '../hosting/worker.mjs';

const env={OWNER_EMAIL:"owner@example.org",READER_EMAILS:"reader@example.org",
  ASSETS:{fetch(request){
    assert.equal(request.headers.get('Authorization'),null);
    return new Response(new Uint8Array([0,1,2,3,4,5]),{headers:{'Content-Type':'audio/mpeg'}});
  }}};
const request=(path,headers={})=>new Request('https://practice.example'+path,{headers});
test('shared reader challenges direct requests for scores, audio and lesson data',async()=>{
  for (const path of ['/','/lessons/montuno.json','/media/band.mp3','/media/solo.musicxml']){
    for(const authorization of ['', 'Basic '+btoa('practice:wrong')]){
      const res=await worker.fetch(request(path,{authorization}),env);
      assert.equal(res.status,403);
    }
  }
});
test('authenticated Safari audio requests receive the requested bytes',async()=>{
  const authorization='Basic '+btoa('practice:test-only');
  for(const [range,expected] of [['bytes=0-1',[0,1]],['bytes=3-',[3,4,5]],['bytes=-2',[4,5]]]){
    const res=await serveLesson(request('/media/solo.mp3',{authorization,range}),env);
    assert.equal(res.status,206);
    assert.match(res.headers.get('Cache-Control'),/private/);
    assert.deepEqual([...new Uint8Array(await res.arrayBuffer())],expected);
  }
  assert.equal((await serveLesson(request('/media/solo.mp3',{authorization,range:'bytes=12-20'}),env)).status,416);
});

test('only signed identities for the two practice readers can open a protected asset',async t=>{
  const issuer='https://practice-test.cloudflareaccess.com';
  const audience='pocket-practice-test';
  const {privateKey,publicKey}=await generateKeyPair('RS256');
  const jwk={...await exportJWK(publicKey),kid:'practice-test',alg:'RS256'};
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(String(url),issuer+'/cdn-cgi/access/certs');
    return Response.json({keys:[jwk]});
  });
  const now=Math.floor(Date.now()/1000);
  for (const [email,aud,expiry,status] of [
    ['owner@example.org',audience,now+120,200],
    ['reader@example.org',audience,now+120,200],
    ['someone@example.org',audience,now+120,403],
    ['owner@example.org','other-app',now+120,403],
    ['owner@example.org',audience,now-1,403]
  ]) {
    const jwt=await new SignJWT({email}).setProtectedHeader({alg:'RS256',kid:jwk.kid})
      .setIssuer(issuer).setAudience(aud).setExpirationTime(expiry).sign(privateKey);
    const res=await worker.fetch(request('/lessons/montuno.json',{'Cf-Access-Jwt-Assertion':jwt}),
      {...env,ACCESS_ISSUER:issuer,ACCESS_AUD:audience});
    assert.equal(res.status,status);
  }
});

test('only the signed owner can save, and both accounts read the saved version',async t=>{
  const {LessonEdits}=await import('../hosting/edits.mjs');
  const {DatabaseSync}=await import('node:sqlite');
  const {readFileSync}=await import('node:fs');
  const seed=JSON.parse(readFileSync(new URL('../data/montuno.json',import.meta.url)));
  const issuer='https://owner-test.cloudflareaccess.com';
  const audience='lessons';
  const {privateKey,publicKey}=await generateKeyPair('RS256');
  const jwk={...await exportJWK(publicKey),kid:'owner-test',alg:'RS256'};
  t.mock.method(globalThis,'fetch',async()=>Response.json({keys:[jwk]}));
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const sql={exec(query,...args) {
    const rows=db.prepare(query).all(...args);
    return {toArray:()=>rows};
  }};
  const assets={fetch:()=>Response.json(seed)};
  const directory=new ReaderDirectory({storage:{sql}});
  const object=new LessonEdits({storage:{sql}},{ASSETS:assets});
  const env={OWNER_EMAIL:"owner@example.org",READER_EMAILS:"reader@example.org",ACCESS_ISSUER:issuer,ACCESS_AUD:audience,ASSETS:assets,
    READER_DIRECTORY:{idFromName:id=>id,get:()=>({fetch:(url,init)=>directory.fetch(new Request(url,init))})},
    LESSON_EDITS:{idFromName:id=>id,get:()=>object}};
  const headers=async email=>({
    'Cf-Access-Jwt-Assertion':await new SignJWT({email}).setProtectedHeader({alg:'RS256',kid:'owner-test'})
      .setIssuer(issuer).setAudience(audience).setExpirationTime('5m').sign(privateKey),
    'Cf-Access-Authenticated-User-Email':'owner@example.org',
    Origin:'https://practice.example','Content-Type':'application/json'
  });
  const owner=await headers('owner@example.org'),guest=await headers('reader@example.org');
  for(const [h,canEdit] of [[owner,true],[guest,false]]) {
    assert.deepEqual(await (await worker.fetch(request('/api/session',h),env)).json(),{canEdit,email:canEdit?'owner@example.org':'reader@example.org'});
  }
  const newcomer=await headers('new@example.org');
  const get=(path,h)=>worker.fetch(request(path,h),env);
  const grant=(h,email)=>worker.fetch(new Request('https://practice.example/api/invites',{
    method:'POST',headers:h,body:JSON.stringify({email})}),env);
  assert.equal((await get('/media/score.musicxml',newcomer)).status,403);
  assert.equal((await grant(guest,'new@example.org')).status,403);
  assert.equal((await grant({...owner,Origin:'https://elsewhere.example'},'new@example.org')).status,403);
  assert.equal((await grant(owner,'invalid')).status,400);
  for(let retry=0;retry<2;retry++) assert.deepEqual(await (await grant(owner,' NEW@example.org ')).json(),
    {email:'new@example.org',url:'https://practice.example/'});
  assert.deepEqual(await (await get('/api/session',newcomer)).json(),{email:'new@example.org',canEdit:false});
  assert.equal((await get('/media/score.musicxml',newcomer)).status,200);
  assert.equal((await grant(newcomer,'other@example.org')).status,403);
  assert.equal((await get('/api/project',newcomer)).status,403);
  assert.equal((await get('/lessons/montuno.json',await headers('forwarded@example.org'))).status,403);
  const changed=structuredClone(seed);
  changed.lesson.slides[0].title='Saved title';
  const save=h=>worker.fetch(new Request('https://practice.example/api/project?lesson=montuno',{
    method:'PUT',headers:h,body:JSON.stringify({revision:seed.revision,project:changed})}),env);
  assert.equal((await save(guest)).status,403);
  assert.equal((await save({...owner,Origin:'https://another.example'})).status,403);
  assert.deepEqual((await Promise.all([save(owner),save(owner)])).map(r=>r.status).sort(),[200,409]);
  assert.equal((await (await worker.fetch(request('/lessons/montuno.json',guest),env)).json()).lesson.slides[0].title,'Saved title');
});
