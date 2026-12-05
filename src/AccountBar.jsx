import React,{useEffect,useRef,useState} from 'react';
import {Check,Copy,LogIn,LogOut,Mail,UserPlus,X} from 'lucide-react';
import birds from './assets/yardbird.svg';

const sharedSite=import.meta.env.VITE_SHARED_SITE;
const logout='/cdn-cgi/access/logout?returnTo='+encodeURIComponent(location.origin+'/');

export function AccountBar({session}) {
  const dialog=useRef(null);
  const [email,setEmail]=useState('');
  const [invite,setInvite]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [copied,setCopied]=useState(false);
  const pending=useRef(false);
  useEffect(()=>{
    if(!session?.canEdit) dialog.current?.close();
  },[session?.canEdit]);
  async function createInvite(event) {
    event.preventDefault();
    if(pending.current) return;
    pending.current=true;
    setBusy(true);
    setMessage('');
    try {
      const response=await fetch('/api/invites',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});
      if(!response.headers.get('content-type')?.includes('application/json')) throw Error('Sign in as the owner and try again.');
      const result=await response.json();
      if(!response.ok) throw Error(result.error || 'Could not create the invitation.');
      setInvite(result);
    } catch(error) {setMessage(error.message);}
    finally {pending.current=false;setBusy(false);}
  }
  async function copyLink() {
    try {await navigator.clipboard.writeText(invite.url);setCopied(true);}
    catch {setMessage('Select and copy the link below.');}
  }
  const subject='Join me on Yardbird';
  const body=invite && 'I’ve invited you to practice on Yardbird. Open '+invite.url+' and sign in with '+invite.email+' to receive your email code.';
  return <header className="account-bar">
    <a className="yardbird-brand" href="?view=lessons" aria-label="Yardbird lessons"><img src={birds} alt=""/><span>Yardbird</span></a>
    <div className="account-actions">
      {session?.email && <span className="account-email" title={session.email}>{session.email}</span>}
      {session?.canEdit && <button className="account-control invite-control" onClick={()=>{
        setEmail('');setInvite(null);setMessage('');setCopied(false);dialog.current.showModal();
      }}><UserPlus size={16}/> Invite</button>}
      {session?.email ? <a className="account-control" href={logout} title={'Sign out of '+session.email} aria-label={'Sign out of '+session.email}><LogOut size={16}/> Sign out</a>
        : sharedSite && <a className="account-control" href={sharedSite}><LogIn size={16}/> Sign in</a>}
    </div>
    {session?.canEdit && <dialog ref={dialog} className="invite-dialog" aria-labelledby="invite-title">
      <button className="icon-control dialog-close" onClick={()=>dialog.current.close()} aria-label="Close invitation"><X size={20}/></button>
      <h2 id="invite-title">{invite?'Invitation ready':'Invite a reader'}</h2>
      {invite ? <>
        <p><strong>{invite.email}</strong> can now open the lessons with an email sign-in code.</p>
        <input aria-label="Invitation link" readOnly value={invite.url} onFocus={event=>event.target.select()}/>
        <div className="invite-actions"><a className="solid-button" href={'mailto:'+encodeURIComponent(invite.email)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)}><Mail size={17}/> Open email draft</a>
          <button className="quiet-button" onClick={copyLink}>{copied?<Check size={17}/>:<Copy size={17}/>} {copied?'Copied':'Copy link'}</button></div>
      </> : <form onSubmit={createInvite}>
        <label htmlFor="invite-email">Reader’s email</label>
        <input id="invite-email" type="email" autoComplete="email" required autoFocus maxLength={254} value={email} onChange={event=>setEmail(event.target.value)} />
        <p>They’ll use this address to sign in and play all the lessons.</p>
        <button disabled={busy} className="solid-button">{busy?'Creating…':'Create invitation'}</button>
      </form>}
      {message && <p role="alert">{message}</p>}
    </dialog>}
  </header>;
}
