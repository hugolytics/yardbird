import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

const hasLibrary = existsSync(new URL('../data/project.json', import.meta.url));
const publicTests = ['test/practice-sources.test.mjs', 'test/repertoire.test.mjs', 'test/downbeats.test.mjs', 'test/intake.test.mjs', 'test/authoring.test.mjs', 'test/classroom.test.mjs', 'test/local-audio.test.mjs', 'test/band-form.test.mjs', 'test/band-position.test.mjs', 'test/score-interaction.test.mjs', 'test/chord-practice.test.mjs', 'test/invite-check.test.mjs', 'test/public-example.test.mjs', 'test/showcase-recordings.test.mjs'];
console.log(hasLibrary ? 'Testing the full local library.' : 'Testing the public checkout.');
const result = spawnSync(process.execPath, ['--test', ...(hasLibrary ? [] : publicTests), ...process.argv.slice(2)], {stdio:'inherit'});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
