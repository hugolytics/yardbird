// A saved edit can predate the switch to local recordings. Resolve legacy
// media against the deployed lesson, preserving the owner's text and revision.
// Do not persist the upgrade until the owner next saves the lesson.
export function localAudioSnapshot(snapshot, seed) {
  const {lesson} = snapshot;
  const source = seed.lesson;
  if (lesson.id !== source.id) return snapshot;
  function replace(takes, published) {
    return takes?.map(take => {
      if (take.file) return take;
      const match = published?.find(t => t.id === take.id || t.replaces === take.id);
      return match?.file ? match : take;
    });
  }
  for (const [room, takes] of Object.entries(lesson.chapterTakes ?? {})) {
    lesson.chapterTakes[room] = replace(takes, source.chapterTakes?.[room]);
  }
  const slides = new Map(source.slides.map(s => [s.id, s]));
  for (const slide of lesson.slides) {
    const published = slides.get(slide.id);
    if (!published) continue;
    if (slide.extraTakes) slide.extraTakes = replace(slide.extraTakes, published.extraTakes);
    for (const block of slide.blocks) {
      if (block.type !== 'track' || !block.props.embed) continue;
      const original = published.blocks.find(b => b.id === block.id && b.type === 'track');
      if (!block.props.file && original?.props.file) block.props.file = original.props.file;
      if (block.props.file) delete block.props.embed;
    }
  }
  return snapshot;
}
