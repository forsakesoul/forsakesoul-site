import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker, {span} from './media-worker.mjs';

test('Range boundaries, suffix and invalid ranges',()=>{
  assert.deepEqual(span('bytes=0-0',10),{offset:0,length:1});
  assert.deepEqual(span('bytes=7-',10),{offset:7,length:3});
  assert.deepEqual(span('bytes=-3',10),{offset:7,length:3});
  assert.deepEqual(span('bytes=8-30',10),{offset:8,length:2});
  for(const range of ['bytes=-0','bytes=-','bytes=10-','bytes=2-1','bytes=1-2,3-4'])
    assert.equal(span(range,10),null);
});

test('Reject abusive requests before touching storage',async()=>{
  const limit={limit:async()=>({success:false})};
  const invoke=(url,headers={},method='GET')=>worker.fetch(new Request('https://forsakesoul.cc/'+url,{
    method, headers:{'CF-Connecting-IP':'192.0.2.1',...headers}
  }),{MEDIA_LIMIT:limit,DOWNLOAD_LIMIT:limit});
  assert.equal((await invoke('films/x.mp4?1')).status,403);
  assert.equal((await invoke('films/x.mp4',{Referer:'https://forsakesoul.cc.example.org/'})).status,403);
  assert.equal((await invoke('films/x.mp4',{},'PUT')).status,405);
  assert.equal((await invoke('active.json')).status,404);
  assert.equal((await invoke('films/x.mp4')).status,429);
  assert.equal((await invoke('downloads/files/x.zip')).status,429);
});
