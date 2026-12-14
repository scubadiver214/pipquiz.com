/** Old mail used the apex host. That host 404s every path except `/`. */
export function wwwRedirect(hostname: string, href: string): string | null {
  if (hostname !== "pipquiz.com") return null;
  const dest = new URL(href);
  dest.protocol = "https:";
  dest.hostname = "www.pipquiz.com";
  dest.port = "";
  return dest.toString();
}
