import {json} from './edits.mjs';

// This object is only reachable through the Worker. Grants are keyed by the
// verified Cloudflare email, so forwarding a library URL cannot transfer access.
export class ReaderDirectory {
  constructor(state) {
    this.sql=state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS readers (email TEXT PRIMARY KEY, invited_at INTEGER NOT NULL)');
  }
  async fetch(request) {
    const {email}=await request.json();
    if (new URL(request.url).pathname==='/grant') {
      this.sql.exec('INSERT OR IGNORE INTO readers VALUES (?,?)',email,Date.now());
      return json({email});
    }
    const rows=this.sql.exec('SELECT 1 FROM readers WHERE email=?',email).toArray();
    return json({allowed:rows.length>0});
  }
}

export function directory(env,path,email) {
  const binding=env.READER_DIRECTORY;
  const stub=binding.get(binding.idFromName('readers'));
  return stub.fetch('https://directory.internal/'+path,{method:'POST',body:JSON.stringify({email})});
}
