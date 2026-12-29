export const robots = (site) => `User-agent: *
Allow: /
Sitemap: ${new URL("/sitemap.xml", site)}
`;
export function sitemap(site, paths) {
  const entries = paths.map((path) => {
    const url = new URL(path, site);
    if (url.origin !== new URL(site).origin || !/^\/[a-z0-9/-]*$/.test(path)) {
      throw Error("Unexpected sitemap path: " + path);
    }
    return "<url><loc>" + url.href + "</loc></url>";
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries.join("\n") +
    "\n</urlset>\n"
  );
}
