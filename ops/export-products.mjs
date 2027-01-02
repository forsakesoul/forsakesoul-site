import { robots, sitemap } from "./discovery.mjs";
import { existsSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Supply a fresh output directory");
const { routes } = JSON.parse(readFileSync("ops/wrangler.json", "utf8"));
// Search runs on the product site; its results lead back to the main site.
function standalone(file) {
  const html = readFileSync(file, "utf8").replace(
    /href="\/(?!_astro\/|fonts\/|mark\.svg)/g,
    'href="https://forsakesoul.cc/',
  );
  const finder = '<dialog id="finder"';
  if (html.split(finder).length !== 2) throw Error("Missing search: " + file);
  return html.replace(finder, finder + ' data-origin="https://forsakesoul.cc"');
}
mkdirSync(root);
for (const slug of ["palmhelm", "nakama", "routecheck", "probelet", "skills"]) {
  const domain = slug + ".forsakesoul.cc";
  const dest = join(root, slug);
  mkdirSync(dest);
  mkdirSync(join(dest, "_astro"));
  const html = standalone("dist/projects/" + slug + "/index.html");
  if (!html.includes('rel="canonical" href="https://' + domain + '/"'))
    throw Error(domain);
  writeFileSync(join(dest, "index.html"), html);
  const origin = "https://" + domain + "/";
  writeFileSync(join(dest, "robots.txt"), robots(origin));
  writeFileSync(join(dest, "sitemap.xml"), sitemap(origin, ["/"]));
  const missing = standalone("dist/404.html");
  writeFileSync(join(dest, "404.html"), missing);
  for (const name of ["search.json", "search.en.json"])
    copyFileSync("dist/" + name, join(dest, name));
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
  // The style sheet names the hand-drawn face by path, so every site carries its own copy and licence.
  mkdirSync(join(dest, "fonts"));
  for (const name of ["site-hand.woff2", "Yozai-OFL.txt"])
    copyFileSync("dist/fonts/" + name, join(dest, "fonts", name));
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
