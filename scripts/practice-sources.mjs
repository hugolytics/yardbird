// Authoring only. Manifest and export receipts stay in the private checkout.
import {createHash} from 'node:crypto';
import {readFile,lstat} from 'node:fs/promises';
import {localMedia} from '../src/model.mjs';
const home = new URL('../.yardbird/',import.meta.url);
const read = async url=>JSON.parse(await readFile(url,'utf8'));
async function digest(url){
  if(!(await lstat(url)).isFile())throw Error('Use a regular audio file');
  return createHash('sha256').update(await readFile(url)).digest('hex');
}
export function practiceFiles(lesson){
  const files=new Set();
  const add=take=>{
    if(!take)return;
    if(take.file)files.add(take.file);
    for(const nested of [...(take.arrangements??[]),...(take.recordings??[])])add(nested);
  };
  for(const s of lesson.slides){
    if(['listen','contents'].includes(s.kind))continue;
    const room=s.practiceRoom??s.chapter??s.id;
    const band=lesson.spineBands?.[room];
    add(band);
    add(s.practiceAudio);
    add(s.warmupAudio);
    for(const take of [...(lesson.chapterTakes?.[room]??[]),...(s.extraTakes??[])])add(take);
    add(lesson.recordingPairs?.[room]);
    if(!band&&!s.practiceAudio&&lesson.tracks?.backing)files.add(lesson.tracks.backing);
  }
  return files;
}
export async function verifyPracticeSources(lesson,folder,{preview=false,store=home}={}){
  const root=new URL('../my-lessons/',store);
  if(!folder.href.startsWith(root.href))return;
  if(folder.href!==new URL(lesson.id+'/',root).href)throw Error('Lesson ID and folder differ');
  const files=practiceFiles(lesson);
  if(!files.size)return;
  let policy;
  try{policy=await read(new URL('practice-policy.json',store));}
  catch(e){
    if(e.code!=='ENOENT')throw e;
    // Installations without a private practice policy still support custom recordings.
    try{await lstat(new URL('personal-library/release.md',store));}
    catch(missing){if(missing.code==='ENOENT')return;throw missing;}
    const reason='Missing private practice policy. Restore the verified receipts before release.';
    if(preview)return console.warn(reason);
    throw Error(reason);
  }
  const errors=[];
  for(const file of files){
    try{
      if(!localMedia(file))throw Error('Expected local practice audio');
      const hash=await digest(new URL(file,folder));
      const entry=policy.lessons?.[lesson.id]?.[file];
      if(!entry||entry.sha256!==hash)throw Error('Unverified practice audio or changed file');
      if(entry.existing===true && policy.legacy?.includes(lesson.id))continue;
      if(policy.ownerExceptions?.[lesson.id]?.[file]?.sha256===hash &&
         policy.ownerExceptions[lesson.id][file].request?.trim())continue;
      if(!/^[a-f0-9-]{36}$/.test(entry.clipId??'')||!entry.evidence?.trim())
        throw Error('Missing Suno clip ID or musical audit');
      const receipt=new URL(entry.export,store);
      if(!receipt.href.startsWith(new URL('work/',store).href)||!receipt.href.endsWith('/files.json'))
        throw Error('Expected private Suno export receipt');
      const row=(await read(receipt)).find(v=>v.id===entry.clipId);
      if(!row||row.sha256!==entry.sourceSha256||!row.file||/[\\/]/.test(row.file))
        throw Error('Clip differs from verified export');
      const source=new URL('audio/'+encodeURIComponent(row.file),receipt);
      if(await digest(source)!==row.sha256)throw Error('Export audio no longer matches receipt');
      if(hash!==row.sha256 && !entry.edit?.trim())throw Error('Document the exact excerpt or transcode');
      const audit=new URL(entry.evidence,store);
      if(!audit.href.startsWith(new URL('work/',store).href)||!(await lstat(audit)).isFile())
        throw Error('Missing local audit evidence');
      const report=await read(audit);
      if(report.sha256!==hash || !report.bars?.length)
        throw Error('Audit must cover the delivered audio and include bar evidence');
    }catch(err){errors.push(file+' · '+err.message);}
  }
  if(errors.length){
    const reason='Practice band release blocked. Report the failure and recover the requested take.\n'+errors.join('\n');
    if(preview)return console.warn(reason);
    throw Error(reason);
  }
  console.log('Practice sources · checked '+files.size+' delivery files');
}
