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
        existsSync(join("dist", url.split(/[?#]/)[0], url.split(/[?#]/)[0].endsWith("/") ? "index.html" : "")),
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
    for (const name of ["search.json", "search.en.json"])
      assert.equal(readFileSync(join(path, name), "utf8"), read(name));
    const both = page + missing;
    for (const asset of both.match(/\/_astro\/[\w.-]+/g)) {
      assert(existsSync(join("dist", asset)), asset);
      assert.equal(existsSync(join(path, asset)), asset.endsWith(".css"), asset);
    }
    for (const [, url] of page.matchAll(/(?:href|src|poster)="(\/[^"]*)"/g)) {
      assert(url.startsWith("/films/") || url === "/mark.svg" || url === "/fonts/site-hand.woff2" || url.startsWith("/_astro/"), url);
      assert(existsSync(join("dist", url)), url);
      assert.equal(existsSync(join(path, url)), url.endsWith(".css") || url.startsWith("/fonts/"), url);
    }
    // Everything a style sheet names is reachable on the product's own domain: the face from its copy, pictures through a route.
    assert(existsSync(join(path, "fonts/Yozai-OFL.txt")), slug);
    const { routes } = JSON.parse(readFileSync("ops/wrangler.json", "utf8"));
    for (const [sheet] of page.matchAll(/\/_astro\/[\w.-]+\.css/g))
      for (const [, url] of readFileSync(join(path, sheet), "utf8").matchAll(/url\(["']?([^)"']+)/g)) {
        if (url.startsWith("#")) continue;
        const target = new URL(url, "https://" + domain + sheet);
        assert.equal(target.host, domain, url);
        if (target.pathname.startsWith("/fonts/")) assert(existsSync(join(path, target.pathname)), url);
        else {
          assert(existsSync(join("dist", target.pathname)), url);
          assert(routes.some(({ pattern }) => (domain + target.pathname).startsWith(pattern.replace(/\*$/, ""))), url);
        }
      }
  }
});

test("Published HTML uses the static resource policy before loading assets", () => {
  const common=readFileSync('src/preferences.js','utf8');
  const explore=readFileSync('src/explore.js','utf8');
  const extra=createHash('sha256').update(explore).digest('base64');
  const hash=createHash('sha256').update(common).digest('base64');
  const account=readFileSync('src/account.js','utf8');
  const language=readFileSync('src/language.js','utf8');
  const status='https://comments.forsakesoul.cc/me/status';
  let checked=0;
  const policy =
    "default-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self'; font-src 'self'; style-src 'self'; script-src https://static.cloudflareinsights.com/beacon.min.js https://static.cloudflareinsights.com/beacon.min.js/; connect-src 'self'";
  for (const file of pages) {
    let html = read(file);
    const article=file.match(/^(?:en\/)?blog\/([a-z0-9-]+)\/index\.html$/);
    const bilingual=/^(?:en\/|blog\/|projects\/|downloads\/|docs\/index\.html$|about\/|index\.html$)/.test(file);
    if(article){
      const frame='<iframe src="https://comments.forsakesoul.cc/thread/'+article[1]+'" title="'+(file.startsWith('en/')?'Read and write comments':'阅读和发表评论')+'" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-forms allow-same-origin allow-top-navigation-by-user-activation"';
      assert(html.includes(frame),file);
      html=html.replace(frame,'');
    }
    const downloads=['downloads/index.html','en/downloads/index.html'].includes(file);
    const cards=['index.html','en/index.html','projects/index.html','en/projects/index.html'].includes(file);
    const product=/^projects\/[a-z]+\/index.html$/.test(file);
    const js=readFileSync(product?'src/showcase.js':cards?'src/cards.js':downloads?'src/downloads.js':'src/reader.js','utf8');
    const digest=createHash('sha256').update(js).digest('base64');
    const scripted=product||cards||downloads||article||file==='blog/index.html'||file.startsWith('docs/')||file==='en/docs/index.html'||file==='privacy/index.html';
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
    // The pages with an English side: the home page, the blog, the products and the four lists beside them.
    assert.equal(html.split('<script>'+language+'</script>').length,bilingual?2:1,file);
    if(bilingual){
      html=html.replace('<script>'+language+'</script>','');
      expected=expected.replace(' https://static'," 'sha256-"+createHash('sha256').update(language).digest('base64')+"' https://static");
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

// Just enough of the download center for the platform filter: two products, each with its own computers.
async function downloadCenter({hash='',platform='Linux',checked}={}) {
  const heard={},node=()=>({hidden:false,children:[],textContent:'',dataset:{},append(...x){this.move(x,'push')},prepend(...x){this.move(x,'unshift')},move(x,how){for(const item of x){if(item.parent)item.parent.children.splice(item.parent.children.indexOf(item),1);item.parent=this}this.children[how](...x)}});
  const products=[['palmhelm',['arm']],['probelet',['arm','intel','windows']]].map(([id,platforms])=>{
    const section=Object.assign(node(),{id,jumps:0,scrollIntoView(){this.jumps++}}),list=node(),none=node(),small={textContent:''};
    const files=()=>list.children.flatMap(x=>x.dataset.platform?[x]:x.children.filter(y=>y.dataset?.platform));
    list.append(...platforms.map(value=>Object.assign(node(),{dataset:{platform:value},querySelector:()=>small})));
    Object.assign(list,{previousElementSibling:none,closest:()=>section,querySelectorAll:files,
      querySelector:q=>q==='.more'?list.children.find(x=>x.className==='more')??null:files().find(x=>q.includes('"'+x.dataset.platform+'"'))??null});
    return {section,list};
  });
  const radios=['arm','intel','windows'].map(value=>({value,checked:value===checked,nextElementSibling:{textContent:value},addEventListener(_,fn){this.change=fn}}));
  const pick={hidden:true},location={hash};
  const document={documentElement:{lang:'zh-CN'},querySelector:()=>pick,createElement:()=>{const more=node(),summary={textContent:''};more.querySelector=()=>summary;return more},
    querySelectorAll:q=>q==='.download'?products.map(p=>p.section):q==='.installers'?products.map(p=>p.list):radios};
  await runInNewContext(readFileSync('src/downloads.js','utf8'),{document,location,navigator:{platform,maxTouchPoints:0},addEventListener:(key,fn)=>heard[key]=fn});
  const hidden=()=>products.filter(p=>p.section.hidden).map(p=>p.section.id);
  const pickByHand=value=>{for(const radio of radios)radio.checked=radio.value===value;radios.find(r=>r.value===value).change()};
  return {products,hidden,pickByHand,heard,location};
}

test('A product without a version for the chosen computer is hidden, and comes back', async () => {
  let page=await downloadCenter();
  assert.deepEqual(page.hidden(),[]);
  for(const [value,gone] of [['windows',['palmhelm']],['arm',[]],['intel',['palmhelm']],['arm',[]]]){page.pickByHand(value);assert.deepEqual(page.hidden(),gone,value)}
  assert.deepEqual((await downloadCenter({platform:'Win32'})).hidden(),['palmhelm']);
  // A link to the product keeps it in view while the computer was only guessed, and a pick wins.
  page=await downloadCenter({platform:'Win32',hash:'#palmhelm'});
  assert.deepEqual([page.hidden(),page.products[0].section.jumps],[[],1]);
  page.pickByHand('windows');assert.deepEqual(page.hidden(),['palmhelm']);
  page=await downloadCenter({platform:'Win32'});page.location.hash='#palmhelm';page.heard.hashchange();
  assert.deepEqual([page.hidden(),page.products[0].section.jumps],[[],1]);
  page.location.hash='#probelet';page.heard.hashchange();assert.deepEqual(page.hidden(),['palmhelm']);
  // A pick the browser restored is not overridden by the guess.
  page=await downloadCenter({platform:'Win32',checked:'arm',hash:'#palmhelm'});page.heard.pageshow();assert.deepEqual(page.hidden(),[]);
  page.pickByHand('intel');assert.deepEqual(page.hidden(),['palmhelm']);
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
    const events = {}, group = {};
    const buttons = ['auto','light','dark'].map(value => ({dataset:{themeSet:value}, parentElement:group, setAttribute(name,on){this[name]=on}}));
    const pressed = () => buttons.find(x => x['aria-pressed'] === 'true')?.dataset.themeSet;
    const press = value => buttons.find(x => x.dataset.themeSet === value).onclick();
    const document = {
      get cookie(){return cookie}, set cookie(value){cookie=value.split(';')[0]},
      documentElement:{dataset:{}}, querySelector:()=>null,
      querySelectorAll:q=>q==='[data-theme-set]'?buttons:[], addEventListener:(key,fn)=>events[key]=fn
    };
    const localStorage = {
      getItem(){if(blocked)throw Error();return saved},
      setItem(key,value){if(blocked)throw Error(); saved=value}
    };
    runInNewContext(source,{document,localStorage,location:{hostname},
      matchMedia:()=>({matches:true,addEventListener(){}}),addEventListener:document.addEventListener});
    events.DOMContentLoaded();
    return {events, press, pressed, saved:()=>saved, theme:()=>document.documentElement.dataset.theme};
  }
  const main=page('forsakesoul.cc','light');
  const product=page('probelet.forsakesoul.cc','dark');
  assert.equal(product.saved(),'light');
  product.press('auto');
  main.events.pageshow();
  assert.equal(main.pressed(),'auto');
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
  // Pictures that only the style sheet uses are kept because every page names them.
  let named=0;
  for(const sheet of readdirSync('dist/_astro').filter(name=>name.endsWith('.css')))
    for(const [,url] of readFileSync(join('dist/_astro',sheet),'utf8').matchAll(/url\(["']?(\/_astro\/[^)"']+)/g)){
      assert(required.has(url.slice(1)),url);
      named++;
    }
  assert(named>5);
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
  setAttribute(key,value){(this.attrs??={})[key]=value} removeAttribute(){} focus(){this.focused=true}
  closest(tag){return this.tag===tag?this:null}
  addEventListener(key,fn){this.events[key]=fn}
}
function run(document,extra){
  const events={},heard={};
  document.querySelectorAll??=()=>[];
  document.documentElement??={lang:'zh-CN'};
  document.addEventListener=(key,fn)=>(heard[key]??=[]).push(fn);
  document.tell=key=>heard[key]?.forEach(fn=>fn());
  runInNewContext(readFileSync('src/explore.js','utf8'),{document,URL,AbortSignal,navigator:{userAgent:''},
    addEventListener:(key,fn)=>events[key]=fn,...extra});
  document.tell('DOMContentLoaded');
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

  // Only an installer the download center serves goes there; anything else about releases keeps its address.
  const releases=product.repo+'/releases', upstream=['','/latest','/tag/bridge-1','/download/v1/Demo.dmg','/latest/download/SHA256SUMS.txt','/latest/download/Demo.dmg.sig'].map(x=>releases+x);
  const targets=renderManual({...product,files:[{name:'Demo.dmg'}]},{file:'README.md',md:[...upstream,releases+'/latest/download/Demo.dmg'].map(x=>'[x]('+x+')').join('\n')}).html;
  assert.deepEqual([...targets.matchAll(/href="([^"]*)"/g)].map(x=>x[1]),[...upstream,'/downloads/#demo']);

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

test('Both versions of a page name each other, and the rest say they are only in Chinese',()=>{
  const attribute=(html,name)=>html.match(new RegExp('<html[^>]* '+name+'="([^"]*)"'))?.[1].replaceAll('&quot;','"');
  const ids=html=>[...html.matchAll(/<h[23] id="([^"]+)"/g)].map(x=>x[1]);
  const plain=html=>html.replace(/<script[^]*?<\/script>/g,'');
  const english=pages.filter(f=>f.startsWith('en/blog/')||f==='en/index.html');
  assert(english.includes('en/blog/index.html')&&english.includes('en/index.html'));
  // Every translation in the repository is published under the slug of its Chinese post.
  const written=readdirSync('src/posts-en').map(f=>'en/blog/'+readFileSync('src/posts-en/'+f,'utf8').match(/^slug: (.+)$/m)[1]+'/index.html');
  assert.deepEqual(english.filter(f=>!/^en\/(?:blog\/)?index\.html$/.test(f)).sort(),written.sort());
  for(const file of english){
    const en=read(file),path='/'+file.replace('index.html',''),zhPath=path.slice(3),zh=read(zhPath+'index.html');
    assert.equal(attribute(en,'data-other'),zhPath);assert.equal(attribute(zh,'data-other'),path);
    for(const html of [en,zh])for(const [lang,to] of [['zh-CN',zhPath],['en',path]]){
      assert.equal(html.split('rel="alternate" hreflang="'+lang+'"').length,2);
      assert(html.includes('hreflang="'+lang+'" href="'+site+to+'"'),file);
    }
    assert(en.includes('<html lang="en"')&&zh.includes('<html lang="zh-CN"'));
    assert(zh.includes('<a class="language" href="'+path+'" data-language="en" lang="en" hreflang="en" aria-label="EN, switch to English"><span class="on" aria-hidden="true" lang="zh-CN">中文</span> / <span>EN</span></a>'));
    assert(en.includes('<a class="language" href="'+zhPath+'" data-language="zh" lang="zh-CN" hreflang="zh-CN" aria-label="中文，切换到中文"><span>中文</span> / <span class="on" aria-hidden="true" lang="en">EN</span></a>'));
    assert(!zh.includes('id="untranslated"'));
    if(['/en/','/en/blog/'].includes(path))continue;
    const slug=path.split('/')[3];
    assert(en.includes('data-article="'+slug+'"')&&en.includes('https://comments.forsakesoul.cc/thread/'+slug+'"'));
    // Same sections, pictures, code and links, in the same order.
    const pairs=JSON.parse(attribute(zh,'data-sections'));
    assert.deepEqual(pairs.map(x=>x[0]),ids(zh));assert.deepEqual(pairs.map(x=>x[1]),ids(en));
    assert.deepEqual(JSON.parse(attribute(en,'data-sections')),pairs.map(x=>[x[1],x[0]]));
    const body=html=>html.match(/<\/details>([^]*?)<div class="share">/)[1];
    for(const pattern of [/<img[^>]* src="([^"]+)"/g,/<pre[^]*?<\/pre>/g,/<code>[^]*?<\/code>/g,/<(?:p|li|blockquote|h[23])[ >]/g])
      assert.deepEqual([...body(en).matchAll(pattern)].map(x=>x[1]??x[0]),[...body(zh).matchAll(pattern)].map(x=>x[1]??x[0]));
    // A link leads to the English side of the same page where there is one.
    const links=html=>[...body(html).matchAll(/<a href="([^"]+)"/g)].map(x=>x[1]);
    assert.deepEqual(links(en),links(zh).map(to=>to.replace(/^\/projects\/[a-z]+\/$/,'$&#en').replace('.zh-CN.md','.md')));
    assert.doesNotMatch(body(en),/\p{Script=Han}/u);
    assert(!en.includes('The Chinese original has changed'),'Update the translation of '+slug);
    assert(!read('rss.xml').includes(path)&&!read('search.json').includes(path));
  }
  const untranslated=pages.filter(f=>/^blog\/./.test(f)&&!english.includes('en/'+f));
  for(const file of untranslated){
    const html=read(file);
    assert(html.includes('<span class="language" title="本文暂无英文版">仅中文</span>')&&/<p class="notice" id="untranslated" lang="en" hidden>/.test(html),file);
    assert(!attribute(html,'data-other')&&!html.includes('hreflang="en"'),file);
    assert(read('en/blog/index.html').includes('href="/'+file.replace('index.html','')+'" hreflang="zh-CN"'),file);
  }
  for(const file of pages.filter(f=>!/^(?:en\/|blog\/|projects\/|downloads\/|docs\/index\.html$|about\/|index\.html$)/.test(f)))assert(!plain(read(file)).includes('data-language'),file);
});

test('A changed Chinese post keeps the sections that still match and marks the translation as outdated',async()=>{
  const {fingerprint,pair}=await import('../src/english.js');
  const h=(depth,text,slug=text)=>({depth,text,slug}),zh=[h(1,'题'),h(2,'一'),h(3,'二'),h(2,'三'),h(4,'深')],en=[h(2,'One'),h(3,'Two'),h(2,'Three')],titles=['一','二','三'];
  assert.deepEqual(pair(zh,en,titles),[['一','One'],['二','Two'],['三','Three']]);
  // Moved, renamed, removed, repeated or at another level.
  assert.deepEqual(pair([zh[3],h(2,'新'),zh[1]],en,titles),[['一','One'],['三','Three']]);
  assert.deepEqual(pair([zh[1],h(2,'一','一-1'),zh[3]],en,titles),[['三','Three']]);
  assert.deepEqual(pair([h(3,'一')],en,titles),[]);
  for(const bad of [undefined,null,'一二三',['一'],[...titles,'四']])assert.deepEqual(pair(zh,en,bad),[]);
  const meta={title:'t',tag:'g',description:'d'},body='---\ntitle: t\n---\nText\n\n---\n\nMore\n',was=fingerprint(meta,body);
  assert.match(was,/^[a-f0-9]{64}$/);
  assert.equal(fingerprint({...meta,featured:true,cover:'/x.webp'},body.replace('title: t','title: t\nfeatured: true').replaceAll('\n','\r\n')),was);
  for(const [m,b] of [[{...meta,title:'u'},body],[{...meta,description:'e'},body],[{...meta,tag:'h'},body],[meta,body.replace('More','Less')],[meta,body.replace('Text','')]])assert.notEqual(fingerprint(m,b),was);
});

test('Language follows an active choice, keeps the place and never traps the reader',()=>{
  const source=readFileSync('src/language.js','utf8'),zhPath='/blog/routecheck/',enPath='/en/blog/routecheck/',pairs=[['先看','first'],['再看','then'],['最后','last']];
  // One browser: cookies and storage outlive a page.
  function browser({host='forsakesoul.cc',cookies=true,storage=true,cookie='',saved=null}={}){
    const jar={cookie,saved,writes:[]};
    return Object.assign(jar,{open(address,{tops={},translated=true,notice}={}){
      const url=new URL(address,'https://'+host),en=url.pathname.startsWith('/en/'),events={},replaced=[],link={dataset:{language:en?'zh':'en'},events:{},addEventListener(key,fn){this.events[key]=fn}};
      const dataset=translated?{other:en?zhPath:enPath,sections:JSON.stringify(en?pairs.map(p=>[...p].reverse()):pairs)}:{};
      const document={documentElement:{lang:en?'en':'zh-CN',dataset},activeElement:null,
        get cookie(){if(!cookies)throw Error('blocked');return jar.cookie},set cookie(value){if(!cookies)throw Error('blocked');jar.writes.push(value);jar.cookie=value.split(';')[0]},
        querySelector:q=>q==='#untranslated'?notice??null:null,querySelectorAll:q=>q==='a[data-language]'&&translated?[link]:[],
        getElementById:id=>id in tops?{getBoundingClientRect:()=>({top:tops[id]})}:null,addEventListener:(key,fn)=>events[key]=fn};
      const location={hostname:url.hostname,search:url.search,hash:url.hash,replace:to=>replaced.push(to)};
      runInNewContext(source,{document,location,innerHeight:1000,addEventListener:(key,fn)=>events[key]=fn,
        localStorage:{getItem(){if(!storage)throw Error('blocked');return jar.saved},setItem(key,value){if(!storage)throw Error('blocked');jar.saved=value}}});
      events.DOMContentLoaded?.();
      return {replaced,link,events,document,click:(extra={},type='click')=>{const event={type,button:0,preventDefault(){this.stopped=true},...extra};link.events[type](event);return event}};
    }});
  }
  const hash=id=>'#'+encodeURIComponent(id);
  let b=browser(),page=b.open(zhPath);
  assert.deepEqual(page.replaced,[]);assert.deepEqual([b.saved,b.writes.length],[null,0]);
  // The section being read, with the query; back again to where it was.
  page=b.open(zhPath+'?from=a&x=1',{tops:{先看:-900,再看:200,最后:700}});assert(page.click().stopped);
  assert.deepEqual(page.replaced,[enPath+'?from=a&x=1#then']);assert.equal(b.saved,'en');
  assert.deepEqual(b.writes,['forsakesoul-lang=en; Domain=forsakesoul.cc; Path=/; Max-Age=31536000; Secure; SameSite=Lax']);
  page=b.open(enPath+'#then',{tops:{first:-900,then:80,last:600}});assert.deepEqual(page.replaced,[]);page.click();assert.deepEqual(page.replaced,[zhPath+hash('再看')]);assert.equal(b.saved,'zh');
  assert.deepEqual(b.open(enPath).replaced,[]);assert.equal(b.saved,'zh');assert.deepEqual(b.open(zhPath).replaced,[]);
  // Above the first section, a short last section, and a link that was scrolled away from.
  for(const [at,tops,want] of [['',{先看:500},''],['#最后',{先看:-300,再看:100,最后:800},'#last'],['#最后',{先看:100,再看:600,最后:1400},'#first'],['#main',{先看:500},''],['#discussion',{先看:-10},'#discussion'],['#search',{},'#search'],['#%E0%A4%A',{},''],['#constructor',{},'']]){
    page=browser().open(zhPath+at,{tops});page.click();assert.deepEqual(page.replaced,[enPath+want],at);
  }
  // With English chosen, a Chinese address leads on once, before anything else happens. The cookie wins over this site's own copy.
  for(const jar of [{cookie:'a=1; forsakesoul-lang=en'},{saved:'en'},{cookie:'forsakesoul-lang=en',saved:'zh'},{cookie:'forsakesoul-lang=fr',saved:'en'},{host:'127.0.0.1',saved:'en'},{cookies:false,saved:'en'},{storage:false,cookie:'forsakesoul-lang=en'}]){
    b=browser(jar);page=b.open(zhPath+'?q=1'+hash('再看'));assert.deepEqual(page.replaced,[enPath+'?q=1#then'],JSON.stringify(jar));assert.equal(page.events.DOMContentLoaded,undefined);
    assert.deepEqual(b.open(zhPath+'#discussion').replaced,[enPath+'#discussion']);assert.deepEqual(b.open(zhPath+'#gone').replaced,[enPath]);
    assert.deepEqual(b.open(enPath).replaced,[]);assert.equal(b.writes.length,0);
  }
  for(const jar of [{cookie:'forsakesoul-lang=zh',saved:'en'},{cookie:'forsakesoul-lang=EN'},{saved:'<b>'},{cookie:'xforsakesoul-lang=en'}])assert.deepEqual(browser(jar).open(zhPath).replaced,[],JSON.stringify(jar));
  // Nothing can be stored: the switch still works both ways.
  b=browser({cookies:false,storage:false});page=b.open(zhPath);page.click();assert.deepEqual(page.replaced,[enPath]);page=b.open(enPath);page.click();assert.deepEqual(page.replaced,[zhPath]);assert.deepEqual(b.open(zhPath).replaced,[]);
  b=browser({host:'127.0.0.1'});b.open(zhPath).click();assert.deepEqual([b.saved,b.writes.length],['en',0]);
  // A new tab goes to the right place too, and this page stays.
  for(const [extra,type] of [[{metaKey:true}],[{ctrlKey:true}],[{shiftKey:true}],[{button:1},'auxclick']]){
    b=browser();page=b.open(zhPath+'?a=1',{tops:{先看:0}});assert(!page.click(extra,type).stopped);assert.deepEqual(page.replaced,[]);assert.equal(page.link.href,enPath+'?a=1#first');assert.equal(b.saved,'en');
  }
  b=browser();page=b.open(zhPath);page.click({button:2},'auxclick');assert.deepEqual([page.link.href,b.saved],[undefined,null]);
  // A menu can open or copy the link without a click. Calling it up chooses nothing, yet the Chinese page must stay Chinese.
  for(const type of ['pointerdown','contextmenu'])for(const [at,tops,want] of [['',{},'?lang=zh'],['?a=%20b&&c#then',{then:80},'?a=%20b&&c&lang=zh'+hash('再看')],['?lang=zh&lang=zhx#discussion',{},'?lang=zhx&lang=zh#discussion']]){
    b=browser({saved:'en',cookie:'forsakesoul-lang=en'});page=b.open(enPath+at,{tops});assert.equal(page.link.href,undefined);assert(!page.click({button:2},type).stopped);
    assert.equal(page.link.href,zhPath+want);assert.deepEqual([b.saved,b.writes.length,page.replaced.length],['en',0,0]);
    // Opened, reloaded, and left again with the button. Only then is the address clean.
    const tab=b.open(page.link.href,{tops:at.includes('then')?{再看:80}:{}});assert.deepEqual(tab.replaced,[]);assert.deepEqual(b.open(page.link.href).replaced,[]);
    tab.click({},'contextmenu');assert.equal(tab.link.href,enPath+at.replace('lang=zh&',''));tab.click();assert.deepEqual(tab.replaced,[tab.link.href]);
    // The same link still works as a choice afterwards.
    page.click();assert.deepEqual(page.replaced,[zhPath+want.replace(/[?&]lang=zh(?=#|$)/,'')]);assert.equal(b.saved,'zh');
  }
  for(const near of ['?lang=en','?lang=zh-CN','?xlang=zh','?q=lang=zh'])assert.deepEqual(browser({saved:'en'}).open(zhPath+near).replaced,[enPath+near]);
  // Someone who was in the comment form may have a draft there.
  page.events.blur();page.document.activeElement={tagName:'BODY'};page.events.blur();assert(page.click().stopped);
  page=b.open(enPath);page.document.activeElement={tagName:'IFRAME'};page.events.blur();page.document.activeElement=null;page.events.blur();
  assert(!page.click().stopped);assert.deepEqual(page.replaced,[]);assert.equal(page.link.target,'_blank');assert.equal(page.link.href,zhPath);
  // Without a translation nobody is sent anywhere. Other tabs are not followed either.
  for(const [saved,hidden] of [['en',false],['zh',true],[null,true]]){const notice={hidden:true};page=browser({saved}).open('/blog/skills/',{translated:false,notice});assert.deepEqual(page.replaced,[]);assert.equal(notice.hidden,hidden)}
  assert.deepEqual(Object.keys(page.events).sort(),['DOMContentLoaded','blur']);
  assert.doesNotMatch(source,/fetch|console/);
});

test('The English home covers every tool, keeps the place and says what is only in Chinese',()=>{
  const en=read('en/index.html'),zh=read('index.html'),slugs=['palmhelm','nakama','routecheck','probelet','skills'];
  const body=en.match(/<main[^]*<\/main>/)[0];
  for(const html of [en,zh]){
    const pairs=JSON.parse(html.match(/ data-sections="([^"]+)"/)[1].replaceAll('&quot;','"'));
    assert.deepEqual(pairs.map(x=>x[0]),['products','workflow','latest']);
    for(const [from,to] of pairs){assert.equal(from,to);assert.equal(html.split(' id="'+from+'"').length,2)}
  }
  // The four lists name each other like the home pages do.
  for(const name of ['projects','downloads','docs','about']){
    const pair=[['/'+name+'/','/en/'+name+'/'],['/en/'+name+'/','/'+name+'/']];
    for(const [path,other] of pair){
      const html=read(path.slice(1)+'index.html');
      assert(html.includes(' data-other="'+other+'"')&&html.includes('<link rel="canonical" href="'+site+path+'">'),path);
    }
  }
  // Each home leads to every tool.
  const led=(html,to)=>[...html.matchAll(/class="card-main"[^>]* href="([^"]+)"/g)].map(x=>x[1].match(to)?.[1]).sort();
  assert.deepEqual(led(en,/^\/en\/([a-z]+)\/$/),[...slugs].sort());
  assert.deepEqual(led(zh,/^https:\/\/([a-z]+)\.forsakesoul\.cc\/$/),[...slugs].sort());
  // Every filter value is used by a card and by the shared style sheet.
  const [tools,enTools]=[read('projects/index.html'),read('en/projects/index.html')];
  const css=readFileSync('src/style.css','utf8');
  const values=html=>[...html.matchAll(/name="category" value="([^"]+)"/g)].map(x=>x[1]);
  assert.deepEqual(values(enTools),values(tools));
  assert.deepEqual([...new Set([...enTools.matchAll(/data-category="([^"]+)"/g)].map(x=>x[1]))].sort(),values(enTools).slice(1).sort());
  for(const value of values(tools).slice(1))assert(css.includes('input[value="'+value+'"]:checked'),value);
  // Versions come from the synced release data, like those on the Chinese home.
  const updates=html=>[...html.matchAll(/<li><a href="[^"]*">([^<]+)<\/a><i><\/i><span>([^<]+)<\/span>/g)].map(x=>x[1]+x[2]);
  assert(updates(en).length>0);assert.deepEqual(updates(en),updates(zh));
  // Text in Chinese and links to pages in Chinese are marked.
  const open=body.replace(/<(a|b) [^>]*?\blang="zh-CN"[^>]*>[^<]*<\/\1>/g,'').replace(/<[^>]+>/g,' ');
  assert.doesNotMatch(open,/\p{Script=Han}/u);
  for(const [tag,href] of body.matchAll(/<a [^>]*href="(\/[^"]*)"[^>]*>/g))assert(href.startsWith('/en/')||tag.includes('hreflang="zh-CN"'),tag);
  for(const file of pages.filter(f=>f.startsWith('en/'))){
    const html=read(file);
    assert(html.includes('<a class="brand" href="/en/">')&&html.includes('type="application/rss+xml" title="Forsakesoul in English" href="/en/rss.xml"')&&html.includes('<a href="/en/rss.xml">RSS</a>'),file);
    assert(html.includes('<dialog id="finder" aria-label="Search this site">')&&html.includes('>Search</button>'),file);
    // A plain link to a Chinese page with a translation would lead straight back.
    assert(!/<a [^>]*href="\/"/.test(html.replace(/<a class="language"[^>]*>/,'')),file);
  }
  assert(zh.includes('<a class="brand" href="/">')&&zh.includes('title="Forsakesoul" href="/rss.xml"')&&!zh.includes('/en/rss.xml'));
});

test('The English index and feed hold exactly the English pages',()=>{
  const rows=JSON.parse(read('search.en.json')),articles=pages.filter(f=>/^en\/blog\/./.test(f)&&f!=='en/blog/index.html').map(f=>'/'+f.replace('index.html',''));
  assert.deepEqual(rows.map(r=>r[1]).sort(),['/en/blog/',...['projects','downloads','docs','about'].map(s=>'/en/'+s+'/'),...['palmhelm','nakama','routecheck','probelet','skills'].map(s=>'/en/'+s+'/'),...articles].sort());
  for(const row of rows){assert.equal(row.length,5);assert(['Page','Tool','Article'].includes(row[3]));assert.doesNotMatch(row.join(' '),/\p{Script=Han}/u,row[1])}
  for(const [word,url] of [['video-compress','/en/skills/'],['ffprobe','/en/blog/skills/'],['fingerprints','/en/blog/palmhelm/']])if(rows.some(r=>r[1]===url))assert(rows.find(r=>r[1]===url)[2].includes(word),word);
  assert(!JSON.parse(read('search.json')).some(r=>r[1].startsWith('/en/')));
  const feed=JSON.parse(execFileSync('python3',['-c',`import xml.etree.ElementTree as ET,json
c=ET.parse('dist/en/rss.xml').getroot().find('channel')
print(json.dumps([c.findtext('link'),c.findtext('language'),[[i.findtext(k) for k in ('title','link','guid','description','pubDate')] for i in c.findall('item')]]))`],{encoding:'utf8'}));
  assert.deepEqual(feed.slice(0,2),[site+'/en/','en']);
  assert.deepEqual(feed[2].map(i=>i[1]).sort(),articles.map(a=>site+a).sort());
  for(const [title,link,guid,description,date] of feed[2]){
    const page=read(link.slice(site.length)+'index.html');assert.equal(guid,link);assert(title&&description);
    assert.equal(new Date(date).toISOString().slice(0,10),page.match(/<time datetime="([^"]+)"/)[1]);
  }
});

test('Search on an English page speaks English and offers the Chinese pages when it finds nothing',async()=>{
  for(const origin of [undefined,site]){
    const input=new Node('input'),results=new Node(),close=new Node('button'),opener=new Node('button'),requests=[];
    const dialog=Object.assign(new Node('dialog'),{open:false,showModal(){this.open=true},close(){this.open=false},querySelector:q=>({input,div:results,button:close})[q]});
    if(origin)dialog.dataset.origin=origin;
    const document={documentElement:{lang:'en'},createElement:tag=>new Node(tag),querySelector:q=>({'#finder':dialog,'#search-open':opener})[q]??null};
    let up=false;const rows=[['Palmhelm','/en/palmhelm/','Review requests from your iPhone','Tool','Palmhelm'],...Array.from({length:51},(_,i)=>['Note '+i,'/en/blog/n'+i+'/','same','Article',''])];
    run(document,{location:{hash:''},fetch:async url=>{requests.push(url);if(!up)throw Error('offline');return {ok:true,json:async()=>rows}}});
    const settle=()=>new Promise(setImmediate),status=()=>results.previous.textContent,search=text=>{input.value=text;input.oninput({});return results.children};
    opener.onclick();await settle();
    assert.match(status(),/^Search is unavailable/);assert.equal(results.children[0].textContent,'Try again');
    up=true;results.children[0].onclick();await settle();
    assert.deepEqual(requests,['/search.en.json','/search.en.json']);assert.match(status(),/^Type a word/);
    assert.equal(search('iphone')[0].href,(origin??'')+'/en/palmhelm/');assert.equal(status(),'1 result');assert.equal(results.children.length,1);
    assert.equal(search('same').length,50);assert.match(status(),/^51 results, showing the first 50\./);
    const [link,...more]=search('审批');assert.match(status(),/^Nothing found in English/);assert.equal(more.length,0);assert.equal(link.href,(origin??'')+'/?lang=zh#search');
  }
});

const slugs=['palmhelm','nakama','routecheck','probelet','skills'];
// What one language shows of a page with both: text with its links and controls, and the language each piece is marked with.
function view(html,lang){
  const seen=[],stack=[],decode=s=>s.replaceAll('&quot;','"').replaceAll('&#34;','"').replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
  const own={hidden:false,lang:lang==='en'?'en':'zh-CN'};
  for(const [,close,tag,rest,single,text] of html.replace(/<!--[^]*?-->|<script[^]*?<\/script>|<head>[^]*?<\/head>|<!doctype html>/g,'').matchAll(/<(\/?)([a-z][a-z0-9]*)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g)){
    const top=stack.at(-1)??own;
    if(text!==undefined){if(!top.hidden&&text.trim()){seen.push({text:decode(text.trim()),lang:top.lang});for(const item of stack)item.filled=true}continue}
    if(close){
      assert.equal(top.tag,tag);stack.pop();
      if(!top.hidden&&/^(?:h[1-6]|p|a|button|summary|legend|label|small|strong)$/.test(tag))assert(top.filled,'Nothing to read in '+lang+': <'+tag+rest+JSON.stringify(top.attributes));
      continue;
    }
    const attributes=Object.fromEntries([...rest.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map(m=>[m[1],decode(m[2]??'')]));
    for(const [name,texts] of Object.entries(JSON.parse(attributes['data-both']??'{}'))){
      assert.equal(texts.length,2);
      if(name!=='text')assert.equal(attributes[name],texts[0],'The page is delivered in Chinese');
      attributes[name]=texts[lang==='en'?1:0];
    }
    const item={tag,hidden:top.hidden||'data-lang' in attributes&&attributes['data-lang']!==lang,lang:tag==='html'?own.lang:attributes.lang??top.lang,filled:!!attributes['aria-label'],attributes};
    // What the page starts with; the script changes it before anything is drawn.
    if(tag==='html')assert.equal(attributes.lang,'zh-CN');
    if(!item.hidden){
      seen.push(item);
      if(tag==='img'&&attributes.alt)for(const parent of stack)parent.filled=true;
      for(const name of ['alt','aria-label','placeholder','title'])if(attributes[name])seen.push({text:attributes[name],lang:item.lang});
      if(attributes.text)seen.push({text:attributes.text,lang:item.lang});
    }
    if(!single&&!/^(?:img|input|meta|link|br|hr)$/.test(tag))stack.push(tag==='option'&&attributes.text?{...item,hidden:true}:item);
  }
  assert.equal(stack.length,0);
  return {seen,text:seen.filter(x=>x.text),tags:name=>seen.filter(x=>x.tag===name).map(x=>x.attributes)};
}
test('Every product page is complete in both languages and leads on in the same one',async()=>{
  const {english}=await import('../src/product-en.js');
  // The other language is in the page and has to be hidden by the style sheet.
  assert(readFileSync('src/style.css','utf8').includes('html[lang=en] [data-lang=zh],html:not([lang=en]) [data-lang=en]{display:none!important}'));
  assert.deepEqual(Object.keys(english),slugs);
  for(const slug of slugs){
    const html=read('projects/'+slug+'/index.html'),zh=view(html,'zh'),en=view(html,'en');
    // Chinese inside the English view is a name, a caption or a release note, and marked as such.
    for(const {text,lang} of en.text)if(lang==='en'&&!/^(?:辽ICP备.+|中文|Privacy \(中文\)|中文，切换到中文)$/.test(text))assert.doesNotMatch(text,/\p{Script=Han}/u,slug);
    // Links are flex boxes: a translated part next to plain text would break into columns.
    assert.doesNotMatch(html,/<a [^>]*>(?:[^<]*[^<\s][^<]*<span data-lang|(?:<span data-lang="zh" lang="zh-CN">[^<]*<\/span><span data-lang="en" lang="en">[^<]*<\/span>)[^<]*[^<\s])/,slug);
    // Nothing is lost on the way: the same sections, pictures, controls and steps.
    for(const tag of ['section','img','input','fieldset','h1','h2','video','code','pre','option','svg']){
      const count=(v,tag)=>v.tags(tag).filter(a=>!('data-lang' in a)).length;
      assert.equal(count(en,tag),count(zh,tag),slug+' '+tag);
    }
    assert.equal(en.tags('h3').length>=zh.tags('h3').length,true,slug);
    const ids=v=>v.seen.filter(x=>x.attributes?.id).map(x=>x.attributes.id);
    assert.deepEqual(ids(en),ids(zh));assert.equal(new Set(ids(en)).size,ids(en).length);
    for(const id of ['try','guide',...(slug==='skills'?['skills']:[]),...(['palmhelm','nakama','routecheck'].includes(slug)?['film']:[])])assert(ids(en).includes(id),slug+' '+id);
    // One switch in each view, which is a plain link without scripts.
    for(const [v,to,label] of [[zh,'/en/'+slug+'/','EN'],[en,'/projects/'+slug+'/','中文']]){
      const switches=v.tags('a').filter(a=>a['data-language']);
      assert.deepEqual(switches.map(a=>a.href),[to]);assert(v.text.some(x=>x.text===label));
      assert.equal(v.tags('nav').length,1);assert.equal(v.tags('a').filter(a=>a.class==='brand').length,1);
    }
    const links=v=>v.tags('a').filter(a=>a.href&&!a['data-language']).map(a=>a.href);
    assert(!links(zh).some(to=>to.startsWith('/en/')),slug);
    for(const a of en.tags('a').filter(a=>a.href.startsWith('/')&&!a['data-language']&&!/^\/_astro\//.test(a.href)))
      assert(a.href.startsWith('/en/')||a.hreflang==='zh-CN'||/^\/(?:privacy\/$|changelog\/#|docs\/palmhelm\/(?:handoff|privacy)\/$)/.test(a.href),slug+' '+a.href);
    for(const href of links(en).filter(to=>/^\/.*#/.test(to))){
      const [path,id]=href.split('#');assert(read(path.slice(1)+'index.html').includes(' id="'+decodeURIComponent(id)+'"'),href);
    }
    assert(!html.includes('class="account"')&&!html.includes('comments.forsakesoul.cc'),slug);
    // The short English page stays the English address and leads to this product, not to the home page.
    const short=read('en/'+slug+'/index.html');
    assert(short.includes('<a class="language" href="/projects/'+slug+'/" data-language="zh"'),slug);
    assert(short.includes('data-other="/projects/'+slug+'/"')&&!short.includes('/?lang=zh"')&&short.includes('href="https://'+slug+'.forsakesoul.cc/#en"'),slug);
    for(const page of [html,short])for(const [lang,to] of [['zh-CN','https://'+slug+'.forsakesoul.cc/'],['en',site+'/en/'+slug+'/']]){
      assert.equal(page.split('rel="alternate" hreflang="'+lang+'"').length,2,slug);assert(page.includes('hreflang="'+lang+'" href="'+to+'"'),slug);
    }
    for(const [from,to] of JSON.parse(short.match(/ data-sections="([^"]+)"/)[1].replaceAll('&quot;','"')))assert(short.includes(' id="'+from+'"')&&ids(zh).includes(to),slug+' '+from);
  }
});

test('A product page changes language in place and its address brings the same view back',()=>{
  const source=readFileSync('src/language.js','utf8');
  function browser({host='probelet.forsakesoul.cc',cookies=true,storage=true,cookie='',saved=null}={}){
    const jar={cookie,saved,writes:0};
    return Object.assign(jar,{open(address){
      const url=new URL(address,'https://'+host),events={},shown=[],scrolls=[],history={state:{kept:1},replaceState(state,_,to){assert.deepEqual(state,{kept:1});url.href=new URL(to,url).href}};
      const root={lang:'zh-CN',dataset:{bilingual:''}};
      const link=language=>({dataset:{language},events:{},addEventListener(key,fn){this.events[key]=fn},focus(){page.focused=language}});
      const links=[link('en'),link('zh')],field={dataset:{both:JSON.stringify({placeholder:['搜索','Search']})},setAttribute(name,value){this[name]=value}},option={dataset:{both:JSON.stringify({text:['深色','Dark']})}};
      // The text above grows by 40 in English.
      const block={getClientRects:()=>[1],getBoundingClientRect:()=>({top:root.lang==='en'?140:100})};
      const document={documentElement:root,get cookie(){if(!cookies)throw Error('blocked');return jar.cookie},set cookie(value){if(!cookies)throw Error('blocked');jar.writes++;jar.cookie=value.split(';')[0]},
        querySelectorAll:q=>q==='a[data-language]'?links:q==='[data-both]'?[field,option]:[block],querySelector:()=>null,
        addEventListener:(key,fn)=>events[key]=fn,dispatchEvent:event=>shown.push([event.type,root.lang])};
      runInNewContext(source,{document,history,innerHeight:1000,scrollY:500,scrollBy:to=>scrolls.push(to.top),Event:class{constructor(type){this.type=type}},addEventListener:(key,fn)=>events[key]=fn,
        location:{get hostname(){return url.hostname},get search(){return url.search},get hash(){return url.hash},get pathname(){return url.pathname},replace(){assert.fail('left the page')}},
        localStorage:{getItem(){if(!storage)throw Error('blocked');return jar.saved},setItem(key,value){if(!storage)throw Error('blocked');jar.saved=value}}});
      const early=root.lang;events.DOMContentLoaded();
      const page={early,root,links,field,option,shown,scrolls,get at(){return url.pathname+url.search+url.hash},
        press(language,extra={},type='click'){const event={type,button:0,preventDefault(){this.stopped=true},...extra};links.find(x=>x.dataset.language===language).events[type](event);return event},
        go(hash){url.hash=hash;events.hashchange()}};
      return page;
    }});
  }
  // An address that names a language wins over the saved one and saves nothing.
  for(const [at,saved,want] of [['/',null,'zh-CN'],['/','en','en'],['/','fr','zh-CN'],['/#en',null,'en'],['/#en','zh','en'],['/#zh','en','zh-CN'],['/#film-en',null,'en'],['/#try-zh','en','zh-CN'],['/?lang=en',null,'en'],['/?lang=zh','en','zh-CN'],['/?lang=en#zh',null,'zh-CN'],['/?lang=fr','en','en'],['/#film','en','en'],['/#%E0%A4%A','en','en'],['/#screen','zh','zh-CN']]){
    const b=browser({saved}),page=b.open(at);
    assert.equal(page.early,want,at);assert.equal(page.root.lang,want);assert.deepEqual([b.saved,b.writes,page.at],[saved,0,at]);
    assert.deepEqual([page.field.placeholder,page.option.textContent],want==='en'?['Search','Dark']:['搜索','深色']);
  }
  // The button keeps the site, the path, the query and the section, drops the old marks, and leaves the reader in the same place.
  for(const [at,after] of [['/',''],['/?from=a%20b&&c#try','?from=a%20b&&c#try'],['/#zh',''],['/#film-zh','#film'],['/?lang=zh&x=1#film','?x=1#film'],['/?xlang=zh&lang=zhx','?xlang=zh&lang=zhx']]){
    const b=browser(),page=b.open(at);assert(page.press('en').stopped);
    assert.deepEqual([page.at,page.root.lang,b.saved,b.writes,page.focused],['/'+after,'en','en',1,'zh'],at);
    assert.deepEqual([page.shown,page.scrolls,page.field.placeholder],[[['languageshown','en']],[40],'Search']);
    assert.equal(b.open(page.at).root.lang,'en');page.press('zh');assert.deepEqual([page.at,page.root.lang,b.saved,page.scrolls[1]],['/'+after,'zh-CN','zh',-40]);
    // The other product sites follow the choice.
    assert.equal(b.open('https://nakama.forsakesoul.cc/').root.lang,'zh-CN');
  }
  // Where nothing can be saved, the address carries the choice, also through section links and reloads.
  let b=browser({cookies:false,storage:false}),page=b.open('/?a=1#try');page.press('en');assert.equal(page.at,'/?a=1&lang=en#try');assert.equal(b.open(page.at).root.lang,'en');
  page.go('#guide');assert.equal(page.at,'/?a=1&lang=en#guide');page.press('zh');assert.deepEqual([page.at,page.root.lang],['/?a=1#guide','zh-CN']);
  // A section link replaces #en in the address, yet a reload must not fall back to Chinese.
  for(const [saved,from,at] of [[null,'/#en','/?lang=en#try'],['en','/#zh','/?lang=zh#try'],['en','/#en','/#try'],['zh','/?lang=en','/?lang=en#try']]){
    b=browser({saved});page=b.open(from);const {lang}=page.root;page.go('#try');assert.deepEqual([page.at,page.root.lang,b.saved],[at,lang,saved]);assert.equal(b.open(page.at).root.lang,lang);
  }
  page=browser().open('/?lang=en#try');page.go('#zh');assert.deepEqual([page.root.lang,page.shown.length],['zh-CN',1]);page.go('#en');assert.equal(page.root.lang,'en');
  // New tabs and menus get an address that says the language. A menu alone chooses nothing.
  for(const [type,extra,saved] of [['click',{metaKey:true},'en'],['click',{shiftKey:true},'en'],['auxclick',{button:1},'en'],['contextmenu',{},null],['pointerdown',{},null],['auxclick',{button:2},null]]){
    b=browser();page=b.open('/?a=1#film-zh');assert(!page.press('en',extra,type).stopped);
    assert.deepEqual([page.root.lang,page.at,b.saved],['zh-CN','/?a=1#film-zh',saved]);
    assert.equal(page.links[0].href,type==='auxclick'&&extra.button===2?undefined:'/?a=1&lang=en#film');
  }
});

test('Search and the trial follow the language of a product page',async()=>{
  const input=new Node('input'),results=new Node(),close=new Node('button'),opener=new Node('button'),brief=new Node('input'),requests=[],copies=new Node('pre');
  const dialog=Object.assign(new Node('dialog'),{open:false,showModal(){this.open=true},close(){this.open=false},querySelector:q=>({input,div:results,button:close})[q]});
  const cards={zh:['一','二','三'],en:['One','Two','Three']};for(const lang in cards)cards[lang]=cards[lang].map(text=>Object.assign(new Node('p'),{textContent:text}));
  const document={documentElement:{lang:'zh-CN'},createElement:tag=>new Node(tag),querySelector:q=>({'#finder':dialog,'#search-open':opener,'.trial input[type=text]':brief})[q]??null,
    querySelectorAll:q=>q.startsWith('.trial-result')?cards[q.match(/data-lang=(\w+)/)[1]]:q.includes('.trial pre')?[copies]:[]};
  const pending=[];
  run(document,{location:{hash:''},fetch:url=>{requests.push(url);return new Promise(done=>pending.push(rows=>done({ok:true,json:async()=>rows})))}});
  const turn=lang=>{document.documentElement.lang=lang;document.tell('languageshown')},settle=()=>new Promise(setImmediate);
  brief.value='RSS';brief.oninput();
  assert.match(cards.zh[1].textContent,/^RSS · 实现/);assert.match(cards.en[1].textContent,/^RSS · Build/);
  const [copy,code,note]=copies.previous.children;
  assert.deepEqual([code,copy.attrs['aria-label'],note.textContent],[copies,'复制代码','']);
  opener.onclick();dialog.close();turn('en');
  assert.equal(copy.attrs['aria-label'],'Copy code');assert.match(cards.en[2].textContent,/^RSS · Review/);
  opener.onclick();assert.deepEqual(requests,['/search.json','/search.en.json']);
  // The Chinese answer arrives late and is not shown to an English reader.
  pending[1]([['Palmhelm','/en/palmhelm/','iPhone','Tool','Palmhelm']]);await settle();pending[0]([['中文','/lab/','iPhone']]);await settle();
  input.value='iphone';input.oninput({});assert.deepEqual(results.children.map(x=>x.href),['/en/palmhelm/']);assert.equal(results.previous.textContent,'1 result');
  dialog.close();turn('zh-CN');opener.onclick();assert.equal(requests[2],'/search.json');
  brief.value='';brief.oninput();assert.deepEqual([cards.zh[0].textContent,cards.en[0].textContent],['一','One']);
});

test('A code block is copied as written, and the icon says how it went',async()=>{
  const command='npx skills add forsakesoul/awesome-skills --skill video-compress\n  --yes';
  const pre=Object.assign(new Node('pre'),{textContent:command}),written=[],timers=[];
  let refuse=false;
  const document={documentElement:{lang:'zh-CN'},createElement:tag=>new Node(tag),querySelector:()=>null,querySelectorAll:q=>q.includes('.trial pre')?[pre]:[]};
  run(document,{navigator:{userAgent:'',clipboard:{writeText:async text=>{if(refuse)throw Error();written.push(text)}}},setTimeout:fn=>timers.push(fn),clearTimeout:()=>{}});
  const box=pre.previous,[button,,note]=box.children,icon=button.innerHTML;
  assert.deepEqual([button.tag,button.textContent,button.attrs['aria-label'],note.attrs.role,pre.textContent],['button','','复制代码','status',command]);
  await button.onclick();
  assert.deepEqual([written,box.dataset.state,note.textContent],[[command],'done','已复制']);assert.notEqual(button.innerHTML,icon);
  document.documentElement.lang='en';document.tell('languageshown');
  assert.deepEqual([button.attrs['aria-label'],note.textContent,box.dataset.state],['Copy code','Copied','done']);
  timers.at(-1)();assert.deepEqual([box.dataset.state,note.textContent,button.innerHTML],['copy','',icon]);
  refuse=true;await button.onclick();
  assert.equal(box.dataset.state,'failed');assert.match(note.textContent,/by hand/);assert.notEqual(button.innerHTML,icon);assert.equal(written.length,1);
  // One script owns the buttons, so a page that loads both does not get two.
  assert.doesNotMatch(readFileSync('src/reader.js','utf8'),/copy-code/);
});

test('Every tilt class a page uses exists, since the policy forbids inline angles', () => {
  const css=readFileSync('src/style.css','utf8');
  const used=new Set(pages.flatMap(file=>read(file).match(/(?<=class="[^"]*\b)r-[np]\d+\b/g)??[]));
  assert(used.size>5);
  for(const name of used)assert(css.includes('.'+name+'{'),name);
});

// Where titles of posts and what the sync brings in from the product repositories are rendered. Words elsewhere are the site's own.
// A path is each element as tag.class joined by ">"; "[topic]" marks a category chip that carries a post's tag.
const writtenSlot=new RegExp('(?:^|>)(?:'+[
  'ul\\.posts>li>a>div>h2','div\\.desk>article\\.art\\.sheet\\.prose>h1','div\\.chips>button\\[topic\\]', // posts
  'details\\.change>div','article\\.art\\.sheet\\.handbook>div\\.body', // release notes and guides
  'div\\.skills>article>h3','article\\.prose\\.handbook>section>h2','div\\.tag\\.kraft>b', // skill names and versions
].join('|')+')$');
// The hand-drawn face is a subset. Which text is set in it is read off the style sheet.
function handRuns(html,css){
  const rules=[];
  for(const [,selectors,body] of css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{};]+)\{([^{}]*)\}/g)){
    const face=[...body.matchAll(/(?:^|;)\s*font(?:-family)?:[^;]*var\(--(hand|text|mono)\)/g)].at(-1)?.[1];
    if(!face)continue;
    // Only descendant selectors set a face here. States and pseudo-elements hold no page text.
    for(const selector of selectors.split(',').map(x=>x.trim()).filter(x=>x&&!/[:>+~]/.test(x))){
      const parts=selector.split(/\s+/).map(part=>({tag:/^[a-z][a-z0-9]*/i.exec(part)?.[0],id:/#([\w-]+)/.exec(part)?.[1],classes:[...part.matchAll(/\.([\w-]+)/g)].map(x=>x[1])}));
      const weight=parts.reduce((n,p)=>n+(p.id?10000:0)+p.classes.length*100+(p.tag?1:0),0);
      rules.push({parts,weight,hand:face==='hand'});
    }
  }
  rules.sort((a,b)=>a.weight-b.weight);
  const fits=(p,e)=>(!p.tag||p.tag===e.tag)&&(!p.id||p.id===e.id)&&p.classes.every(c=>e.classes.includes(c));
  const matches=({parts},path)=>{
    let at=path.length-1;
    if(!fits(parts.at(-1),path[at]))return false;
    for(let k=parts.length-2;k>=0;k--){do at--;while(at>=0&&!fits(parts[k],path[at]));if(at<0)return false}
    return true;
  };
  const decode=s=>s.replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,n)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[n]);
  const runs=[],stack=[];
  for(const [,close,tag,attrs,self,text] of html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g,'').matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g)){
    if(text!==undefined){ if(stack.at(-1)?.hand&&text.trim())runs.push({text:decode(text).trim(),written:stack.at(-1).written}); continue }
    if(close){ const i=stack.findLastIndex(x=>x.tag===tag); if(i>=0)stack.length=i; continue }
    if(self||/^(?:img|input|meta|link|br|hr|wbr)$/.test(tag))continue;
    const element={tag,id:/\sid="([^"]*)"/.exec(attrs)?.[1],classes:(/\sclass="([^"]*)"/.exec(attrs)?.[1]??'').split(' ')};
    element.name=tag+element.classes.filter(Boolean).map(c=>'.'+c).join('')+(/\sdata-topic="[^"]+"/.test(attrs)?'[topic]':'');
    stack.push(element);
    // Inline markup stays part of the written words around it; a control put among them is the site's.
    element.written=writtenSlot.test(stack.map(x=>x.name).join('>'))||!/^(?:button|input|label|select|summary|nav)$/.test(tag)&&!!stack.at(-2)?.written;
    element.hand=rules.findLast(rule=>matches(rule,stack))?.hand??stack.at(-2)?.hand??false;
  }
  return runs;
}
// A missing character in the words of the site itself fails. In written or synced words it falls back to a system face.
function lacking(runs,subset){
  const site=new Set(),content=new Set();
  for(const {text,written} of runs)for(const c of text)if(!/\s/.test(c)&&!subset.has(c))(written?content:site).add(c);
  return {site:[...site].join(''),content:[...content].join('')};
}

test('Every character of the site’s own words set in the hand-drawn face is in its subset', t => {
  const css=readFileSync('src/style.css','utf8');
  const runs=pages.flatMap(file=>handRuns(read(file),css));
  const {site,content}=lacking(runs,new Set(readFileSync('public/fonts/site-hand.txt','utf8')));
  assert.equal(site,'','Add these to public/fonts/site-hand.txt and cut the font again, see public/fonts/README.md: '+site);
  if(content)t.diagnostic('Titles or synced words show these in a system face: '+content);
  assert(new Set(runs.map(run=>run.text).join('')).size>200);
  for(const name of ['site-hand.woff2','Yozai-OFL.txt'])assert(existsSync(join('dist/fonts',name)),name);
});

test('The glyph check follows the style sheet', () => {
  const css=readFileSync('src/style.css','utf8');
  const runs=handRuns('<header><nav><a>固定</a></nav></header><article class="art"><h1>新标题</h1><h2>正文小节<button class="copy-section">复制</button></h2><p>正文</p><div id="talk"><h2>评论</h2></div></article><aside class="more"><h2>继续</h2></aside>',css);
  assert.deepEqual(runs.map(run=>run.text),['固定','新标题','评论','继续']);
  assert.deepEqual(lacking(runs,new Set('定新评论继续')),{site:'固标题',content:''});
});

test('Where a word is rendered decides whether a missing character fails', () => {
  const css=readFileSync('src/style.css','utf8');
  const gaps=(html,have)=>lacking(handRuns(html,css),new Set(have));
  const post=title=>'<div class="desk"><article class="art sheet prose"><h1>'+title+'</h1><aside class="more"><h2>继续</h2></aside></article></div>';
  // The same words in the navigation and in a title: the navigation still fails.
  assert.deepEqual(gaps('<header><nav><a>下载</a></nav></header>'+post('下载'),'下继续'),{site:'载',content:'载'});
  assert.deepEqual(gaps(post('下载'),'下继续'),{site:'',content:'载'});
  // Inline markup inside a written title or a synced note does not turn it into the site's words.
  assert.deepEqual(gaps(post('关于 <code>foo</code> 的<em>蠿</em>'),'关于的fo继续'),{site:'',content:'蠿'});
  assert.deepEqual(gaps('<div class="art"><details class="change"><summary><h1>固</h1></summary><div><h1>新 <a>蠿</a></h1><button><h1>钮</h1></button></div></details></div>',''),{site:'固钮',content:'新蠿'});
  // Fixed headings that share a page or a shape with written ones still fail.
  assert.deepEqual(gaps('<div class="desk solo"><article class="art sheet prose"><h1>室</h1></article></div><div class="desk"><article class="art sheet prose"><aside class="more"><h2>续</h2></aside></article></div>',''),{site:'室续',content:''});
  const chips=gaps('<div class="art"><div class="chips"><button data-topic="">全</button><button data-topic="网">网</button></div></div>','');
  assert.equal(chips.site,'全');
});

test('The three text sizes reach the text, and product trials draw one box for each choice', () => {
  const css=readFileSync('src/style.css','utf8');
  assert(css.includes('--read:17px'));
  assert.match(css,/\.art\{font-size:var\(--read\)/);
  for(const [value,size] of [['small',16],['large',20]])assert(css.includes(':root:has([name=reading-size][value='+value+']:checked){--read:'+size+'px}'),value);
  for(const file of ['blog/skills/index.html','docs/index.html','docs/nakama/guide/index.html','privacy/index.html'])assert.match(read(file),/class="[^"]*\bart\b[\s\S]*name="reading-size"/,file);
  assert.doesNotMatch(css,/\.opts span\b/);
});

test('Text inside guides and release notes keeps its spacing and numbers, and the contents stay as they were', () => {
  const css=readFileSync('src/style.css','utf8');
  assert.match(css,/\.art :where\(\.body,\.change>div\) \*\+:where\(p,ul,ol,pre,table,blockquote,details,figure,\.code-box\)\{margin-top:/);
  assert.match(css,/\.art :where\(\.body,\.change\) ol\{[^}]*list-style:decimal/);
  assert.match(read('docs/nakama/guide/index.html'),/<\/details>\s*<div class="body">/);
  // Related posts alone take the rule and space above them, not the installers folded under a product.
  assert.doesNotMatch(css,/(?:^|\})\s*\.more(?:\{| h2)/m);assert(css.includes('aside.more{'));
});
