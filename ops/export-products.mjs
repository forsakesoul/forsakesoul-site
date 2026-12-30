import { robots, sitemap } from "./discovery.mjs";
import { existsSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Supply a fresh output directory");
const { routes } = JSON.parse(readFileSync("ops/wrangler.json", "utf8"));
mkdirSync(root);
for (const slug of ["palmhelm", "nakama", "routecheck", "probelet", "skills"]) {
  const domain = slug + ".forsakesoul.cc";
  const dest = join(root, slug);
  mkdirSync(dest);
  mkdirSync(join(dest, "_astro"));
  const html = readFileSync("dist/projects/" + slug + "/index.html", "utf8")
    .replaceAll('href="/rss.xml"', 'href="https://forsakesoul.cc/rss.xml"')
    .replace(
      /href="\/(?!_astro\/|mark\.svg)/g,
      'href="https://forsakesoul.cc/',
    );
  if (!html.includes('rel="canonical" href="https://' + domain + '/"'))
    throw Error(domain);
  writeFileSync(join(dest, "index.html"), html);
  const origin = "https://" + domain + "/";
  writeFileSync(join(dest, "robots.txt"), robots(origin));
  writeFileSync(join(dest, "sitemap.xml"), sitemap(origin, ["/"]));
  const missing = readFileSync("dist/404.html", "utf8").replace(
    /href="\/(?!_astro\/|mark\.svg)/g,
    'href="https://forsakesoul.cc/',
  );
  writeFileSync(join(dest, "404.html"), missing);
  const assets = (html + missing).match(/\/(?:(?:_astro|films)\/[\w.-]+|mark\.svg)/g);
  for (const asset of new Set(assets)) {
    if (asset.endsWith(".css")) {
      copyFileSync("dist" + asset, join(dest, asset));
      continue;
    }
    const routed = routes.some(({ pattern }) => pattern.endsWith("*")
      ? (domain + asset).startsWith(pattern.slice(0, -1))
      : domain + asset === pattern);
    if (!routed || !existsSync("dist" + asset) || !/\.(webp|png|jpg|mp4|svg)$/.test(asset))
      throw Error("Missing R2 asset or route: " + domain + asset);
  }
  writeFileSync(join(dest, ".nojekyll"), "");
  writeFileSync(join(dest, "CNAME"), domain + "\n");
  writeFileSync(
    join(dest, "README.md"),
    "# " +
      domain +
      "\n\nhttps://" +
      domain +
      "/\n\n静态发布产物。内容和构建脚本由 [forsakesoul-site](https://github.com/forsakesoul/forsakesoul-site) 统一维护。\n",
  );
}
