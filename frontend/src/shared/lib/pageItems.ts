export type PageItem = number | 'gap';

// One page on each side of the current one, plus the first and the last, so a long list
// still fits on a phone
const NEIGHBOURS = 1;

export function pageItems(page: number, pageCount: number): PageItem[] {
  const shown = new Set([1, pageCount]);
  for (let near = page - NEIGHBOURS; near <= page + NEIGHBOURS; near += 1) {
    if (near >= 1 && near <= pageCount) shown.add(near);
  }
  const pages = [...shown].sort((a, b) => a - b);
  return pages.flatMap((shownPage, index): PageItem[] => {
    const previous = pages[index - 1];
    return previous !== undefined && shownPage - previous > 1 ? ['gap', shownPage] : [shownPage];
  });
}
