import {validArrangement} from './band-form.mjs';
import { performedBars } from './performed-form.mjs';
import { harmonyNames, patterns } from './practice-ideas.mjs';
export const maxPracticeBars = lesson => lesson.maxPracticeBars ?? 4;
export const BLOCK_TYPES = ['paragraph', 'heading', 'bulletListItem', 'listening', 'columns', 'score', 'practice', 'track', 'engravedExcerpt', 'scoreViewer', 'video', 'idea', 'study', 'keyWarmup', 'chorusChart'];
const DISPLAY_TYPES = ['cover', 'listen', 'transfer', 'practice', 'record', 'plain', 'contents'];
const idPattern = /^[a-zA-Z0-9_-]+$/;
const assetPattern = /^media\/[a-zA-Z0-9_.-]+$/;
const validId = id => typeof id === 'string' && idPattern.test(id);

function requireValue(ok, message) {
  if (!ok) throw new Error(message);
}

export function chaptersFor(slides) {
  const chapters = [];
  for (const slide of slides) {
    const key = slide.chapter ?? slide.id;
    if (chapters.at(-1)?.key === key) chapters.at(-1).slides.push(slide);
    else chapters.push({key, slides:[slide]});
  }
  return chapters;
}

export function slideCoordinates(chapters, slideId) {
  const horizontal = chapters.findIndex(chapter => chapter.slides.some(slide => slide.id === slideId));
  if (horizontal < 0) return {horizontal:0, vertical:0};
  return {horizontal, vertical:chapters[horizontal].slides.findIndex(slide => slide.id === slideId)};
}

// Each distinct practice task is reachable by a swipe in presentation mode.
export function presentationChapters(slides) {
  const chapters=[];
  for (const slide of slides) {
    const key=slide.topic ?? slide.chapter ?? slide.id;
    if (chapters.at(-1)?.key!==key) chapters.push({key,slides:[]});
    chapters.at(-1).slides.push(slide);
  }
  return chapters;
}

export function rangeFor(lesson, { from, to }) {
  requireValue(Number.isInteger(from) && Number.isInteger(to) &&
    from >= 1 && to >= from && to <= lesson.measures.length && to - from < maxPracticeBars(lesson),
  `Choose a range of 1–${maxPracticeBars(lesson)} consecutive ${lesson.rangeUnit || 'call'}s.`);
  const measures = lesson.measures.slice(from - 1, to);
  requireValue(measures.every(measure => measure.group === measures[0].group), 'Keep the range inside the same practice section.');
  return measures;
}

export function planFor(lesson, props, mode, {speed = 1, tracks = lesson.tracks} = {}) {
  const measures = rangeFor(lesson, props);
  const first = measures[0];
  const last = measures.at(-1);
  const sourceBeat = 60 / (first.bpm ?? lesson.bpm);
  const section = lesson.measures.filter(measure => measure.group === first.group);
  const leadIn = first.answer == null ? first.end - first.start : sourceBeat * 4;
  const tail = last.answer == null ? last.end - last.start : sourceBeat * 4;
  const context = mode === 'context';
  const countIn = context ? 0 : props.countIn;
  return {
    measures,
    beat:sourceBeat / speed,
    speed,
    countIn,
    accentEvery:first.meter === '6/8' ? 2 : 4,
    countSeconds: countIn * sourceBeat / speed,
    start: context ? Math.max(section[0].start, first.start - leadIn) : first.start,
    end: context ? Math.min(section.at(-1).end, last.end + tail) : last.end,
    file: tracks[mode === 'backing' ? 'backing' : 'demonstration'],
  };
}

export function positionAt(plan, elapsed, looping) {
  if (elapsed < plan.countSeconds) return {phase:'count', bar:null, trackTime:plan.start};
  const duration = plan.end - plan.start;
  const played = (elapsed - plan.countSeconds) * (plan.speed ?? 1);
  if (!looping && played >= duration) return {phase:'done', bar:null, trackTime:plan.end};
  const trackTime = plan.start + (looping ? played % duration : played);
  const measure = plan.measures.find(item => trackTime >= item.start && trackTime < item.end);
  const phase = measure ? (measure.answer == null ? 'play' : trackTime < measure.answer ? 'call' : 'answer') : 'context';
  return {phase, bar:measure?.number ?? null, trackTime};
}

export function reviewTarget(lesson, comment) {
  const slide = lesson.slides.find(item => item.id === comment.slideId);
  let block;
  if (slide) walkBlocks(slide.blocks, item => { if (item.id === comment.blockId) block = item; });
  return {slide, block};
}

export function walkBlocks(blocks, visit) {
  for (const block of blocks) {
    visit(block);
    if (block.children?.length) walkBlocks(block.children, visit);
  }
}

export function localMedia(path) {
  return assetPattern.test(path) ? './' + path : undefined;
}

export function externalLink(url) {
  try {
    return new URL(url).protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

export function embedLink(value, provider) {
  const url = externalLink(value);
  if (!url) return;
  const {hostname, pathname} = new URL(url);
  const youtube = hostname === 'www.youtube-nocookie.com' && /^\/embed\/[\w-]{11}$/.test(pathname);
  return provider === 'youtube' && youtube ? url : undefined;
}

export function validateProject(project) {
  requireValue(project && Number.isInteger(project.revision) && project.revision >= 1, 'The project has no valid revision.');
  const { lesson, comments } = project;
  requireValue(lesson && typeof lesson.title === 'string' && lesson.title.trim() && validId(lesson.id), 'The lesson needs a title and ID.');
  requireValue(Number.isFinite(lesson.bpm) && lesson.bpm > 0 &&
    Number.isFinite(lesson.trackDuration) && lesson.trackDuration > 0 &&
    localMedia(lesson.tracks?.backing) && localMedia(lesson.tracks?.demonstration), 'The tracks or tempo are missing.');
  const validTracks = tracks => localMedia(tracks?.backing) && localMedia(tracks?.demonstration);
  if (lesson.slowTracks) requireValue(validTracks(lesson.slowTracks), 'The slow practice tracks are missing.');
  requireValue(Array.isArray(lesson.measures) && lesson.measures.length > 0, 'The lesson needs a timing map.');
  lesson.measures.forEach((measure, index) => {
    requireValue(measure.number === index + 1 && (localMedia(measure.image) || localMedia(lesson.musicXml)) &&
      [measure.start, measure.end].every(Number.isFinite) &&
      measure.start >= 0 && measure.start < measure.end &&
      (measure.answer == null || (Number.isFinite(measure.answer) && measure.start < measure.answer && measure.answer < measure.end)) &&
      (measure.bpm === undefined || (Number.isFinite(measure.bpm) && measure.bpm > 0)) &&
      (!measure.notes || (Array.isArray(measure.notes) && measure.notes.every(note =>
        Number.isFinite(note.start) && Number.isFinite(note.end) && note.start >= measure.start - .001 &&
        note.start < note.end && note.end <= measure.end + .001))) &&
      measure.end <= lesson.trackDuration &&
      (index === 0 || (measure.group === lesson.measures[index - 1].group
        ? Math.abs(measure.start - lesson.measures[index - 1].end) < 0.001
        : measure.start >= lesson.measures[index - 1].end)),
    'Check the source timing for call ' + (index + 1) + '.');
  });
  requireValue(Array.isArray(lesson.slides) && lesson.slides.length > 0, 'Keep at least one slide.');
  if (lesson.practiceKeys) {
    const keys = lesson.practiceKeys;
    requireValue(Array.isArray(keys) && keys.some(key => key.semitones === 0) && localMedia(lesson.musicXml) &&
      new Set(keys.map(key => key.semitones)).size === keys.length && keys.every(key =>
        Number.isInteger(key.semitones) && validTracks(key.tracks) && validTracks(key.slowTracks) &&
        ['major','minor'].every(mode => ['written','concert','transpose'].every(field => typeof key[mode]?.[field] === 'string'))),
      'Each practice key needs matching notation and audio.');
  }
  for (const takes of [...Object.values(lesson.chapterTakes ?? {}), ...lesson.slides.map(s=>s.extraTakes ?? [])]) {
    requireValue(Array.isArray(takes) && takes.every(take=>localMedia(take?.file)),
      'Each alternate take needs a local media file.');
  }
  for (const spine of Object.values(lesson.spineBands ?? {})) {
    const map = spine.recordedScore;
    if (spine.arrangements) {
      const options=spine.arrangements;
      requireValue(Array.isArray(options) && options.length>0 &&
        new Set(options.map(a=>a?.id)).size===options.length &&
        options.every(a=>validId(a?.id) && localMedia(a.file) && a.title && validArrangement(a,map)),
        'Each band needs a complete written chord chart, its own measured downbeats and a matching phrase.');
    }
    if (map?.backingTimes) {
      const t=map.backingTimes;
      requireValue(Array.isArray(t) && t.length===map.bars.length+1 &&
        t.every((s,i)=>Number.isFinite(s) && s>=0 && (!i || t[i-1]<s)),
        'Supply one measured backing downbeat per score visit and one end boundary.');
    }
    if (!map?.sections) continue;
    const visits = performedBars(map.sections, map.bars.map(([, time]) => time));
    requireValue(visits.every(([bar], i) => bar === map.bars[i][0]) && map.end > visits.at(-1)[1],
      'The recorded downbeats must follow the printed bar numbers in performance order.');
  }
  const chapterIds = chaptersFor(lesson.slides).map(chapter => chapter.key);
  requireValue(chapterIds.every(validId) && new Set(chapterIds).size === chapterIds.length,
    'Keep each chapter’s slides together.');
  if (lesson.sleeve) {
    const {image,title,subtitle,listen,paper,ink}=lesson.sleeve;
    requireValue(localMedia(image) && /\.(webp|png|jpe?g)$/i.test(image) &&
      [title,subtitle,listen].every(text=>typeof text==='string' && text.trim()) &&
      [paper,ink].every(color=>/^#[\da-f]{6}$/i.test(color)), 'Check the cover image, copy and colors.');
  }
  const slideIds = new Set();
  const blockIds = new Set();
  for (const slide of lesson.slides) {
    requireValue(validId(slide.id) && !slideIds.has(slide.id) &&
      typeof slide.title === 'string' && slide.title.trim() && DISPLAY_TYPES.includes(slide.kind),
    'Slides need unique IDs and titles.');
    if (slide.sourceExcerpt) {
      const {file,label,startAt,stopAt,cue}=slide.sourceExcerpt;
      requireValue(localMedia(file) && /\.(mp3|m4a|wav|ogg|flac)$/i.test(file) &&
        typeof label==='string' && label.trim() && (cue==null || typeof cue==='string') &&
        Number.isFinite(startAt) && startAt>=0 &&
        Number.isFinite(stopAt) && stopAt>startAt, 'Check the original recording and its listening range.');
      // A reference can share a recording with a demonstrably lead-free passage,
      // but never put the original phrase under a different written answer.
      const band=slide.practiceAudio ?? lesson.spineBands?.[slide.practiceRoom ?? slide.chapter ?? slide.id];
      if (band?.file===file) {
        const {start,end}=slide.audioCue ?? band;
        requireValue(Number.isFinite(start) && Number.isFinite(end) && end>start &&
          slide.loopRange && (end<=startAt || start>=stopAt),
          'Use a separate backing or loop a lead-free passage outside the original excerpt.');
      }
    }
    slideIds.add(slide.id);
    requireValue(Array.isArray(slide.blocks), 'Each slide needs a list of blocks.');
    walkBlocks(slide.blocks, block => {
      requireValue(validId(block.id) && !blockIds.has(block.id) && BLOCK_TYPES.includes(block.type),
        'Block IDs must be unique and use a supported block type.');
      blockIds.add(block.id);
      if (block.type === 'study') {
        const study = lesson.studies?.[block.props.piece];
        requireValue(study && Object.hasOwn(study.parts,block.props.part), 'Choose a study and phrase from this lesson.');
      }
      if (block.type === 'idea') {
        const {harmony, pattern, bpm, cue} = block.props;
        requireValue(Object.hasOwn(harmonyNames,harmony) && Object.hasOwn(patterns,pattern) &&
          Number.isFinite(bpm) && bpm >= 40 && bpm <= 240 && typeof cue === 'string',
          'Choose a supported harmony, pattern and practice tempo.');
      }
      if (block.type === 'practice' || block.type === 'score') rangeFor(lesson, block.props);
      if (block.type === 'practice') {
        requireValue([0, 2, 4, 8].includes(block.props.countIn) && typeof block.props.cue === 'string',
          'A practice block needs a cue and a supported count-in.');
      }
      if (['track', 'engravedExcerpt', 'scoreViewer'].includes(block.type)) {
        requireValue(localMedia(block.props.file) && typeof block.props.label === 'string', 'Choose a local file and add its label.');
      }
      if (block.type === 'engravedExcerpt') {
        requireValue(Number.isInteger(block.props.from) && Number.isInteger(block.props.to) &&
          block.props.from >= 1 && block.props.to >= block.props.from, 'Choose a valid MusicXML measure range.');
      }
      if (block.type === 'video' && block.props.url) {
        requireValue(embedLink(block.props.url, 'youtube'), 'Use the privacy-enhanced YouTube embed address for this video.');
      }
      if (block.type === 'listening' && block.props.url) {
        requireValue(externalLink(block.props.url), 'A listening link must use HTTPS.');
      }
    });
  }
  requireValue(Array.isArray(comments), 'Comments need a list.');
  const commentIds = new Set();
  for (const comment of comments) {
    requireValue(validId(comment.id) && !commentIds.has(comment.id) &&
      validId(comment.slideId) && validId(comment.blockId) &&
      typeof comment.text === 'string' && comment.text.trim() && comment.text.length <= 2000 &&
      ['open','resolved'].includes(comment.status), 'A comment needs a unique ID, target, and message.');
    commentIds.add(comment.id);
  }
  return project;
}

export function pinComment(project, { slideId, blockId, bar, text, author = 'Local reviewer' }, { id, createdAt }) {
  const { block } = reviewTarget(project.lesson, {slideId, blockId});
  requireValue(block, 'This block is no longer on the slide.');
  const message = text.trim();
  requireValue(message.length > 0 && message.length <= 2000, 'Enter a comment of up to 2,000 characters.');
  if (bar !== null && bar !== undefined) {
    requireValue(['practice','score'].includes(block.type) &&
      rangeFor(project.lesson, block.props).some(measure => measure.number === bar),
    'Choose a call shown in this block.');
  }
  return {
    ...project,
    comments:[...project.comments, {id, slideId, blockId, bar:bar ?? null, text:message, author, createdAt, status:'open'}],
  };
}

export function resolveComment(project, commentId, resolution) {
  const comment = project.comments.find(item => item.id === commentId);
  requireValue(comment?.status === 'open', 'That comment is missing or already resolved.');
  requireValue(typeof resolution === 'string' && resolution.trim(), 'Describe how the review was addressed.');
  return {
    ...project,
    comments:project.comments.map(item => item.id === commentId
      ? {...item, status:'resolved', resolution:resolution.trim(), resolvedAt:new Date().toISOString()}
      : item),
  };
}

export function applyReview(project, commentId, patch, resolution) {
  const comment = project.comments.find(item => item.id === commentId);
  requireValue(comment?.status === 'open', 'That comment is missing or already resolved.');
  const next = structuredClone(project);
  const { block } = reviewTarget(next.lesson, comment);
  const fields = {practice:['from','to','countIn','cue'],idea:['harmony','pattern','bpm','cue'],chorusChart:['cue'],study:['cue']};
  const allowed = fields[block?.type];
  requireValue(allowed, 'Choose a pinned play-along, pattern or chorus chart.');
  requireValue(Object.keys(patch).length > 0 && Object.keys(patch).every(key => allowed.includes(key)),
    'Supply a change supported by the pinned block.');
  block.props = {...block.props, ...patch};
  return {project:validateProject(resolveComment(next, commentId, resolution)), block};
}
