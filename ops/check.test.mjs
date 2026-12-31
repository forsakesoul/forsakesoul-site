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
    const missing = readFileSync(join(path, "404.html"), "utf8");
    for (const html of [page, missing]) {
      assert(html.includes('<dialog id="finder" data-origin="' + site + '"'), slug);
      assert(!html.includes('/#search"'), slug);
      // Rewriting links must leave the inline scripts, and so their hashes, alone.
      assert(html.includes("<script>" + readFileSync("src/explore.js", "utf8") + "</script>"), slug);
    }
    assert.equal(readFileSync(join(path, "search.json"), "utf8"), read("search.json"));
    const both = page + missing;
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
  const account=readFileSync('src/account.js','utf8');
  const status='https://comments.forsakesoul.cc/me/status';
  let checked=0;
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
    assert.equal(html.match(/<dialog id="finder"|<button class="find-link" id="search-open" hidden/g)?.length,2,file);
    assert(!html.includes('data-origin'),file);
    html=html.replace('<script>'+explore+'</script>','');
    let expected=(scripted?policy.replace('script-src ',"script-src 'sha256-"+digest+"' "):policy).replace("script-src ","script-src 'sha256-"+hash+"' 'sha256-"+extra+"' ");
    // Product sites are built from the product pages and 404.html, so those stay free of the login check.
    if(product||file.startsWith('en/')||file==='404.html'){
      assert(!html.includes(account)&&!html.includes(status)&&!html.includes('class="account"'),file);
    }else{
      checked++;
      assert(html.includes('<a class="account" href="https://comments.forsakesoul.cc/me" referrerpolicy="no-referrer">账号</a>'),file);
      assert.equal(html.split('<script>'+account+'</script>').length,2,file);
      html=html.replace('<script>'+account+'</script>','');
      expected=expected.replace(' https://static'," 'sha256-"+createHash('sha256').update(account).digest('base64')+"' https://static")+' '+status;
    }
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
  assert(checked>0);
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

test('Account link follows the login and stays neutral when the answer is missing or late',async()=>{
  const {runInNewContext}=await import('node:vm');
  const source=readFileSync('src/account.js','utf8');
  const settle=()=>new Promise(setImmediate);
  function page(origin='https://forsakesoul.cc',visibilityState='visible'){
    const events={},calls=[],timers=new Map(),label={},navigator={onLine:true};
    let ids=0;
    const link={textContent:'账号',setAttribute:(key,value)=>label[key]=value,removeAttribute:key=>delete label[key],
      toggleAttribute:(key,on)=>on?label[key]='':delete label[key]};
    const document={visibilityState,querySelector:()=>link,addEventListener:(key,fn)=>events[key]=fn};
    runInNewContext(source,{document,location:{origin},navigator,AbortController,addEventListener:document.addEventListener,
      setTimeout:(fn,ms)=>{timers.set(++ids,{fn,ms});return ids},clearTimeout:id=>timers.delete(id),
      fetch:(url,options)=>new Promise((resolve,reject)=>{
        calls.push({url,options,answer:(body,status=200)=>resolve({status,json:async()=>JSON.parse(body)}),fail:reject});
        options.signal.addEventListener('abort',()=>reject(Error('aborted')));
      })});
    const fire=(key,event={})=>events[key](event);
    return {calls,fire,label,link,navigator,
      view:state=>{document.visibilityState=state;fire('visibilitychange')},
      waits:()=>[...timers.values()].map(timer=>timer.ms),
      run:()=>{const [id,timer]=[...timers].at(-1);timers.delete(id);timer.fn()},
      reply:async(...args)=>{calls.at(-1).answer(...args);await settle()}};
  }
  for(const origin of ['http://127.0.0.1:4321','https://www.forsakesoul.cc','https://nakama.forsakesoul.cc'])assert.equal(page(origin).calls.length,0);
  const p=page(),yes='{"signedIn":true}',no='{"signedIn":false}';
  const {signal,...options}=p.calls[0].options;
  assert.equal(p.calls[0].url,'https://comments.forsakesoul.cc/me/status');
  assert.deepEqual({...options},{credentials:'include',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});
  assert.equal(p.link.textContent,'账号');
  await p.reply(yes);
  assert.equal(p.link.textContent,'我的');
  assert.deepEqual(p.label,{'data-signed-in':'','aria-label':'我的（已登录）'});
  assert.deepEqual(p.waits(),[600000]);
  p.run();assert.equal(p.calls.length,2);
  await p.reply(no);
  assert.equal(p.link.textContent,'登录');assert.deepEqual(p.label,{});assert.deepEqual(p.waits(),[]);
  // A quick round trip to another tab asks again; the events of one return share a request.
  p.view('hidden');p.view('visible');p.fire('focus');p.fire('pageshow',{persisted:true});p.fire('online');
  assert.equal(p.calls.length,2);assert.deepEqual(p.waits(),[100]);p.run();
  assert.equal(p.calls.length,3);
  const late=p.calls[2];
  p.view('hidden');assert(late.options.signal.aborted);p.view('visible');p.run();
  assert.equal(p.calls.length,4);
  await p.reply(yes);late.answer(no);await settle();
  assert.equal(p.link.textContent,'我的');
  p.view('hidden');assert.deepEqual(p.waits(),[]);
  p.fire('focus');p.run();assert.equal(p.calls.length,4);
  p.view('visible');p.run();
  p.navigator.onLine=false;p.fire('offline');
  assert.equal(p.link.textContent,'账号');assert(p.calls[4].options.signal.aborted);
  p.view('hidden');p.view('visible');p.run();assert.equal(p.calls.length,5);
  p.navigator.onLine=true;p.fire('online');p.run();assert.equal(p.calls.length,6);
  for(const [body,status] of [['{"signedIn":"true"}'],['null'],['<html>'],[yes,503]]){
    await p.reply(yes);assert.equal(p.link.textContent,'我的');
    p.run();await p.reply(body,status);
    assert.equal(p.link.textContent,'账号',body);assert.deepEqual(p.label,{});assert.deepEqual(p.waits(),[]);
    p.view('hidden');p.view('visible');p.run();
  }
  // Windows side by side stay visible, so only focus reveals a login or logout made in the other one.
  await p.reply(no);
  for(const [body,text] of [[yes,'我的'],[no,'登录'],[yes,'我的']]){
    p.fire('focus');p.run();
    const older=p.calls.at(-1);
    p.fire('focus');p.fire('focus');assert(older.options.signal.aborted);p.run();
    await p.reply(body);older.answer(body===yes?no:yes);await settle();
    assert.equal(p.link.textContent,text);assert.deepEqual(p.waits(),body===yes?[600000]:[]);
  }
  p.run();
  assert.deepEqual(p.waits(),[5000]);p.run();await settle();
  assert.equal(p.link.textContent,'账号');
  const hidden=page(undefined,'hidden');
  assert.equal(hidden.calls.length,0);hidden.view('visible');hidden.run();assert.equal(hidden.calls.length,1);
  hidden.fire('pageshow',{persisted:false});assert.deepEqual(hidden.waits(),[5000]);
  assert.doesNotMatch(source,/localStorage|sessionStorage|cookie|console/i);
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

const {runInNewContext} = await import('node:vm');
// Only the DOM surface explore.js touches.
class Node {
  constructor(tag='div'){Object.assign(this,{tag,children:[],own:'',value:'',events:{},dataset:{},hidden:false})}
  set textContent(text){this.own=text;this.children=[]}
  get textContent(){return this.own+this.children.map(x=>x.textContent).join(' ')}
  get childElementCount(){return this.children.length}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.own='';this.children=items}
  before(item){this.previous=item}
  setAttribute(){} removeAttribute(){} focus(){this.focused=true}
  closest(tag){return this.tag===tag?this:null}
  addEventListener(key,fn){this.events[key]=fn}
}
function run(document,extra){
  const events={};
  document.querySelectorAll??=()=>[];
  document.addEventListener=(key,fn)=>events[key]=fn;
  runInNewContext(readFileSync('src/explore.js','utf8'),{document,URL,AbortSignal,navigator:{userAgent:''},
    addEventListener:(key,fn)=>events[key]=fn,...extra});
  events.DOMContentLoaded();
  return events;
}

test('Search opens guide sections, loads once and recovers from failure',async()=>{
  const index=JSON.parse(read('search.json')).map(row=>row[1]);
  assert.equal(new Set(index).size,index.length);
  for(const path of index.filter(url=>/^\/docs\/[^#]+$/.test(url))){
    const ids=[...read(path+'index.html').matchAll(/<h[1-6] id="([^"]+)"/g)].map(x=>x[1]);
    assert.deepEqual(index.filter(url=>url.startsWith(path+'#')),ids.map(id=>path+'#'+id));
  }
  // Fixture text: the synced guides change without a code review.
  const guide=(title,text)=>['Palmhelm · 使用概览'+(title&&' · '+title),'/docs/palmhelm/'+(title&&'#'+title),text,'文档','Palmhelm',...(title?[title]:[])];
  const rows=[['旧索引条目','/lab/','只有三列'],['Palmhelm','https://palmhelm.forsakesoul.cc/','用 iPhone 处理审批','产品','Palmhelm'],
    guide('','前言'),guide('直连','经 Tailscale 直连 Mac'),guide('审批与提问','在手机上处理 agent 的审批与提问'),guide('<img src=x>','纯文本'),
    ['说明','/blog/palmhelm/','审批与提问的 Palmhelm 笔记','文章','Palmhelm'],
    ...Array.from({length:60},(_,i)=>['Nakama v'+i,'/changelog/#nakama-v'+i,'修复','更新','Nakama'])];
  const input=new Node('input'),results=new Node(),close=new Node('button'),opener=new Node('button');
  const dialog=Object.assign(new Node('dialog'),{open:false,showModal(){this.open=true},close(){this.open=false},
    querySelector:q=>({input,div:results,button:close})[q]});
  const document={createElement:tag=>new Node(tag),querySelector:q=>({'#finder':dialog,'#search-open':opener})[q]??null};
  let calls=0,reply=async()=>{throw Error('offline')};
  run(document,{location:{hash:''},fetch:(...args)=>{calls++;return reply(...args)}});
  const settle=()=>new Promise(setImmediate), status=()=>results.previous.textContent;
  const search=text=>{input.value=text;input.oninput({});return results.children};
  assert.equal(calls,0);
  opener.onclick();await settle();
  assert.match(status(),/重试/);
  let release;
  reply=()=>new Promise(done=>release=()=>done({ok:true,json:async()=>rows}));
  results.children[0].onclick();
  dialog.close();opener.onclick();
  assert.equal(calls,2);
  input.value='Palmhelm 审批与提问';
  release();await settle();
  const first=results.children[0];
  assert.equal(first.href,'/docs/palmhelm/#审批与提问');
  assert.deepEqual(first.children.map(x=>x.textContent),['审批与提问','文档 · Palmhelm · 使用概览','在手机上处理 agent 的审批与提问']);
  assert.deepEqual(search('PALMHELM tailscale').map(x=>x.href),['/docs/palmhelm/#直连']);
  assert.equal(search('Palmhelm')[0].href,'https://palmhelm.forsakesoul.cc/');
  // Terms from different sections fall back to the guide root.
  assert.deepEqual(search('tailscale 纯文本').map(x=>x.href),['/docs/palmhelm/']);
  assert.equal(search('<img')[0].children[0].textContent,'<img src=x>');
  assert.equal(search('三列')[0].href,'/lab/');
  assert.equal(search('  ').length,0);
  assert.equal(search('没有这个词xyz').length,0);
  assert.match(status(),/没有找到/);
  assert.equal(search('nakama').length,50);
  assert.match(status(),/60 条结果，显示前 50 条/);
  const before=status();
  input.value='zhong';input.oninput({isComposing:true});
  assert.equal(status(),before);
  assert.equal(calls,2);
});

test('Search opens in place and leaves the address and other shortcuts alone',async()=>{
  function visit(address,origin,navigator={platform:'MacIntel'}){
    const input=new Node('input'),results=new Node(),close=new Node('button'),opener=new Node('button');
    const dialog=Object.assign(new Node('dialog'),{open:false,showModal(){this.open=true},
      close(){if(this.open){this.open=false;this.onclose()}},
      getBoundingClientRect:()=>({left:100,right:500,top:100,bottom:400}),
      querySelector:q=>({input,div:results,button:close})[q]});
    if(origin)dialog.dataset.origin=origin;
    const location=new URL(address),replaced=[],requests=[],page={other:null};
    const document={createElement:tag=>new Node(tag),
      querySelector:q=>({'#finder':dialog,'#search-open':opener,'dialog[open]':dialog.open?dialog:page.other})[q]??null};
    const history={state:{kept:1},replaceState(state,_,url){replaced.push(state);location.href=String(url)}};
    const rows=[['指南','/docs/palmhelm/#直连','正文'],['Palmhelm 指南','https://palmhelm.forsakesoul.cc/#en','正文']];
    const events=run(document,{location,history,navigator:{userAgent:'',...navigator},fetch:async(...args)=>{requests.push(args);return {ok:true,json:async()=>rows}}});
    const key=(extra={})=>{
      const event={target:{},key:'k',metaKey:false,ctrlKey:false,shiftKey:false,altKey:false,isComposing:false,repeat:false,defaultPrevented:false,
        preventDefault(){this.defaultPrevented=true},...extra};
      const handled=event.defaultPrevented;
      events.keydown(event);
      return !handled&&event.defaultPrevented;
    };
    const press=(target,down,up=down)=>{
      dialog.onpointerdown({target,clientX:down,clientY:200});
      dialog.onclick({target,clientX:up,clientY:200});
    };
    return Object.assign(page,{input,results,close,opener,dialog,location,replaced,requests,events,key,press});
  }
  const settle=()=>new Promise(setImmediate);
  let page=visit('https://probelet.forsakesoul.cc/?a=1#en',site);
  assert.equal(page.opener.hidden,false);
  assert.equal(page.requests.length,0);
  for(const modifier of ['metaKey','ctrlKey']){
    assert(page.key({[modifier]:true})&&page.dialog.open);
    assert(page.key({[modifier]:true,key:'K'})&&!page.dialog.open);
  }
  await settle();
  // Holding the keys must neither flicker nor fall through to the browser.
  assert(page.key({metaKey:true,repeat:true})&&!page.dialog.open);
  for(const extra of [{},{metaKey:true,ctrlKey:true},{metaKey:true,shiftKey:true},{ctrlKey:true,altKey:true},
    {metaKey:true,isComposing:true},{metaKey:true,defaultPrevented:true},{metaKey:true,key:'j'}])
    assert(!page.key(extra)&&!page.dialog.open,JSON.stringify(extra));
  // Mac text fields, the search box included, keep Control+K for deleting to the end of the line.
  const field={matches:selector=>selector===':read-write'},plain={matches:()=>false};
  for(const [platform,kept] of [[{platform:'MacIntel'},true],[{userAgentData:{platform:'macOS'}},true],
    [{platform:'Win32'},false],[{userAgentData:{platform:'Linux'},platform:'Linux x86_64'},false]]){
    const visitor=visit(site+'/',undefined,platform);
    for(const open of [true,false]){
      assert.equal(visitor.key({ctrlKey:true,target:field}),!kept);
      assert.equal(visitor.dialog.open,!kept&&open);
    }
    for(const press of [{metaKey:true,target:field},{ctrlKey:true,target:plain}]){
      assert(visitor.key(press)&&visitor.dialog.open);
      assert(visitor.key(press)&&!visitor.dialog.open);
    }
  }
  page.other=new Node('dialog');
  assert(!page.key({metaKey:true})&&!page.dialog.open);
  page.other=null;

  page.opener.onclick();
  assert(page.opener.focused&&page.dialog.open);
  page.press(page.dialog,110);
  page.press(page.dialog,200,50);
  page.press(page.close,0);
  assert(page.dialog.open);
  page.press(page.dialog,50);
  assert(!page.dialog.open);
  assert.equal(page.location.href,'https://probelet.forsakesoul.cc/?a=1#en');
  assert.equal(page.replaced.length,0);

  page.opener.onclick();
  page.input.value='指南';page.input.oninput({});
  assert.deepEqual(page.results.children.map(x=>x.href).sort(),[site+'/docs/palmhelm/#直连','https://palmhelm.forsakesoul.cc/#en']);
  assert.equal(page.requests.length,1);
  assert.equal(page.requests[0][0],'/search.json');
  assert.deepEqual([page.requests[0][1].credentials,page.requests[0][1].redirect],['omit','error']);

  // Every way out of a #search link drops that hash only.
  for(const leave of [p=>p.close.onclick(),p=>p.dialog.close(),p=>p.key({metaKey:true}),p=>p.press(p.dialog,50),
    p=>p.results.onclick({target:new Node('a')})]){
    page=visit(site+'/changelog/?product=nakama#search');
    assert(page.dialog.open);
    leave(page);
    assert(!page.dialog.open);
    assert.equal(page.location.href,site+'/changelog/?product=nakama');
    assert.deepEqual(page.replaced,[{kept:1}]);
  }
  // Back closes, forward opens again.
  page=visit(site+'/#search');
  page.location.hash='';page.events.hashchange();
  assert(!page.dialog.open&&page.replaced.length===0);
  page.location.hash='#search';page.events.hashchange();
  assert(page.dialog.open);
});

test('Release filters follow the address and yield to version links',()=>{
  function visit(address){
    const entry=(product,month,...ids)=>{
      const detail={open:false,scrollIntoView(){this.scrolled=(this.scrolled||0)+1}};
      const row={ids,detail,dataset:{release:product,month},querySelector:()=>detail,closest:()=>row};
      return row;
    };
    const rows=[entry('nakama','2026-12','nakama','nakama-v0.2.28'),entry('nakama','2026-11','nakama-v0.2.1%2B1'),
      entry('palmhelm','2026-12','palmhelm','palmhelm-v1.0-176')];
    const select=(...values)=>({value:'',options:['',...values].map(value=>({value}))});
    const product=select('nakama','palmhelm','probelet'),month=select('2026-12','2026-11'),count=new Node();
    const location=new URL(address,'https://forsakesoul.cc/changelog/'),pushed=[],replaced=[];
    const history={state:null,pushState(s,t,url){pushed.push(String(url));location.href=String(url)},
      replaceState(s,t,url){replaced.push(String(url));location.href=String(url)}};
    const main={closest:()=>null};
    const document={querySelector:q=>({'#release-product':product,'#release-month':month,'#release-count':count,'.find-link':{}})[q]??null,
      querySelectorAll:q=>q==='[data-release]'?rows:[],
      getElementById:id=>id==='main'?main:rows.find(row=>row.ids.includes(id))??null};
    const events=run(document,{location,history});
    return {product,month,location,pushed,replaced,rows,events,text:()=>count.textContent,
      shown:()=>rows.filter(row=>!row.hidden).map(row=>row.ids.at(-1)),url:()=>location.href.slice(location.origin.length+11)};
  }
  let page=visit('?from=rss#nakama-v0.2.28');
  assert(page.rows[0].detail.open&&page.replaced.length===0);
  page.product.value='nakama';page.product.onchange();
  page.month.value='2026-11';page.month.onchange();
  assert.deepEqual(page.pushed.map(x=>x.split('/changelog/')[1]),['?from=rss&product=nakama','?from=rss&product=nakama&month=2026-11']);
  assert.deepEqual(page.shown(),['nakama-v0.2.1%2B1']);
  page.location.href=page.pushed[0];page.events.popstate();page.events.pageshow();
  assert.equal(page.month.value,'');
  assert.deepEqual(page.shown(),['nakama-v0.2.28','nakama-v0.2.1%2B1']);
  assert.equal(page.pushed.length,2);

  // Only the conflicting filter goes; both kinds of old links locate their entry.
  page=visit('?product=palmhelm&month=2026-12&from=rss#nakama');
  assert.equal(page.url(),'?month=2026-12&from=rss#nakama');
  assert.deepEqual([page.product.value,page.month.value],['','2026-12']);
  assert(page.rows[0].detail.open);
  page.events.pageshow();
  assert.equal(page.rows[0].detail.scrolled,1);
  page=visit('?product=nakama&month=2026-12#nakama-v0.2.1%2B1');
  assert.equal(page.url(),'?product=nakama#nakama-v0.2.1%2B1');
  assert(page.rows[1].detail.open);

  page=visit('?product=<b>&month=2020-01');
  assert.equal(page.shown().length,3);
  assert.match(page.text(),/^3 条记录 · .*产品.*月份/);
  assert.equal(page.replaced.length,0);
  page=visit('?product=palmhelm&month=2026-11');
  assert.match(page.text(),/^0 条记录 · 可改选/);
  page=visit('?product=nakama#nakama-v0.1.0');
  assert.match(page.text(),/^2 条记录 · .*不在最近五次发布/);
  page.product.value='';page.product.onchange();
  assert.equal(page.url(),'');
  for(const hash of ['#main','#search','#%E0%A4%A']){
    page=visit('?product=nakama'+hash);
    assert.equal(page.text(),'2 条记录');
    assert.equal(page.replaced.length,0);
  }
});

test('Guides turn README wrappers into Markdown and keep code verbatim',async()=>{
  const {default:MarkdownIt}=await import('markdown-it');
  // Vite supplies the image map in a build; everything else runs as shipped.
  const source=readFileSync('src/manual.js','utf8').replace(/^import .*$/m,'')
    .replace(/import\.meta\.glob\(.*\)/,"({'./media/local.png':{src:'/_astro/local.png'}})").replaceAll('export ','');
  const renderManual=new Function('MarkdownIt',source+';return renderManual')(MarkdownIt);
  const product={repo:'https://github.com/forsakesoul/demo',download:'/downloads/#demo',documents:[
    {file:'README.md',url:'/docs/demo/'},{file:'docs/guide.md',url:'/docs/demo/guide/'}]};
  const render=md=>renderManual(product,{file:'README.md',md});
  const code='# comment\n<a href="x"><kbd>k</kbd></a> <team>\n<img src="https://x.test/a.png">\nhttps://github.com/user-attachments/assets/abc\n';
  const verbatim=MarkdownIt().utils.escapeHtml(code);
  for(const block of ['```sh\n'+code+'```','~~~\n'+code+'~~~','- item\n\n  ```\n'+code.replace(/^(?=.)/gm,'  ')+'  ```'])
    assert(render('text `a\n\n'+block+'\n\n`b').html.includes(verbatim),block);
  assert(render('para\n\n'+code.replace(/^(?=.)/gm,'    ')).html.includes(verbatim));
  assert(render('``<kbd>`</kbd>`` <kbd>K</kbd>').html.includes('<code>&lt;kbd&gt;`&lt;/kbd&gt;</code> K'));
  const page=render(`<p align="center">
    <a href="https://ci.test"><img src="https://badge.test/a.svg" alt="CI" /></a>
      <a href='docs/guide.md#a'><kbd><img src="//icon.test/i.png"> Guide</kbd></a>
</p>
<h3><a href="#x"><ins>Install</ins></a></h3>

<a href="docs/guide.md"><img src="docs/local.png" alt="a > [b]" width="9"></a> <a name="old"></a>

[![License](https://badge.test/b.svg)](LICENSE) <a href="javascript:alert(1)">bad</a> <a href="data:text/html,x">data</a> <unknown>

https://github.com/user-attachments/assets/abc-1

## Real`);
  assert.deepEqual(page.sections.map(x=>x.title),['Real']);
  assert.doesNotMatch(page.html,/<pre>|badge\.test|icon\.test|javascript:|data:text|<a [^>]*>\s*<\/a>|name="old"/);
  assert.deepEqual([...page.html.matchAll(/<a href="([^"]*)">(.*?)<\/a>/g)].map(x=>[x[1],x[2].replace(/<img .*alt="([^"]*)">/,'IMG $1')]),[
    ['/docs/demo/guide/#a','Guide'],['/docs/demo/#x','Install'],['/docs/demo/guide/','IMG a &gt; (b)'],
    ['https://github.com/user-attachments/assets/abc-1','在 GitHub 观看演示视频 ↗']]);
  assert(page.html.includes('&lt;unknown&gt;'));
  assert.doesNotMatch(page.parts.map(x=>x.text).join(' '),/<|user-attachments/);

  // The published guides: every fence unchanged, no wrapper, empty link or remote image left.
  const texts=JSON.parse(readFileSync('src/catalog.json')), slugs={RouteCheck:'routecheck','leek-desktop':'probelet','awesome-skills':'skills'};
  const strip=html=>html.replace(/<pre>[^]*?<\/pre>|<code>[^]*?<\/code>/g,'');
  for(const [repo,{manuals}] of Object.entries(texts))for(const [id,{file,md}] of Object.entries(manuals)){
    const path='docs/'+(slugs[repo]??repo)+'/'+(id==='overview'?'':id+'/'), html=read(path+'index.html').match(/<main[^]*<\/main>/)[0];
    const blocks=[...html.matchAll(/<pre><code[^>]*>([^]*?)<\/code><\/pre>/g)].map(x=>x[1]);
    const escape=MarkdownIt().utils.escapeHtml;
    const expected=file.endsWith('.yaml')?[md]:MarkdownIt().parse(md,{}).filter(t=>t.type==='fence'||t.type==='code_block').map(t=>t.content);
    assert.deepEqual(blocks,expected.map(escape),path);
    assert.doesNotMatch(strip(html),/&lt;\/?(?:a|p|h[1-6]|div|img|sub|sup|ins|kbd|table|tr|td)(?=[\s/]|&gt;)|>\s*https:\/\/github\.com\/user-attachments/,path);
    assert.doesNotMatch(html,/<a [^>]*>\s*<\/a>|<img[^>]+src="(?!\/_astro\/)/,path);
  }
});
