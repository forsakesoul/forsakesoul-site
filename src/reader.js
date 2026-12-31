(() => {
  const sizes = [...document.querySelectorAll('.reading-size input[name="reading-size"]')];
  if (sizes.length) {
    const key = 'forsakesoul-reading-size';
    const restore = () => {
      try {
        const value = localStorage.getItem(key);
        const selected = sizes.find(input => input.value === value);
        if (selected) selected.checked = true;
      } catch {}
    };
    restore();
    addEventListener('pageshow', restore);
    addEventListener('storage', event => { if (event.key === key) restore(); });
    for (const input of sizes) input.addEventListener('change', () => {
      if (!input.checked) return;
      try { localStorage.setItem(key, input.value); } catch {}
    });
  }
  const field = document.querySelector('#query');
  if (field) {
    const rows = [...document.querySelectorAll('[data-search]')];
    const year=document.querySelector('#year');
    const topics=[...document.querySelectorAll('[data-topic]')];
    let category='';
    const search = () => {
      const words = field.value.trim().toLowerCase().split(/\s+/);
      let count = 0;
      for (const row of rows) {
        const text = row.dataset.search.toLowerCase();
        row.hidden = !!((year?.value&&row.dataset.year!==year.value)||(category&&row.dataset.category!==category)) || !words.every(word => text.includes(word));
        if (!row.hidden) count++;
      }
      document.querySelector('#matches').textContent = count ? '共 ' + count + ' 篇' : '没有匹配的文章，试试其他关键词。';
    };
    field.addEventListener('input',search);
    year?.addEventListener('change',search);
    for(const topic of topics)topic.addEventListener('click',()=>{
      category=topic.dataset.topic;
      for(const item of topics)item.setAttribute('aria-pressed',String(item===topic));
      search();
    });
    field.closest('section').hidden = false;
    search();
  }
  const bar = document.querySelector('#reading');
  if (bar) {
    const article = document.querySelector('.prose');
    const update = () => {
      const box = article.getBoundingClientRect();
      bar.value = Math.min(1,Math.max(0,(innerHeight-box.top)/box.height));
    };
    bar.hidden = false;
    new ResizeObserver(update).observe(article);
    addEventListener('scroll',update,{passive:true});
    addEventListener('resize',update);
    update();
  }
})();

(() => {
  const panel = document.querySelector('#discussion dialog');
  if (!panel?.showModal) return;
  panel.closest('.conversation').classList.add('enhanced');
  const links = document.querySelectorAll('a[href="#discussion"]');
  const sync = () => {
    if (location.hash === '#discussion') {
      if (!panel.open) panel.showModal();
    } else if (panel.open) panel.close();
  };
  for (const link of links) {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      // Avoid fragment navigation scrolling the article under the dialog.
      history.pushState({discussion:true},'','#discussion');
      sync();
    });
  }
  panel.querySelector('button').addEventListener('click',()=>panel.close());
  panel.addEventListener('click',event=>{
    if (event.target!==panel) return;
    const rect=panel.getBoundingClientRect();
    if (event.clientX<rect.left || event.clientY<rect.top) panel.close();
  });
  panel.addEventListener('close',()=>{
    if (location.hash!=='#discussion') return;
    if (history.state?.discussion) history.back();
    else history.replaceState(history.state,'',location.pathname+location.search);
  });
  addEventListener('popstate',sync);
  addEventListener('hashchange',sync);
  addEventListener('pageshow',sync);
  sync();
})();

(() => {
  const prose=document.querySelector('article.prose');
  if(!prose)return;
  const en=document.documentElement.lang==='en';
  function copier(element,text){
    element.addEventListener('click',async()=>{
      const old=element.textContent;
      try{await navigator.clipboard.writeText(text());element.textContent=en?'Copied':'已复制'}
      catch{element.textContent=en?'Could not copy, please copy it by hand':'复制失败，请手动复制'}
      setTimeout(()=>element.textContent=old,1800);
    });
  }
  for(const button of document.querySelectorAll('[data-copy-url]'))copier(button,()=>location.origin+location.pathname);
  for(const heading of prose.querySelectorAll('h2[id],h3[id]')){
    const button=document.createElement('button');
    button.className='copy-section';button.textContent='#';
    button.setAttribute('aria-label',(en?'Copy link to section: ':'复制章节链接 ')+heading.textContent);
    copier(button,()=>location.origin+location.pathname+'#'+encodeURIComponent(heading.id));
    heading.append(button);
  }
  for(const pre of prose.querySelectorAll('pre')){
    const button=document.createElement('button');button.textContent=en?'Copy code':'复制代码';button.className='copy-code';
    copier(button,()=>pre.textContent);pre.before(button);
  }
  const toc=prose.querySelector('.contents');
  if(toc){
    const links=[...toc.querySelectorAll('a')];
    const heads=links.map(a=>document.getElementById(decodeURIComponent(a.hash.slice(1))));
    const highlight=()=>{
      let active=0;
      heads.forEach((h,i)=>{if(h&&h.getBoundingClientRect().top<innerHeight*.3)active=i});
      links.forEach((a,i)=>{if(active===i)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
    };
    if(links.length>=5&&matchMedia('(min-width:1400px)').matches)toc.open=true;
    addEventListener('scroll',highlight,{passive:true});highlight();
  }
  for(const image of prose.querySelectorAll('img')){
    if(image.closest('a,button'))continue;
    const opener=document.createElement('button');opener.className='enlarge';opener.setAttribute('aria-label',(en?'Enlarge image: ':'放大图片 ')+image.alt);
    image.before(opener);opener.append(image);
    opener.onclick=()=>{
      const dialog=document.createElement('dialog'), close=document.createElement('button');
      dialog.className='photo';close.textContent=en?'Close':'关闭';dialog.append(close,image.cloneNode());document.body.append(dialog);
      dialog.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();
    };
  }
})();
