import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {validateProject} from '../src/model.mjs';

export const example = new URL('../examples/side-door/', import.meta.url);

export function personalLesson(id) {
  if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error('Choose a lesson name such as quick-change.');
  }
  return new URL('../my-lessons/' + id + '/', import.meta.url);
}

export async function readLesson(directory) {
  const project = JSON.parse(await readFile(new URL('lesson.json', directory), 'utf8'));
  return validateProject(project);
}

export async function createLesson(id) {
  const destination = personalLesson(id);
  const title = id.split('-').join(' ').replace(/^./, c => c.toUpperCase());
  await mkdir(new URL('../', destination), {recursive:true});
  await mkdir(destination); // Refuse to overwrite an existing lesson.
  try {
    await cp(example, destination, {recursive:true, filter:path => !path.endsWith('.js')});
    const project = await readLesson(destination);
    project.lesson.id = id;
    project.lesson.title = project.lesson.tune = title;
    await writeFile(new URL('lesson.json', destination), JSON.stringify(project,null,2) + '\n');
    const page = await readFile(new URL('index.html', destination), 'utf8');
    await writeFile(new URL('index.html', destination), page.replace('<title>Side Door', '<title>' + title));
  } catch (error) {
    await rm(destination, {recursive:true,force:true});
    throw error;
  }
}
