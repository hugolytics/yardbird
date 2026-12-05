import {createRemoteJWKSet,jwtVerify,importJWK,SignJWT} from 'jose';
import {directory} from './readers.mjs';

let accessKeys;
export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    if(path!=='/keys' && path!=='/') return new Response(null,{status:404});
    const key=JSON.parse(env.EVALUATION_KEY);
    if(request.method==='GET' && path==='/keys') {
      const {kty,kid,n,e,alg}=key;
      return Response.json({keys:[{kty,kid,n,e,alg,use:'sig'}]});
    }
    if(request.method!=='POST' || path!=='/') return new Response(null,{status:405});
    try {
      const {token}=await request.json();
      accessKeys??=createRemoteJWKSet(new URL('/cdn-cgi/access/certs',env.ACCESS_ISSUER));
      // External Evaluation challenges carry an identity and nonce. Application
      // session JWTs use a different shape and cannot serve as challenges.
      const {payload}=await jwtVerify(token,accessKeys,{algorithms:['RS256'],requiredClaims:['exp','nonce','identity']});
      const email=payload.identity?.email;
      if(typeof email!=='string' || !email || !payload.nonce) return new Response(null,{status:403});
      const result=await directory(env,'check',email.toLowerCase());
      if(!result.ok) return new Response(null,{status:503});
      const {allowed}=await result.json();
      const signer=await importJWK(key,'RS256');
      const answer=await new SignJWT({success:allowed===true,nonce:payload.nonce}).setProtectedHeader({alg:'RS256',kid:key.kid})
        .setIssuedAt().setExpirationTime('60s').sign(signer);
      return Response.json({token:answer},{headers:{'Cache-Control':'no-store'}});
    } catch {return new Response(null,{status:403});}
  }
};
