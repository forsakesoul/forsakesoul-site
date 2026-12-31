document.addEventListener('DOMContentLoaded',()=>{
  const find=selector=>document.querySelector(selector);
  const brief=find('.trial input[type=text]');
  if(brief){
    const details=[...document.querySelectorAll('.trial-result p')];
    const initial=details.map(x=>x.textContent);
    brief.oninput=()=>{
      const task=brief.value.trim();
      const flow=['明确交付范围和可验证的完成条件','实现最小可用版本并运行测试','独立复查需求、边界和回归，交还 Owner 验收'];
      details.forEach((x,i)=>x.textContent=task?task+' · '+flow[i]:initial[i]);
    };
  }
  const dialog=find('#finder');
  if(!dialog){
    addEventListener('keydown',e=>{
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();
        location.assign(find('.find-link').href);
      }
    });
  }
  if(dialog){
    const input=dialog.querySelector('input'), results=dialog.querySelector('div');
    let rows;
    function search(){
      if(!rows)return;
      const terms=input.value.toLowerCase().trim().split(/\s+/);
      results.replaceChildren();
      for(const [name,url,body] of rows){
        const text=(name+' '+body).toLowerCase();
        if(!terms.every(term=>text.includes(term)))continue;
        const link=document.createElement('a');
        link.className='row';
        link.href=url;
        link.textContent=name;
        results.append(link);
      }
      if(!results.childElementCount)results.textContent='没有找到结果，试试更短的关键词。';
    }
    input.oninput=search;
    const open=async()=>{
      dialog.showModal();
      input.focus();
      if(!rows){
        results.textContent='读取索引…';
        try {
          const response=await fetch('/search.json',{redirect:'error'});
          if(!response.ok)throw Error();
          rows=await response.json();
        }catch{results.textContent='索引暂不可用，请关闭后重试。';return}
      }
      search();
    };
    find('#search-open').hidden=false;
    find('#search-open').onclick=open;
    dialog.querySelector('button').onclick=()=>dialog.close();
    results.onclick=e=>{if(e.target.closest('a'))dialog.close()};
    addEventListener('keydown',e=>{
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();
        dialog.open?dialog.close():open();
      }
    });
    if(location.hash==='#search')open();
    addEventListener('hashchange',()=>{if(location.hash==='#search'&&!dialog.open)open()});
  }
  for(const button of document.querySelectorAll('[data-share]')){
    button.hidden=false;
    button.onclick=async()=>{
      const url=new URL(button.dataset.share,location.origin).href;
      try{
        if(navigator.share)await navigator.share({url});
        else {await navigator.clipboard.writeText(url);button.textContent='已复制下载页链接'}
      }catch(e){if(e.name!=='AbortError')button.textContent=url}
    };
  }
  const apple=find('.download a[href*="apps.apple.com"]');
  if(apple&&/iPhone|iPad/.test(navigator.userAgent)){
    apple.closest('section').querySelector('h2').after(apple);
  }
  const product=find('#release-product'),month=find('#release-month');
  if(product){
    const filter=()=>{
      let n=0;
      for(const row of document.querySelectorAll('[data-release]')){
        row.hidden=!!((product.value&&row.dataset.release!==product.value)||(month.value&&row.dataset.month!==month.value));
        if(!row.hidden)n++;
      }
      find('#release-count').textContent=n+' 条记录';
    };
    function reveal(){
      const target=document.getElementById(location.hash.slice(1));
      if(target?.closest('[data-release]')){
        product.value=month.value='';
        filter();
        const detail=target.closest('[data-release]').querySelector('details');
        detail.open=true;
        detail.scrollIntoView();
      }else filter();
    }
    product.onchange=month.onchange=filter;
    addEventListener('hashchange',reveal);
    reveal();
  }
  for(const box of document.querySelectorAll('.bench')){
    const inputs=[...box.querySelectorAll('input')],out=box.querySelector('output');
    let request=0;
    box.oninput=async()=>{
      const id=++request;
      if(box.id==='digest'){
        const file=inputs[0].files[0];
        if(!file||file.size>100*1024*1024){out.value='请选择不超过 100 MiB 的文件';return}
        try{
          const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
          const text=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
          const expected=inputs[1].value.trim().toLowerCase();
          if(id===request)out.value=text+(expected?(expected===text?' · 一致':' · 不一致'):'');
        }catch{if(id===request)out.value='无法读取文件或浏览器不支持校验'}
        return;
      }
      if(inputs.some(i=>!i.value||!i.validity.valid)){out.value='请检查输入范围';return}
      const [a,b,c]=inputs.map(i=>i.valueAsNumber);
      const result=box.id==='holding'?(b-a)*c:Math.floor(a*8000*.95/b-c);
      out.value=!Number.isFinite(result)?'请缩小数值范围':box.id==='holding'?'估算盈亏 '+result.toFixed(2):
        result>0?'建议视频码率 '+result+' kbps':'目标体积过小，请缩短时长或降低音频码率';
    };
    if(box.id!=='digest')box.oninput();
  }
  for(const pre of document.querySelectorAll('.handbook pre,.trial pre')){
    const button=document.createElement('button');
    const en=document.documentElement.lang==='en';
    button.className='copy-code';button.textContent=en?'Copy code':'复制代码';
    button.onclick=async()=>{
      try{await navigator.clipboard.writeText(pre.textContent);button.textContent=en?'Copied':'已复制'}
      catch{button.textContent=en?'Copy manually':'请手动复制'}
    };
    pre.before(button);
  }
});
