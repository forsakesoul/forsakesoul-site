(async()=>{
  const host='https://wrtjirryskfyunscsjsh.supabase.co';
  const apikey='sb_publishable_xsxzjB7vEPjaOv-3uKCKGg_tC2sj2MI';
  const root=document.querySelector('#discussion[data-article]');
  const callback=document.querySelector('#login-result');
  const flowKey='comments:flow', sessionKey='comments:session';
  const b64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  async function request(path,data,token){
    const headers={apikey,'Content-Type':'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    const r=await fetch(host+path,{method:'POST',headers,body:JSON.stringify(data),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(12000)});
    if(!r.ok){
      const info=await r.json().catch(()=>({}));
      throw new Error(info.message==='rate_limited'?'limit':String(r.status));
    }
    return r;
  }
  if(callback){
    const code=new URLSearchParams(location.search).get('code');
    history.replaceState(null,'',location.pathname);
    try{
      const flow=JSON.parse(sessionStorage.getItem(flowKey));
      sessionStorage.removeItem(flowKey);
      if(!flow || !/^\/blog\/[a-z0-9-]+\/$/.test(flow.path) || Date.now()-flow.at>600000)throw Error();
      const back=callback.nextElementSibling;
      back.href=flow.path+'#discussion';back.textContent='返回文章重新登录';
      if(!code)throw Error();
      const r=await request('/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:flow.verifier});
      const {access_token,expires_in}=await r.json();
      if(!access_token||!Number.isFinite(expires_in))throw Error();
      sessionStorage.setItem(sessionKey,JSON.stringify({token:access_token,until:Date.now()+expires_in*1000}));
      location.replace(back.href);
    }catch{callback.textContent='登录未完成或已超时，请返回原文章重试。'}
    return;
  }
  if(!root)return;
  const $=s=>root.querySelector(s),thread=root.dataset.article;
  const status=$('[data-status]'),field=$('textarea'),send=$('[data-send]'),next=$('[data-next]'),posts=$('[data-posts]');
  const draft='comments:draft:'+thread;
  let session,page=0;
  function account(value){
    session=value;
    $('[data-account]').hidden=!value;
    $('[data-login]').hidden=!!value;
    if(!value)try{sessionStorage.removeItem(sessionKey)}catch{}
  }
  status.textContent='';
  try{
    field.value=sessionStorage.getItem(draft)||'';
    const saved=JSON.parse(sessionStorage.getItem(sessionKey));
    account(saved?.until>Date.now()?saved:null);
  }catch{account(null);status.textContent='登录需要允许本站使用会话存储。'}
  for(const b of root.querySelectorAll('[data-provider]'))b.onclick=async()=>{
    try{
      const verifier=b64(crypto.getRandomValues(new Uint8Array(48)));
      const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
      sessionStorage.setItem(draft,field.value);
      sessionStorage.setItem(flowKey,JSON.stringify({verifier,at:Date.now(),path:'/blog/'+thread+'/'}));
      const params=new URLSearchParams({provider:b.dataset.provider,redirect_to:'https://forsakesoul.cc/auth/callback/',code_challenge:challenge,code_challenge_method:'s256'});
      location.assign(host+'/auth/v1/authorize?'+params);
    }catch{status.textContent='无法启动登录，请允许会话存储后重试。'}
  };
  $('[data-exit]').onclick=async()=>{
    const token=session.token;
    account(null);field.value='';sessionStorage.removeItem(draft);
    status.textContent='已退出本页登录。';
    try{await request('/auth/v1/logout?scope=local',{},token)}catch{status.textContent='本页登录已清除，服务端退出未确认。'}
  };
  send.onclick=async()=>{
    if(!field.value.trim()){field.focus();status.textContent='请先填写评论。';return}
    send.disabled=true;field.readOnly=true;
    try{
      if(session.until<=Date.now())throw Error('401');
      await request('/rest/v1/rpc/submit_comment',{thread,message:field.value.trim()},session.token);
      field.value='';sessionStorage.removeItem(draft);status.textContent='已提交，审核通过后会显示在这里。';
    }catch(e){
      if(['401','403'].includes(e.message)){account(null);status.textContent='请重新登录后提交。'}
      else status.textContent=e.message==='limit'?'每分钟可留言一次，每天最多 10 条。':'提交未确认，已保留正文，请稍后再试。';
    }finally{send.disabled=false;field.readOnly=false}
  };
  async function load(){
    next.disabled=true;
    try{
      const rows=await (await request('/rest/v1/rpc/read_comments',{thread,page_no:page})).json();
      if(!page)posts.textContent=rows.length?'':'暂时还没有公开评论。';
      for(const row of rows.slice(0,20)){
        const item=document.createElement('blockquote'),who=document.createElement('small');
        who.textContent='读者 · '+new Date(row.created_at).toLocaleString('zh-CN');
        item.append(who,'\n'+row.body);posts.append(item);
      }
      page++;next.hidden=rows.length<=20;next.textContent='加载更多';
    }catch{next.hidden=false;next.textContent='读取评论失败，点击重试'}
    finally{next.disabled=false}
  }
  next.onclick=load;load();
})();
