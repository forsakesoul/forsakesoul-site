import {createHash} from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const pages = readdirSync("dist", { recursive: true }).filter((f) =>
  f.endsWith(".html"),
);
const read = (name) => readFileSync(join("dist", name), "utf8");
const site = "https://forsakesoul.cc";
test("Public pages and local references", () => {
  for (const dir of ["", "projects/", "docs/", "blog/", "about/"])
    assert(pages.includes(dir + "index.html"));
  for (const file of pages) {
    const html = read(file);
    const product = file.match(/^projects\/([a-z]+)\/index.html$/);
    const canonical = product
      ? "https://" + product[1] + ".forsakesoul.cc/"
      : site + "/" + file.replace(/index.html$/, "");
    if (file === "404.html") {
      assert(html.includes('name="robots" content="noindex"'));
      continue;
    }
    const data = JSON.parse(
      html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1],
    );
    assert.equal(data.url, canonical);
    assert.equal(data["@context"], "https://schema.org");
    assert(html.includes('property="og:url" content="' + canonical + '"'));
    assert(html.includes('property="og:image" content="' + data.image + '"'));
    assert(existsSync(join("dist", new URL(data.image).pathname)), file);
    assert(html.includes('rel="canonical" href="' + canonical + '"'), file);
    for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      assert(
        existsSync(join("dist", url.split("#")[0], url.split("#")[0].endsWith("/") ? "index.html" : "")),
        file + " " + url,
      );
    }
  }
});
test("RSS is well formed and agrees with public articles", () => {
  const links = JSON.parse(
    execFileSync(
      "python3",
      [
        "-c",
        `import xml.etree.ElementTree as ET,json
print(json.dumps([item.findtext("link") for item in ET.parse("dist/rss.xml").findall("./channel/item")]))`,
      ],
      { encoding: "utf8" },
    ),
  );
  const published = readdirSync("src/posts")
    .filter((f) => f.endsWith(".md"))
    .map((f) => readFileSync("src/posts/" + f, "utf8").split("---")[1])
    .filter((meta) => /^published: true$/m.test(meta))
    .map((meta) => site + "/blog/" + meta.match(/^slug: (.+)$/m)[1] + "/");
  assert.deepEqual(links.sort(), published.sort());
  assert.deepEqual(
    pages
      .filter((f) => f.startsWith("blog/") && f !== "blog/index.html")
      .map((f) => site + "/" + f.replace(/index.html$/, ""))
      .sort(),
    published,
  );
});

test("Product sites keep assets local and send navigation to the main site", async (t) => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "product-check-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, "sites");
  execFileSync(process.execPath, ["ops/export-products.mjs", output]);
  const home = read("projects/index.html");
  for (const slug of ["palmhelm", "nakama", "routecheck", "probelet", "skills"]) {
    const path = join(output, slug);
    const domain = slug + ".forsakesoul.cc";
    assert(readFileSync(join(path, "404.html"), "utf8").includes("noindex"));
    assert(
      readFileSync(join(path, "robots.txt"), "utf8").includes(
        "https://" + domain + "/sitemap.xml",
      ),
    );
    assert(
      readFileSync(join(path, "sitemap.xml"), "utf8").includes(
        "<loc>https://" + domain + "/</loc>",
      ),
    );
    const page = readFileSync(join(path, "index.html"), "utf8");
    assert.equal(
      page.split("</head>")[0],
      read("projects/" + slug + "/index.html")
        .split("</head>")[0]
        .replace('href="/rss.xml"', 'href="https://forsakesoul.cc/rss.xml"'),
    );
    assert.equal(readFileSync(join(path, "CNAME"), "utf8").trim(), domain);
    assert(home.includes('href="https://' + domain + '/"'));
    if (slug === "probelet") {
      assert(page.includes('href="https://github.com/forsakesoul/leek-desktop/releases/latest"'));
      assert(read("index.html").includes('href="https://' + domain + '/"'));
      assert(read("docs/index.html").includes('leek-desktop/blob/main/README.md#第一次使用'));
      assert(!read("docs/index.html").includes('/blog/undefined/'));
    } else {
      assert(page.includes('href="' + site + "/blog/" + slug + '/"'));
    }
    assert(page.includes('href="' + site + '/projects/"'));
    assert(page.includes('href="' + site + '/rss.xml"'));
    for (const asset of page.match(/\/_astro\/[\w.-]+/g))
      assert(existsSync(join(path, asset)), asset);
    for (const [, url] of page.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      assert(url === "/mark.svg" || url.startsWith("/_astro/"), url);
      assert(existsSync(join(path, url)), url);
    }
  }
});

test("Published HTML uses the static resource policy before loading assets", () => {
  const policy =
    "default-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self'; style-src 'self'; script-src https://static.cloudflareinsights.com/beacon.min.js https://static.cloudflareinsights.com/beacon.min.js/; connect-src 'self'";
  for (const file of pages) {
    const html = read(file);
    const js=readFileSync('src/reader.js','utf8');
    const digest=createHash('sha256').update(js).digest('base64');
    const blog=file.startsWith('blog/');
    const expected=blog?policy.replace('script-src ',"script-src 'sha256-"+digest+"' "):policy;
    const reader='<script>'+js+'</script>';
    if(blog)assert(html.includes(reader),file);
    const meta =
      '<meta http-equiv="Content-Security-Policy" content="' + expected + '">';
    assert(html.includes(meta), file);
    assert(html.includes('<meta name="referrer" content="no-referrer">'), file);
    assert(html.indexOf(meta) < html.indexOf("<link "), file);
    assert.doesNotMatch(
      (blog?html.replace(reader,""):html).replace(/<script type="application\/ld\+json">[^<]+<\/script>/g, ""),
      /<(?:script|style|iframe|form|base|object|embed)\b|\s(?:style|on\w+)\s*=/i,
      file,
    );
    assert.doesNotMatch(html, /(?:\bsrc|\bsrcset)="(?!\/(?!\/))/i, file);
  }
});

test("Sitemap matches the canonical main-site pages", () => {
  assert(read("robots.txt").includes("Sitemap: " + site + "/sitemap.xml"));
  const urls = JSON.parse(
    execFileSync(
      "python3",
      [
        "-c",
        `import json,xml.etree.ElementTree as ET
print(json.dumps([x.text for x in ET.parse('dist/sitemap.xml').findall('.//{*}loc')]))`,
      ],
      { encoding: "utf8" },
    ),
  );
  const expected = pages
    .filter(
      (f) =>
        (f !== "404.html" && !f.startsWith("projects/")) ||
        f === "projects/index.html",
    )
    .map((f) => site + "/" + f.replace(/index.html$/, ""));
  assert.deepEqual(urls.sort(), expected.sort());
});
test('Search, heading links, reading progress, release metadata and sharing',()=>{
  const list=read('blog/index.html');
  const articles=pages.filter(f=>f.startsWith('blog/')&&f!=='blog/index.html');
  assert.equal((list.match(/data-search=/g)||[]).length,articles.length);
  assert(list.includes('封装和编码波动'));
  for(const file of articles){
    const page=read(file);
    assert(page.includes('id="reading"')&&page.includes('name="twitter:image"'));
    for(const [,id] of page.matchAll(/<h2 id="([^"]+)"/g))assert(page.includes('href="#'+id+'"'));
  }
  for(const item of Object.values(JSON.parse(readFileSync('src/catalog.json')))){
    assert(item.topics.length>0 && item.stepsFromReadme.length>0);
    assert(read("docs/index.html").includes(item.stepsFromReadme[0].slice(0,8)));
    if(item.version)assert(read('docs/index.html').includes('/releases/tag/'+item.version));
  }
});
