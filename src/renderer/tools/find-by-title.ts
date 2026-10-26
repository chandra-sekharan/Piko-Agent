// Tools find things by title, not id: small models can't reliably look an id up first,
// and ids should never end up in Piko's replies.

const FILLER_WORDS = new Set(['the', 'my', 'a', 'an', 'note', 'reminder']);

/** Finds what the user means: an exact title match first, then a title that contains all their words. */
export function findByTitle<T extends { title: string }>(
  items: T[],
  title: string,
  kind: string
): { item: T } | { problem: string } {
  const wanted = title.trim().toLowerCase();

  const exact = items.find((item) => item.title.toLowerCase() === wanted);
  if (exact) return { item: exact };

  // Every word the user said must be in the title, ignoring filler like "my" or "reminder".
  const words = wanted.split(/\s+/).filter((word) => !FILLER_WORDS.has(word));
  const matches = items.filter((item) => {
    const itemTitle = item.title.toLowerCase();
    return itemTitle.includes(wanted) || (words.length > 0 && words.every((word) => itemTitle.includes(word)));
  });
  if (matches.length === 1) return { item: matches[0] };
  if (matches.length > 1) {
    return { problem: `More than one ${kind} matches "${title}": ${matches.map((item) => item.title).join(', ')}. Ask which one.` };
  }
  return { problem: `There is no ${kind} called "${title}".` };
}
