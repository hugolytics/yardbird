import { parseArgs } from 'node:util';
import { applyReview, resolveComment, reviewTarget } from './src/model.mjs';

const { values, positionals } = parseArgs({
  options:{
    lesson:{type:'string', default:'blue-bossa'},
    cue:{type:'string'}, harmony:{type:'string'}, pattern:{type:'string'}, bpm:{type:'string'},
    'count-in':{type:'string'},
    from:{type:'string'},
    to:{type:'string'},
    note:{type:'string'},
    all:{type:'boolean'},
  },
  allowPositionals:true,
});
const [command = 'list', id] = positionals;
const endpoint = new URL('http://127.0.0.1:4177/api/project');
endpoint.searchParams.set('lesson', values.lesson);

async function request(options) {
  let response;
  try {
    response = await fetch(endpoint, options);
  } catch {
    throw new Error('Start the local lesson with npm run dev first.');
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

async function run() {
  const project = await request();
  const targetFor = comment => {
    const { slide, block } = reviewTarget(project.lesson, comment);
    return {...comment, slide:slide?.title ?? null, target:block ? {type:block.type, props:block.props} : null};
  };
  if (command === 'list') {
    console.log(JSON.stringify(project.comments.filter(comment => values.all || comment.status === 'open').map(targetFor), null, 2));
    return;
  }
  const comment = project.comments.find(item => item.id === id);
  if (!comment) throw new Error('Choose a comment ID from npm run agent -- list.');
  if (command === 'show') {
    console.log(JSON.stringify(targetFor(comment), null, 2));
    return;
  }
  if (!values.note) throw new Error('Use --note to describe the change for the reviewer.');
  let next;
  if (command === 'apply') {
    const patch = {};
    for (const field of ['cue','harmony','pattern']) if (values[field] !== undefined) patch[field] = values[field];
    for (const [option, field] of [['count-in','countIn'],['from','from'],['to','to'],['bpm','bpm']]) {
      if (values[option] !== undefined) patch[field] = Number(values[option]);
    }
    next = applyReview(project, id, patch, values.note).project;
  } else if (command === 'resolve') {
    next = resolveComment(project, id, values.note);
  } else {
    throw new Error('Use list, show, apply, or resolve.');
  }
  const saved = await request({
    method:'PUT',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({project:next, revision:project.revision}),
  });
  console.log(JSON.stringify({revision:saved.revision, comment:saved.comments.find(item => item.id === id)}, null, 2));
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
