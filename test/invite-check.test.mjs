import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,exportJWK,SignJWT,importJWK,jwtVerify} from 'jose';
import checker from '../hosting/invite-check.mjs';

test('Access receives a nonce-bound signed decision for each invited identity',async t=>{
  const issuer='https://test.cloudflareaccess.com';
  const tenant=await generateKeyPair('RS256');
  const signer=await generateKeyPair('RS256',{extractable:true});
  const env={ACCESS_ISSUER:issuer,EVALUATION_KEY:JSON.stringify({...await exportJWK(signer.privateKey),kid:'answer',alg:'RS256'}),
    READER_DIRECTORY:{idFromName:id=>id,get:()=>({fetch:async(url,init)=>{
      assert.equal(url,'https://directory.internal/check');
      return Response.json({allowed:JSON.parse(init.body).email==='invited@example.org'});
    }})}};
  const tenantPublic={...await exportJWK(tenant.publicKey),kid:'tenant',alg:'RS256'};
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(String(url),issuer+'/cdn-cgi/access/certs');
    return Response.json({keys:[tenantPublic]});
  });
  const keys=await (await checker.fetch(new Request('https://checker.example/keys'),env)).json();
  assert.ok(!('d' in keys.keys[0]));
  const verifyKey=await importJWK(keys.keys[0],'RS256');
  async function check(claims) {
    const token=await new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:'tenant'})
      .setIssuedAt().setExpirationTime('1m').sign(tenant.privateKey);
    return checker.fetch(new Request('https://checker.example/',{method:'POST',body:JSON.stringify({token})}),env);
  }
  for(const [email,success] of [['INVITED@example.org',true],['someone@example.org',false]]) {
    const res=await check({identity:{email},nonce:'challenge'});
    const {payload}=await jwtVerify((await res.json()).token,verifyKey);
    assert.deepEqual([payload.success,payload.nonce],[success,'challenge']);
  }
  assert.equal((await check({email:'invited@example.org'})).status,403);
});
