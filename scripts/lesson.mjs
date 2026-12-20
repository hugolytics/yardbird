import {createLesson, personalLesson, readLesson} from './personal-lesson.mjs';

const [action, id, template] = process.argv.slice(2);
try {
  const folder = personalLesson(id);
  if (action === 'new') {
    await createLesson(id,template);
    await readLesson(folder,{preview:true});
    console.log('Created my-lessons/' + id + '/. Preview with npm run demo -- ' + id);
  } else if (action === 'check') {
    const {lesson} = await readLesson(folder);
    console.log(lesson.title + ' · ' + lesson.slides.length + ' slides · lesson structure OK');
  } else throw new Error('Choose new or check.');
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'That lesson already exists. Choose a new name.' : error.message);
  process.exitCode = 1;
}
