import {abortableDelay} from './search-plan.mjs';
// Private pilot: credentials are provided by the owner, never bundled or put in URLs.
export function createMozyQueue({base,token,fetcher=fetch,delay=abortableDelay,createURL=URL.createObjectURL,revokeURL=URL.revokeObjectURL}){
 const urls=new Set();
 async function request(path,{body,signal,binary=false}={}){
  const response=await fetcher(base+path,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal,credentials:'omit',cache:'no-store',redirect:'error'});
  if(!response.ok)throw Object.assign(Error(response.status===401?'Akses MOZY tidak valid atau kedaluwarsa.':`MOZY merespons HTTP ${response.status}.`),{status:response.status});
  return binary?response.blob():response.json();
 }
 return {clear(){for(const url of urls)revokeURL(url);urls.clear();},async search({card,start,end},{signal,onStatus=()=>{}}={}){
  const created=[];
  try{
   await request('/verify-card',{body:{card},signal});
   let job;
   const latest=await request('/jobs',{signal});
   if(latest.job){const previous=await request('/jobs/'+latest.job.id,{signal});if(previous.start===start&&previous.end===end&&['pending','processing','completed'].includes(previous.status))job=previous;}
   if(!job)job=await request('/jobs',{body:{start,end,consent:true},signal});
   const deadline=Date.now()+15*60000;
   while(job.status!=='completed'){
    if(job.status==='failed')throw Error('Pengambilan MOZY gagal. Periksa worker.');
    if(Date.now()>deadline)throw Error('Worker belum selesai. Cari kembali dengan periode sama untuk melanjutkan.');
    onStatus(job.status==='pending'?'Menunggu worker MOZY…':'Mengambil struk MOZY…');
    await delay(3000,signal);job=await request('/jobs/'+job.id,{signal});
   }
   const transactions=[];
   for(const r of job.receipts){
    signal?.throwIfAborted();
    const blob=await request(`/jobs/${job.id}/files/${r.id}`,{signal,binary:true});
    if(blob.type!=='image/jpeg')throw Error('Format struk MOZY tidak valid.');
    const url=createURL(blob);created.push(url);urls.add(url);
    transactions.push({id:'mozy-'+r.id,source:'mozy',operator:'mozy',company:'Hutama Karya',road:'',card,dateTime:r.date+'T'+r.time+':00',exit:r.gate,entry:'',bank:'',vehicleClass:'',fare:r.fare,balance:null,receiptNo:r.number,originalReceiptUrl:url});
   }
   return {transactions,sources:[{source:'mozy',name:'MOZY by HK',status:'success',count:transactions.length}]};
  }catch(error){for(const url of created){revokeURL(url);urls.delete(url);}throw error;}
 }};
}
