export function scorePages(total, from, to, barsPerLine, rowsPerPage) {
  if (from < 1 || from > to || to > total) throw new Error('This range is outside the score.');
  const capacity = barsPerLine * rowsPerPage;
  const pages = [];
  // Give the requested passage its own page boundaries while keeping the original score and its ties intact.
  for (const [first, last] of [[1, from - 1], [from, to], [to + 1, total]]) {
    for (let start = first; start <= last; start += capacity) {
      const end = Math.min(start + capacity - 1, last);
      const lineStarts = [];
      for (let bar = start + barsPerLine; bar <= end; bar += barsPerLine) lineStarts.push(bar);
      pages.push({number:pages.length + 1, first:start, last:end, lineStarts});
    }
  }
  return pages;
}
