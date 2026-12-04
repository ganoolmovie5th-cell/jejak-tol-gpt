import {createHmac,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export function authorizedCard(card,config){return typeof card==='string'&&/^\d{16}$/.test(card)&&createHmac('sha256',config.cardHashKey).update(card).digest('hex')===config.cards['tapcash-repsol']?.hash;}
export function mapReceipts(report,card,files){return report.receipts.map(r=>({id:'mozy-'+r.file.slice(0,-4),operator:'mozy',source:'mozy',company:'Hutama Karya',road:'',card,dateTime:r.date+'T'+r.time+':00',exit:r.gate,entry:'',bank:'BNI',vehicleClass:'',fare:r.fare,balance:null,receiptNo:r.number,originalReceiptUrl:files(r)}));}
export async function createMozyLocal(workerRoot){
 const config=JSON.parse(await readFile(resolve(workerRoot,'.private/worker-local.json'),'utf8'));
 const {collect}=await import(pathToFileURL(resolve(workerRoot,'mozy.mjs')));
 const files=new Map();let busy=false;
 return async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1:4173');const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  if(req.headers.host!=='127.0.0.1:4173'||(req.headers.origin&&req.headers.origin!=='http://127.0.0.1:4173')||req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'Akses lokal saja.'});
  if(url.pathname==='/api/mozy-local/status')return send(200,{enabled:true});
  if(url.pathname.startsWith('/api/mozy-local/files/')){const f=files.get(url.pathname);if(!f||f.until<Date.now())return send(404,{});res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(await readFile(f.path));}
  if(req.method!=='POST')return send(405,{});
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4096)return send(413,{});}
  let q;try{q=JSON.parse(raw);}catch{return send(400,{});}
  if(!authorizedCard(q?.card,config))return send(403,{error:'Uji ini hanya untuk kartu TapCash Repsol yang sudah diotorisasi.'});
  if(busy)return send(409,{error:'Worker sedang digunakan.'});
  busy=true;
  try{const {report,directory}=await collect('tapcash repsol',q.start,q.end,{cardHashKey:config.cardHashKey,expectedCardHash:config.cards['tapcash-repsol'].hash});
   for(const[key,file]of files)if(file.until<Date.now())files.delete(key);
   const transactions=mapReceipts(report,q.card,r=>{const path='/api/mozy-local/files/'+randomBytes(24).toString('hex');files.set(path,{path:resolve(directory,r.file),until:Date.now()+86400000});return path;});
   send(200,{transactions,sources:[{source:'mozy',name:'MOZY by HK',status:'success',count:transactions.length}]});
  }catch{send(200,{transactions:[],sources:[{source:'mozy',name:'MOZY by HK',status:'error',message:'Pengambilan MOZY gagal. Periksa worker lokal.',retryable:false}]});}finally{busy=false;}
 };
}
