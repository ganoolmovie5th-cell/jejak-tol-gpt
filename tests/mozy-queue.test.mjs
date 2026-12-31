import test from 'node:test';import assert from 'node:assert/strict';import{createMozyQueue}from'../lib/mozy-queue.mjs';
test('queue resumes matching request and loads private images without token URLs',async()=>{const calls=[],revoked=[];const queue=createMozyQueue({base:'https://api.example/pilot',token:'private',createURL:()=> 'blob:original',revokeURL:u=>revoked.push(u),fetcher:async(url,options)=>{calls.push([url,options]);if(url.endsWith('/files/f'))return new Response(new Blob(['image'],{type:'image/jpeg'}));return Response.json(url.endsWith('/jobs')?{job:{id:'j'}}:{cardRef:'owned-card',id:'j',status:'completed',start:'2026-12-02',end:'2026-12-02',receipts:[{id:'f',date:'2026-12-02',time:'08:42',fare:17000,gate:'CILANDAK',number:'1'}]});}});const result=await queue.search({card:'1234567890123456',start:'2026-12-02',end:'2026-12-02'});assert.equal(result.transactions[0].originalReceiptUrl,'blob:original');assert(calls.every(([url,o])=>!url.includes('private')&&o.headers.Authorization==='Bearer private'&&(url.endsWith('/verify-card')?o.method==='POST':o.method==='GET')));queue.clear();assert.deepEqual(revoked,['blob:original']);});
test('failed authenticated image fetch releases partial image URLs',async()=>{let n=0;const revoked=[];const queue=createMozyQueue({base:'https://api.example',token:'private',createURL:()=> 'blob:one',revokeURL:u=>revoked.push(u),fetcher:async url=>{if(url.includes('/files/'))return ++n===1?new Response('image',{headers:{'content-type':'image/jpeg'}}):new Response('',{status:401});return Response.json(url.endsWith('/jobs')?{job:{id:'j'}}:{cardRef:'owned-card',id:'j',status:'completed',start:'s',end:'e',receipts:[{id:'1'},{id:'2'}]});}});await assert.rejects(queue.search({card:'test',start:'s',end:'e'}),/kedaluwarsa/);assert.deepEqual(revoked,['blob:one']);});
test('pending worker stops with actionable message and preserves existing job',async()=>{let time=0,posts=0;const statuses=[];const queue=createMozyQueue({base:'https://api.example',token:'private',now:()=>time,delay:async()=>{time+=30000},fetcher:async(url,o)=>{if(o.method==='POST')posts++;return Response.json(url.endsWith('/jobs')?{job:{id:'j'}}:{cardRef:'owned-card',id:'j',status:'pending',start:'s',end:'e'});}});await assert.rejects(queue.search({card:'test',start:'s',end:'e'},{onStatus:s=>statuses.push(s)}),/mungkin sedang offline/);assert.equal(posts,1);assert(statuses[0].includes('0:00'));});
test('poll retries transient failure and resumes the same job',async()=>{let gets=0;const statuses=[];const queue=createMozyQueue({base:'https://api.example',token:'private',delay:async()=>{},fetcher:async url=>{if(url.endsWith('/jobs'))return Response.json({job:{id:'j'}});if(url.endsWith('/jobs/j')){gets++;if(gets===2)throw TypeError('Failed to fetch');return Response.json({cardRef:'owned-card',id:'j',status:gets>=3?'completed':'processing',start:'s',end:'e',receipts:[]});}return Response.json({ok:true,cardRef:'owned-card'});}});const r=await queue.search({card:'test',start:'s',end:'e'},{onStatus:s=>statuses.push(s)});assert.equal(r.transactions.length,0);assert(statuses.some(s=>s.includes('Menghubungkan kembali')));});
test('rechecks server completion before declaring a suspended pending request offline',async()=>{
 let time=0,reads=0;const statuses=[];
 const queue=createMozyQueue({base:'https://api.example',token:'private',now:()=>time,delay:async()=>{time+=100000;},fetcher:async url=>{
  if(url.endsWith('/verify-card'))return Response.json({ok:true,cardRef:'owned-card'});if(url.endsWith('/jobs'))return Response.json({job:{id:'j'}});
  reads++;return Response.json({cardRef:'owned-card',id:'j',status:reads>=3?'completed':'pending',start:'s',end:'e',receipts:[]});
 }});
 const result=await queue.search({card:'test',start:'s',end:'e'},{onStatus:s=>statuses.push(s)});
 assert.equal(reads,3);assert.equal(result.transactions.length,0);assert(statuses.some(s=>s.includes('Data MOZY sudah diterima')));
});
test('different authorized card with identical dates creates its own request',async()=>{
 const posts=[];
 const queue=createMozyQueue({base:'https://api.example',token:'private',fetcher:async(url,options)=>{
  if(url.endsWith('/verify-card'))return Response.json({ok:true,cardRef:'second-card'});
  if(url.endsWith('/jobs/old'))return Response.json({id:'old',cardRef:'first-card',status:'completed',start:'s',end:'e',receipts:[{id:'wrong-card'}]});
  if(options.method==='POST'){posts.push(JSON.parse(options.body));return Response.json({id:'new',cardRef:'second-card',status:'completed',receipts:[]});}
  return Response.json({job:{id:'old'}});
 }});
 const result=await queue.search({card:'2222222222222222',start:'s',end:'e'});
 assert.deepEqual(posts,[{start:'s',end:'e',consent:true,cardRef:'second-card'}]);assert.deepEqual(result.transactions,[]);
});
test('missing verified card identity cannot create or reuse a job',async()=>{
 let requests=0;const queue=createMozyQueue({base:'https://api.example',token:'private',fetcher:async()=>{requests++;return Response.json({ok:true,cardRef:null});}});
 await assert.rejects(queue.search({card:'test',start:'s',end:'e'}),/diverifikasi/);assert.equal(requests,1);
});

test('legacy single-card production verification resumes its existing job',async()=>{
 let posts=0;const queue=createMozyQueue({base:'https://api.example',token:'private',fetcher:async(url,o)=>{
  if(url.endsWith('/verify-card'))return Response.json({ok:true});
  if(o.method==='POST'){posts++;throw Error('Must resume');}
  return Response.json(url.endsWith('/jobs')?{job:{id:'old'}}:{id:'old',status:'completed',start:'s',end:'e',receipts:[]});
 }});const result=await queue.search({card:'owned',start:'s',end:'e'});assert.equal(posts,0);assert.deepEqual(result.transactions,[]);
});
test('legacy create request excludes unsupported cardRef and respects denied verification',async()=>{
 let body;const queue=createMozyQueue({base:'https://api.example',token:'private',fetcher:async(url,o)=>{
  if(url.endsWith('/verify-card'))return Response.json({ok:true});
  if(o.method==='POST'){body=JSON.parse(o.body);return Response.json({id:'new',status:'completed',receipts:[]});}
  return Response.json({job:null});
 }});await queue.search({card:'owned',start:'s',end:'e'});assert.deepEqual(body,{start:'s',end:'e',consent:true});
 const denied=createMozyQueue({base:'https://api.example',token:'private',fetcher:async()=>Response.json({ok:false})});
 await assert.rejects(denied.search({card:'other',start:'s',end:'e'}),/diverifikasi/);
});
