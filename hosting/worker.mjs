import {createRemoteJWKSet,jwtVerify} from 'jose';
export {ReaderDirectory} from './readers.mjs';
import {directory} from './readers.mjs';
import {privateHeaders} from './access.mjs';

export {LessonEdits} from './edits.mjs';
import {json} from './edits.mjs';
const keySets=new Map();
async function verifiedEmail(request,env) {
  const token=request.headers.get('Cf-Access-Jwt-Assertion');
  if(!token || !env.ACCESS_ISSUER || !env.ACCESS_AUD) return false;
  const issuer=env.ACCESS_ISSUER;
  if(!keySets.has(issuer)) keySets.set(issuer,createRemoteJWKSet(new URL('/cdn-cgi/access/certs',issuer)));
  try {
    const {payload}=await jwtVerify(token,keySets.get(issuer),{
      issuer,audience:env.ACCESS_AUD,algorithms:['RS256'],requiredClaims:['email','exp']
    });
    const email=payload.email?.toLowerCase();
    return typeof email === 'string' && email.length ? email : null;
  } catch { return false; }
}
export default {
  async fetch(request,env) {
    const email=await verifiedEmail(request,env);
    if(!email) return new Response('Sign in to Yardbird.',{status:403,headers:privateHeaders});
    const url=new URL(request.url);
    const canEdit=email===env.OWNER_EMAIL?.trim().toLowerCase();
    const readers=new Set((env.READER_EMAILS ?? '').toLowerCase().split(',').map(s=>s.trim()));
    if(!canEdit && !readers.has(email)) {
      const admitted=env.READER_DIRECTORY && (await (await directory(env,'check',email)).json()).allowed;
      if(!admitted) return new Response('This email has no Yardbird invitation. Ask the owner to invite your sign-in email, or sign out and use an invited account.\n', {status:403,headers:{...privateHeaders,'Content-Type':'text/plain; charset=utf-8'}});
    }
    if(url.pathname==='/api/session') return json({email,canEdit});
    if(url.pathname==='/api/invites') {
      if(!canEdit) return json({error:'Only the owner can invite readers.'},403);
      if(request.method!=='POST') return json({error:'Expected POST.'},405);
      if(request.headers.get('origin')!==url.origin || request.headers.get('content-type')?.split(';')[0]!=='application/json')
        return json({error:'Create invites from Yardbird.'},403);
      const body=await request.json().catch(()=>null);
      const recipient=typeof body?.email==='string' ? body.email.trim().toLowerCase() : '';
      if(recipient.length>254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipient))
        return json({error:'Enter one valid email address.'},400);
      const grant=await directory(env,'grant',recipient);
      if(!grant.ok) return json({error:'The invitation could not be saved.'},503);
      return json({email:recipient,url:new URL('/',url).href});
    }
    const save=url.pathname==='/api/project';
    const match=/^\/lessons\/([a-z0-9-]+)\.json$/.exec(url.pathname);
    if(save || (match && request.method==='GET' && env.LESSON_EDITS)) {
      if(save && !canEdit) return json({error:'Only the lesson owner can edit.'},403);
      if(save && request.method!=='PUT') return json({error:'Expected PUT.'},405);
      if(save && (request.headers.get('origin')!==url.origin ||
        request.headers.get('content-type')?.split(';')[0]!=='application/json')) return json({error:'Save from the lesson editor.'},403);
      const id=save ? url.searchParams.get('lesson') : match[1];
      // The exported library is authoritative, including teacher-created IDs.
      if(!id || !/^[a-z0-9-]+$/.test(id))return json({error:'Unknown lesson.'},404);
      const seed=await env.ASSETS.fetch(new Request(new URL('/lessons/'+id+'.json',url),{method:'HEAD'}));
      if(!seed.ok)return json({error:'Unknown lesson.'},404);
      const stub=env.LESSON_EDITS.get(env.LESSON_EDITS.idFromName(id));
      return stub.fetch(new Request(new URL('/lessons/'+id+'.json',url),save ? {method:'PUT',body:await request.text()} : {}));
    }
    return serveLesson(request,env);
  }
};

export async function serveLesson(request,env) {
    if(!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{...privateHeaders,Allow:'GET, HEAD'}});
    const url=new URL(request.url);
    if(url.pathname==='/') url.pathname='/index.html';
    const headers=new Headers(request.headers);
    for (const name of ['Authorization','Cookie','Cf-Access-Jwt-Assertion','Cf-Access-Authenticated-User-Email']) headers.delete(name);
    const asset=await env.ASSETS.fetch(new Request(url,{method:request.method,headers}));
    const output=new Headers(asset.headers);
    for(const [key,value] of Object.entries(privateHeaders))output.set(key,value);
    // Some asset bindings serve the entire MP3 even when Safari asks for a byte window.
    const range=headers.get('Range');
    if(asset.status===200 && request.method==='GET' && range && url.pathname.endsWith('.mp3')){
      const data=await asset.arrayBuffer();
      const parts=/^bytes=(\d*)-(\d*)$/.exec(range);
      const size=data.byteLength;
      const start=parts?.[1] ? Number(parts[1]) : Math.max(0,size-Number(parts?.[2]));
      const end=parts?.[1] && parts[2] ? Math.min(size-1,Number(parts[2])) : size-1;
      if(!parts || (!parts[1] && !parts[2]) || !(start<=end && start<size))return new Response(null,{status:416,headers:{...privateHeaders,'Content-Range':'bytes */'+size}});
      output.set('Content-Length',String(end-start+1));
      output.set('Content-Range','bytes '+start+'-'+end+'/'+size);
      output.set('Accept-Ranges','bytes');
      return new Response(data.slice(start,end+1),{status:206,headers:output});
    }
    return new Response(asset.body,{status:asset.status,headers:output});
}
