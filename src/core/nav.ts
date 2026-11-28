// Which menu item matches the page being viewed, so the menu can highlight it.

/** True when `path` is the page at `href` or a page under it (e.g. /stories/x under /stories). */
export function isCurrentPath(path: string, href: string): boolean {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return clean === href || clean.startsWith(href + '/');
}

/** True when `path` is one of the topic pages, so the "Topics" menu button can be highlighted. */
export function isTopicPath(path: string): boolean {
  return isCurrentPath(path, '/topics');
}
