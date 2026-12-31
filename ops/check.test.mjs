import { installers, verify } from './downloads.mjs';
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
  for (const dir of ["", "downloads/", "projects/", "docs/", "blog/", "about/"])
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
    if(product){
      const slug=product[1];
      assert.equal(data['@type'],slug==='skills'?'CollectionPage':'SoftwareApplication');
      if(slug!=='skills')assert.equal(data.downloadUrl,site+'/downloads/#'+slug);
      assert(read('docs/index.html').includes('id="'+slug+'"'));
    }
    assert.equal(data["@context"], "https://schema.org");
    assert(html.includes('property="og:url" content="' + canonical + '"'));
    assert(html.includes('property="og:image" content="' + data.image + '"'));
    assert(existsSync(join("dist", new URL(data.image).pathname)), file);
    assert(html.includes('rel="canonical" href="' + canonical + '"'), file);
    for (const [, url] of html.matchAll(/(?:href|src|poster)="(\/[^"]*)"/g)) {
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

test("Product sites package only referenced CSS and send navigation to the main site", async (t) => {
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
    assert(!page.includes("原站"));
    if(slug==="skills")assert.equal((page.match(/data-skill=/g)||[]).length,JSON.parse(read("product-data.json")).skills.skills.length);
    if(["nakama","palmhelm","routecheck"].includes(slug))assert(page.includes('<video controls'));
    assert.equal(readFileSync(join(path, "CNAME"), "utf8").trim(), domain);
    assert(home.includes('href="https://' + domain + '/"'));
    if (slug !== "skills") {
      assert(page.includes('href="' + site + '/downloads/#' + slug + '"'), slug);
      for (const file of ['projects/index.html','index.html','docs/index.html'])
        assert(read(file).includes('href="/downloads/#' + slug + '"'), file);
    }
    if (slug === "probelet") {
      assert(!page.includes('leek-desktop/releases/'));
      assert(read("index.html").includes('href="https://' + domain + '/"'));
      assert(read("docs/index.html").includes('/docs/probelet/#第一次使用'));
      assert(!read("docs/index.html").includes('/blog/undefined/'));
    } else {
      assert(page.includes('href="' + site + "/blog/" + slug + '/"'));
    }
    assert(page.includes('href="' + site + '/projects/"'));
    assert(page.includes('href="' + site + '/rss.xml"'));
    const both = page + readFileSync(join(path, "404.html"), "utf8");
    for (const asset of both.match(/\/_astro\/[\w.-]+/g)) {
      assert(existsSync(join("dist", asset)), asset);
      assert.equal(existsSync(join(path, asset)), asset.endsWith(".css"), asset);
    }
    for (const [, url] of page.matchAll(/(?:href|src|poster)="(\/[^"]*)"/g)) {
      assert(url.startsWith("/films/") || url === "/mark.svg" || url.startsWith("/_astro/"), url);
      assert(existsSync(join("dist", url)), url);
      assert.equal(existsSync(join(path, url)), url.endsWith(".css"), url);
    }
  }
});

test("Published HTML uses the static resource policy before loading assets", () => {
  const common=readFileSync('src/preferences.js','utf8');
  const explore=readFileSync('src/explore.js','utf8');
  const extra=createHash('sha256').update(explore).digest('base64');
  const hash=createHash('sha256').update(common).digest('base64');
  const policy =
    "default-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self'; style-src 'self'; script-src https://static.cloudflareinsights.com/beacon.min.js https://static.cloudflareinsights.com/beacon.min.js/; connect-src 'self'";
  for (const file of pages) {
    let html = read(file);
    const article=file.match(/^blog\/([a-z0-9-]+)\/index\.html$/);
    if(article){
      const frame='<iframe src="https://comments.forsakesoul.cc/thread/'+article[1]+'" title="阅读和发表评论" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-forms allow-same-origin allow-top-navigation-by-user-activation"';
      assert(html.includes(frame),file);
      html=html.replace(frame,'');
    }
    const downloads=file==='downloads/index.html';
    const cards=file==='index.html'||file==='projects/index.html';
    const product=/^projects\/[a-z]+\/index.html$/.test(file);
    const js=readFileSync(product?'src/showcase.js':cards?'src/cards.js':downloads?'src/downloads.js':'src/reader.js','utf8');
    const digest=createHash('sha256').update(js).digest('base64');
    const scripted=product||cards||downloads||file.startsWith('blog/')||file==='docs/index.html';
    if(article||file==='docs/index.html'){
      assert.equal((html.match(/<input type="radio" name="reading-size"/g)||[]).length,3,file);
      assert.match(html,/value="medium" checked/);
    }
    assert(html.includes('<script>'+common+'</script>'));
    assert(html.includes('<script>'+explore+'</script>'));
    html=html.replace('<script>'+explore+'</script>','');
    let expected=(scripted?policy.replace('script-src ',"script-src 'sha256-"+digest+"' "):policy).replace("script-src ","script-src 'sha256-"+hash+"' 'sha256-"+extra+"' ");
    if(product)expected+=" https://forsakesoul.cc/product-data.json; media-src 'self'";
    if(article)expected+='; frame-src https://comments.forsakesoul.cc';
    const reader='<script>'+js+'</script>';
    if(scripted)assert(html.includes(reader),file);
    const meta =
      '<meta http-equiv="Content-Security-Policy" content="' + expected + '">';
    assert(html.includes(meta), file);
    assert(html.includes('<meta name="referrer" content="no-referrer">'), file);
    assert(html.indexOf(meta) < html.indexOf("<link "), file);
    assert.doesNotMatch(
      (scripted?html.replace(reader,""):html).replace('<script>'+common+'</script>', '').replace(/<script type="application\/ld\+json">[^<]+<\/script>/g, ""),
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
    if(item.version)assert(read('docs/index.html').includes(item.version));
  }
});

test('Only the current verified installers are published on the main site', () => {
  const catalog = JSON.parse(readFileSync('src/catalog.json'));
  const html = read('downloads/index.html');
  const paths = [];
  for (const [repo, count] of Object.entries({palmhelm:1, RouteCheck:2, nakama:2, 'leek-desktop':3})) {
    const {version, files} = catalog[repo];
    assert.equal(files.length, count);
    assert(html.includes(version));
    for (const file of files) {
      assert(file.path.startsWith('/downloads/files/'));
      assert(!file.path.includes(version.slice(1)));
      assert(html.includes('download="' + file.name + '"'));
      assert(html.includes('href="' + file.path + '"'));
      assert(html.includes(file.sha256));
      assert(html.includes('href="https://github.com/forsakesoul/'+repo+'/releases/download/'+version+'/'+file.name+'"'));
      verify(file, readFileSync(join('dist', file.path)));
      paths.push(file.path);
    }
  }
  const served = readdirSync('dist/downloads/files', {recursive:true, withFileTypes:true})
    .filter(d=>d.isFile()).map(d=>join(d.parentPath,d.name).slice(4));
  assert.deepEqual(served.sort(),paths.sort());
  assert.equal((html.match(/ download="/g)||[]).length,8);
  assert.equal((html.match(/class="copy-hash"/g)||[]).length,8);
});

test('Reject missing, prerelease or corrupted installers', () => {
  const release = {tag_name:'v1.0',assets:[]};
  assert.throws(()=>installers('palmhelm',release),/missing installer/);
  assert.throws(()=>installers('palmhelm',{...release,prerelease:true}),/stable version/);
  assert.throws(()=>verify({size:1,sha256:'0'.repeat(64)},Buffer.from('a')),/verification failed/);
});

test('Installer bookmarks survive a new stable release', () => {
  const catalog = JSON.parse(readFileSync('src/catalog.json'));
  for (const [repo, {version, files}] of Object.entries(catalog)) {
    if (!files) continue;
    const assets = files.map(f => ({
      name:f.name.replace(version.slice(1),'99.0.1'), id:f.id+1, size:f.size,
      state:'uploaded', digest:'sha256:' + f.sha256,
    }));
    const next = installers(repo, {tag_name:'v99.0.1',assets});
    assert.deepEqual(next.map(f=>f.path),files.map(f=>f.path));
    assert.deepEqual(next.map(f=>f.id),assets.map(a=>a.id));
  }
});

test("Published articles link to their own comment section before related posts", () => {
  const articles=pages.filter(file=>/^blog\/[^/]+\/index\.html$/.test(file));
  assert(articles.length>0);
  for(const file of articles){
    const html=read(file);
    const slug=file.split('/')[1];
    const link=html.indexOf('href="#discussion"');
    const section=html.indexOf('id="discussion"');
    assert(link>0 && link<section && section<html.indexOf('继续阅读'),file);
    assert.equal(html.split('id="discussion"').length,2,file);
    assert(html.includes('data-article="'+slug+'"'),file);
    assert.doesNotMatch(html,/交互预览 · 示例数据|退出体验|这里只模拟登录/);
  }
});

test('Theme migrates between domains and restores after history navigation', async () => {
  const {runInNewContext} = await import('node:vm');
  const source = readFileSync('src/preferences.js', 'utf8');
  let cookie = '';
  function page(hostname, saved, blocked = false) {
    const events = {}, select = {parentElement:{}};
    const document = {
      get cookie(){return cookie}, set cookie(value){cookie=value.split(';')[0]},
      documentElement:{dataset:{}}, querySelector:q=>q==='#theme'?select:null,
      querySelectorAll:()=>[], addEventListener:(key,fn)=>events[key]=fn
    };
    const localStorage = {
      getItem(){if(blocked)throw Error();return saved},
      setItem(key,value){if(blocked)throw Error(); saved=value}
    };
    runInNewContext(source,{document,localStorage,location:{hostname},
      matchMedia:()=>({matches:true,addEventListener(){}}),addEventListener:document.addEventListener});
    events.DOMContentLoaded();
    return {events, select, saved:()=>saved, theme:()=>document.documentElement.dataset.theme};
  }
  const main=page('forsakesoul.cc','light');
  const product=page('probelet.forsakesoul.cc','dark');
  assert.equal(product.saved(),'light');
  product.select.value='auto';
  product.select.onchange();
  main.events.pageshow();
  assert.equal(main.select.value,'auto');
  assert.equal(main.theme(),'dark');
  assert.equal(main.saved(),'auto');
  const blocked=page('skills.forsakesoul.cc',null,true);
  assert.equal(blocked.theme(),'dark');
  cookie='forsakesoul-theme=invalid';
  assert.equal(page('nakama.forsakesoul.cc','light').theme(),'light');
});

test('Pages retains the direct-origin dependencies of regional mirrors', () => {
  const required = new Set(JSON.parse(execFileSync('python3', ['-c',
    'import json, ops.media as m; print(json.dumps(sorted(m.mirror_assets())))'
  ], {encoding:'utf8'})));
  for(const name of ['mark.svg','stack.svg','share.png']) assert(required.has(name));
  for(const [,route] of read('sitemap.xml').matchAll(/<loc>https:\/\/forsakesoul\.cc(\/[^<]*)<\/loc>/g)){
    for(const asset of read(route+'index.html').match(/\/_astro\/[\w.-]+/g)||[])
      assert(required.has(asset.slice(1)),asset);
  }
  for(const name of required)assert(existsSync(join('dist',name)),name);
});

test('Guides, search, English downloads and release links resolve locally',()=>{
 const rows=JSON.parse(read('search.json'));
 for(const slug of ['palmhelm','nakama','routecheck','probelet','skills']){
   const doc=read('docs/'+slug+'/index.html');
   assert(doc.includes('本页目录'));
   assert(rows.some(([,path])=>path==='/docs/'+slug+'/'));
   const en=read('en/'+slug+'/index.html');
   assert(en.includes('<html lang="en"'));
   assert(en.includes('hreflang="zh-CN"'));
   assert(read('projects/'+slug+'/index.html').includes('id="try"'));
   if(slug==='skills')continue;
   assert(en.includes('href="/downloads/files/'));
   const feed=read('changelog/'+slug+'.xml');
   assert(feed.includes('<item>'));
   for(const [,id] of feed.matchAll(/<guid>[^#]+#([^<]+)<\/guid>/g))
     assert(read('changelog/index.html').includes('id="'+id+'"'));
 }
 for(const file of pages)for(const [,url,id] of read(file).matchAll(/href="(\/docs\/[^"#]*)#([^"]+)"/g)){
   assert(read(url+'index.html').includes('id="'+decodeURIComponent(id)+'"'),file+' '+url+'#'+id);
 }
});
