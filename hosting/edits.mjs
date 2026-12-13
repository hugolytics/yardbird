import {localAudioSnapshot} from './local-audio.mjs';
import {validateProject} from '../src/model.mjs';
import {privateHeaders} from './access.mjs';

export const json = (value,status=200) => Response.json(value,{status,headers:privateHeaders});

// One instance per catalog lesson. SQLite compares the revision and writes the
// new snapshot synchronously, including when two editor tabs save together.
export class LessonEdits {
  constructor(state,env) {
    this.sql=state.storage.sql;
    this.assets=env.ASSETS;
    this.sql.exec('CREATE TABLE IF NOT EXISTS snapshot (id INTEGER PRIMARY KEY, project TEXT NOT NULL)');
  }
  async fetch(request) {
    const url=new URL(request.url);
    const base=await this.assets.fetch(new Request(url));
    if(!base.ok) return base;
    const seed=await base.json();
    const update=request.method==='PUT' ? await request.json().catch(()=>null) : null;
    const row=this.sql.exec('SELECT project FROM snapshot WHERE id=1').toArray()[0];
    const current=row ? localAudioSnapshot(JSON.parse(row.project),seed) : seed;
    if(request.method!=='PUT') return json(current);
    if(!update?.project || update.project.lesson?.id!==current.lesson.id) return json({error:'Invalid lesson.'},400);
    if(update.revision!==current.revision) return json({error:'This lesson changed. Reload before saving.'},409);
    try {
      const next=validateProject({...update.project,revision:current.revision+1});
      const data=JSON.stringify(next);
      if(new TextEncoder().encode(data).length>1024*1024) return json({error:'Lesson exceeds 1 MB.'},413);
      this.sql.exec('INSERT OR REPLACE INTO snapshot(id,project) VALUES (1,?)',data);
      return json(next);
    } catch (error) {return json({error:error.message},400);}
  }
}
