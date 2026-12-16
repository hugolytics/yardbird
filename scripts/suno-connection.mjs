import {spawnSync} from 'node:child_process';

export const endpoint = 'https://api.suno.com/mcp';

// Never print the MCP inventory. Other servers can have private headers.
export function sunoStatus(exec=spawnSync) {
  const result=exec('codex',['mcp','list','--json'],{encoding:'utf8',timeout:15000});
  if(result.status!==0) return {state:'unavailable'};
  let servers;
  try { servers=JSON.parse(result.stdout); } catch { return {state:'unavailable'}; }
  if(!Array.isArray(servers)) return {state:'unavailable'};
  const server=servers.find(s=>s.name==='suno') ?? servers.find(s=>s.transport?.url===endpoint);
  if(!server) return {state:'missing'};
  if(!server.enabled || server.transport?.url!==endpoint || !/^[a-zA-Z0-9_-]+$/.test(server.name))
    return {state:'conflict'};
  const signedIn=['o_auth','oauth','bearer_token'].includes(server.auth_status);
  return {state:signedIn?'configured':'unverified',name:server.name};
}

export function describeSuno({state}) {
  const action={
    unavailable:'Cannot inspect Codex. Ask to connect the direct Suno server in the active host.',
    conflict:'A disabled or different entry exists. Ask which direct Suno connection to use. Leave settings intact.',
    missing:'Ask the musician to connect Suno for the band. With consent, run npm run studio -- connect-suno.',
    unverified:'Direct server registered. Check account access in the agent. If missing, ask to sign in and run npm run studio -- connect-suno.',
    configured:'Direct credentials detected. Verify the intended account, plan and available credits in the agent.'
  };
  return 'Suno · '+action[state];
}

export function connectSuno(run,{login=true,inspect=sunoStatus}={}) {
  let status=inspect();
  // Registration can itself open a browser. Never start a second OAuth
  // request on a delayed or cancelled callback in the same invocation.
  if(status.state==='missing'){
    run('codex','mcp','add','suno','--url',endpoint);
    status=inspect();
  }else if(login && status.state==='unverified'){
    run('codex','mcp','login',status.name);
    status=inspect();
  }
  if(!status.name) throw Error(describeSuno(status));
  if(login && status.state!=='configured')
    throw Error('Suno access unconfirmed. Keep the lesson open. Finish the current sign-in, then check studio doctor. Only retry connect-suno if no sign-in opened or it expired.');
  console.log(describeSuno(status));
}
