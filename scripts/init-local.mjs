import {mkdir, writeFile} from 'node:fs/promises';

const directory = new URL('../private-config/', import.meta.url);
await mkdir(directory, {recursive:true});
try {
  await writeFile(new URL('media.json', directory), JSON.stringify({longSunoTakes:{}, listeningSources:{}}, null, 2), {flag:'wx'});
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
}
