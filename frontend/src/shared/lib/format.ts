const SHORT_DATE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function shortDate(timestamp: string): string {
  return SHORT_DATE.format(new Date(timestamp));
}

export function counted(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

// After the count of a list that has more than one page, such as "18 channels · page 1 of 3".
// None for a page past the last one, which has its own message.
export function pageSuffix(page: number, pageCount: number): string {
  return pageCount > 1 && page <= pageCount ? ` · page ${page} of ${pageCount}` : '';
}
