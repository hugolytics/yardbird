import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {connectSuno,sunoStatus,endpoint,describeSuno} from '../scripts/suno-connection.mjs';

const server={name:'suno',enabled:true,transport:{url:endpoint},auth_status:'o_auth'};
function inspect(servers){
  return sunoStatus(()=>({status:0,stdout:JSON.stringify(servers)}));
}

test('show missing access and never expose other server credentials',()=>{
  const status=inspect([{name:'other',secret:'private'}]);
  assert.deepEqual(status,{state:'missing'});
  assert.match(describeSuno(status),/Ask the musician/);
  assert.equal(sunoStatus(()=>({status:1})).state,'unavailable');
  assert.equal(sunoStatus(()=>({status:0,stdout:'?'})).state,'unavailable');
});
test('leave disabled or conflicting servers alone',()=>{
  for(const entry of [{...server,enabled:false},{...server,transport:{url:'https://example.org'}}]){
    assert.throws(()=>connectSuno(assert.fail,{inspect:()=>inspect([entry])}),/Leave settings intact/);
  }
});
test('register and authorize once, including hosts where add opens OAuth',()=>{
  for(const onAdd of [true,false]){
    let entries=[];
    const calls=[];
    const run=(...command)=>{
      calls.push(command);
      entries=[{...server,auth_status:onAdd||command[2]==='login'?'o_auth':'not_logged_in'}];
    };
    const connect=()=>connectSuno(run,{inspect:()=>inspect(entries)});
    if(onAdd)connect();
    else assert.throws(connect,/Finish the current sign-in/);
    assert.equal(calls.length,1);
    connect();
    connect();
    assert.deepEqual(calls[0],['codex','mcp','add','suno','--url',endpoint]);
    assert.equal(calls.length,onAdd?1:2);
    if(!onAdd)assert.deepEqual(calls[1],['codex','mcp','login','suno']);
  }
});
test('a late registration callback does not launch a second Suno window',()=>{
  let entries=[];
  const register=()=>{entries=[{...server,auth_status:'unknown'}];};
  connectSuno(register,{login:false,inspect:()=>inspect(entries)});
  entries=[server];
  connectSuno(assert.fail,{inspect:()=>inspect(entries)});
});
test('checkpoint and download contracts work without model weights',()=>{
  const result=spawnSync('python3',['tools/author/test_intake.py'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
});
