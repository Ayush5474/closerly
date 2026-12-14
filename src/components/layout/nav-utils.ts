/** Compare paths ignoring the trailing slash added by `trailingSlash: true`. */
export function isActivePath(pathname: string | null, href: string) {
  const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
  return clean(pathname ?? "") === clean(href);
}
