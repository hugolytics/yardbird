import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {validateProject} from '../src/model.mjs';
import {checkDownbeats} from './downbeats.mjs';

export function starter(id='side-door'){
  if(!['side-door','half-step'].includes(id))throw Error('Choose side-door or half-step as the starting lesson.');
  return new URL('../examples/'+id+'/',import.meta.url);
}
export const example=starter();

export function personalLesson(id) {
  if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error('Choose a lesson name such as quick-change.');
  }
  return new URL('../my-lessons/' + id + '/', import.meta.url);
}

export async function readLesson(directory,{preview=false}={}) {
  const project = JSON.parse(await readFile(new URL('lesson.json', directory), 'utf8'));
  const checked=validateProject(project);
  if(directory.href.startsWith(new URL('../my-lessons/',import.meta.url).href))
    await checkDownbeats(checked.lesson,directory,{preview});
  return checked;
}

export async function createLesson(id,template) {
  const source=starter(template);
  const destination = personalLesson(id);
  const title = id.split('-').join(' ').replace(/^./, c => c.toUpperCase());
  await mkdir(new URL('../', destination), {recursive:true});
  await mkdir(destination); // Refuse to overwrite an existing lesson.
  try {
    await cp(source, destination, {recursive:true, filter:path => !path.endsWith('.js')});
    const project = await readLesson(source);
    project.lesson.id = id;
    project.lesson.title = project.lesson.tune = title;
    await writeFile(new URL('lesson.json', destination), JSON.stringify(project,null,2) + '\n');
    const page = await readFile(new URL('index.html', destination), 'utf8');
    await writeFile(new URL('index.html', destination), page.replace(/<title>[^<]+<\/title>/, '<title>' + title + ' · Yardbird</title>'));
  } catch (error) {
    await rm(destination, {recursive:true,force:true});
    throw error;
  }
}
