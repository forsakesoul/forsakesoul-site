import { robots, sitemap } from "./discovery.mjs";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Supply a fresh output directory");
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
  for (const asset of new Set(html.match(/\/_astro\/[\w.-]+/g)))
    copyFileSync("dist" + asset, join(dest, asset));
  for (const [,asset] of html.matchAll(/(?:src|poster)="(\/films\/[a-zA-Z0-9-]+\.(?:mp4|jpg|png))"/g)) {
    mkdirSync(join(dest,"films"),{recursive:true});
    copyFileSync("dist"+asset, join(dest,asset));
  }
  copyFileSync("dist/mark.svg", join(dest, "mark.svg"));
  writeFileSync(join(dest, "index.html"), html);
  const origin = "https://" + domain + "/";
  writeFileSync(join(dest, "robots.txt"), robots(origin));
  writeFileSync(join(dest, "sitemap.xml"), sitemap(origin, ["/"]));
  writeFileSync(
    join(dest, "404.html"),
    readFileSync("dist/404.html", "utf8").replace(
      /href="\/(?!_astro\/|mark\.svg)/g,
      'href="https://forsakesoul.cc/',
    ),
  );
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
