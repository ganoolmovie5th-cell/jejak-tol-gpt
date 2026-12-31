import {waitForMozyPoll} from './mozy-poll.mjs';
// Private pilot: credentials are provided by the owner, never bundled or put in URLs.
export function createMozyQueue({base,token,fetcher=fetch,delay=waitForMozyPoll,createURL=URL.createObjectURL,revokeURL=URL.revokeObjectURL,now=Date.now,requestTimeout=20000}){
 const urls=new Set();
 async function request(path,{body,signal,binary=false}={}){
  const timeout=AbortSignal.timeout(requestTimeout);
  const requestSignal=signal?AbortSignal.any([signal,timeout]):timeout;
  const response=await fetcher(base+path,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:requestSignal,credentials:'omit',cache:'no-store',redirect:'error'});
  if(!response.ok)throw Object.assign(Error(response.status===401?'Akses MOZY tidak valid atau kedaluwarsa.':`MOZY merespons HTTP ${response.status}.`),{status:response.status});
  return binary?response.blob():response.json();
 }
 return {clear(){for(const url of urls)revokeURL(url);urls.clear();},async search({card,start,end},{signal,onStatus=()=>{}}={}){
  const created=[];
  try{
   const verified=await request('/verify-card',{body:{card},signal});
   const cardRef=verified.cardRef;
   // Legacy production grants authorize exactly one card and return only {ok:true}.
   const legacy=verified.ok===true&&!Object.hasOwn(verified,'cardRef');
   if(!legacy&&(typeof cardRef!=='string'||!cardRef))throw Error('Identitas kartu MOZY belum dapat diverifikasi.');
   let job;
   const latest=await request('/jobs',{signal});
   if(latest.job){const previous=await request('/jobs/'+latest.job.id,{signal});if((legacy?!Object.hasOwn(previous,'cardRef'):previous.cardRef===cardRef)&&previous.start===start&&previous.end===end&&['pending','processing','completed'].includes(previous.status))job=previous;}
   if(!job)job=await request('/jobs',{body:{start,end,consent:true,...(!legacy?{cardRef}:{})},signal});
   const started=now(),deadline=started+15*60000;let networkFailures=0;
   while(job.status!=='completed'){
    if(job.status==='failed')throw Error('Struk belum berhasil diambil. Coba kembali dengan periode yang sama.');

    const seconds=Math.floor((now()-started)/1000),elapsed=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
    if(now()>deadline||(job.status==='pending'&&seconds>=90)){
     // Always reconcile server state before timing out a stale browser state.
     job=await request('/jobs/'+job.id,{signal});
     if(job.status==='completed')break;
     if(job.status==='failed')throw Error('Struk belum berhasil diambil. Coba kembali dengan periode yang sama.');
     if(now()>deadline)throw Error('Worker belum selesai. Cari kembali dengan periode sama untuk melanjutkan.');
     if(job.status==='pending')throw Error('MOZY belum mulai memproses. Perangkat pengambil data mungkin sedang offline. Coba lagi dengan periode yang sama; permintaan tetap tersimpan.');
    }
    onStatus(job.status==='pending'?`Menunggu giliran MOZY · ${elapsed}`:`MOZY sedang menyiapkan struk · ${elapsed}. Filter hari diterapkan setelah data diterima.`);
    await delay(3000,signal);
    try{job=await request('/jobs/'+job.id,{signal});networkFailures=0;}catch(error){
     if(signal?.aborted)throw error;
     if(error.status&&error.status<500)throw error;
     if(++networkFailures>=3)throw Error('Koneksi MOZY terputus. Cari kembali dengan periode yang sama untuk mengambil hasil tanpa mengulang permintaan.');
     onStatus('Koneksi terputus sementara. Menghubungkan kembali ke MOZY…');
     await delay(3000,signal);
    }
   }
   const transactions=[];
   onStatus(`Data MOZY sudah diterima. Memuat struk 0 dari ${job.receipts.length}…`);
   for(const r of job.receipts){
    signal?.throwIfAborted();
    const blob=await request(`/jobs/${job.id}/files/${r.id}`,{signal,binary:true});
    if(blob.type!=='image/jpeg')throw Error('Format struk MOZY tidak valid.');
    const url=createURL(blob);created.push(url);urls.add(url);
    onStatus(`Memuat struk MOZY ${transactions.length+1} dari ${job.receipts.length}…`);
    transactions.push({id:'mozy-'+r.id,source:'mozy',operator:'mozy',company:'Hutama Karya',road:'',card,dateTime:r.date+'T'+r.time+':00',exit:r.gate,entry:'',bank:'',vehicleClass:'',fare:r.fare,balance:null,receiptNo:r.number,originalReceiptUrl:url});
   }
   return {transactions,sources:[{source:'mozy',name:'MOZY by HK',status:'success',count:transactions.length}]};
  }catch(error){for(const url of created){revokeURL(url);urls.delete(url);}if(error.name==='TimeoutError')throw Error('Koneksi MOZY terlalu lama. Coba kembali dengan periode yang sama.');throw error;}
 }};
}
