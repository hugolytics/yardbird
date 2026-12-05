import { readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { validateProject } from './src/model.mjs';

export function createStore(path) {
  let queue = Promise.resolve();
  const read = async () => validateProject(JSON.parse(await readFile(path, 'utf8')));

  function save(input, expectedRevision) {
    const run = queue.then(async () => {
      const current = await read();
      if (current.revision !== expectedRevision) {
        throw Object.assign(new Error('The local copy changed. Reload it before saving.'), {status:409});
      }
      const next = validateProject({...input, revision:current.revision + 1});
      const temp = path + '.' + randomUUID() + '.tmp';
      try {
        await writeFile(temp, JSON.stringify(next, null, 2) + '\n', {mode:0o600, flag:'wx'});
        await rename(temp, path);
      } catch (error) {
        await unlink(temp).catch(() => {});
        throw error;
      }
      return next;
    });
    queue = run.catch(() => {});
    return run;
  }

  return {read, save};
}
