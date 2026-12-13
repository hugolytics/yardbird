import {lstat,readFile,copyFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {localMedia} from '../src/model.mjs';

// Walk only the lesson manifest. Never publish a whole working folder.
export function referencedMedia(lesson) {
  const files=new Set();
  function visit(value) {
    if(typeof value==='string' && localMedia(value)){
      if(!/^media\/[\w.-]+\.(?:mp3|wav|m4a|flac|ogg|mp4|webm|musicxml|xml|png|jpe?g|webp|svg|vtt)$/i.test(value))
        throw Error('Unsupported lesson media: '+value);
      files.add(value);
    }else if(value && typeof value==='object') Object.values(value).forEach(visit);
  }
  visit(lesson);
  return files;
}

export async function copyLesson({lesson,revision},folder,out,filename,seen=new Map()){
  await mkdir(resolve(out,'media'),{recursive:true});
  if(filename.startsWith('lessons/'))await mkdir(resolve(out,'lessons'),{recursive:true});
  if(!(await lstat(new URL('media',folder))).isDirectory())
    throw Error('Use a regular media directory.');
  const clean={...lesson};
  delete clean.sourcePages;
  delete clean.sourceEtudeId;
  for(const path of referencedMedia(clean)){
    const source=new URL(path,folder);
    const stat=await lstat(source);
    if(!stat.isFile() || !stat.size || stat.size>25*1024**2)throw Error('Check file type and size: '+path);
    if(seen.has(path)){
      if(!(await readFile(source)).equals(await readFile(seen.get(path))))
        throw Error('Two different recordings or scores use '+path+'. Give each a unique filename.');
    }else{
      await copyFile(source,resolve(out,path));
      seen.set(path,source);
    }
  }
  await writeFile(resolve(out,filename),JSON.stringify({lesson:clean,revision,comments:[]}));
}
