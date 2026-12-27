/** Where to go after login. Only our own admin pages: a link must not send people to another site. */
export function returnPath(returnTo: string | undefined) {
  if (!returnTo) return "/admin";
  const url = URL.parse(returnTo, window.location.origin);
  const ours =
    url?.origin === window.location.origin &&
    (url.pathname === "/admin" || url.pathname.startsWith("/admin/"));
  return url && ours ? url.pathname + url.search + url.hash : "/admin";
}
