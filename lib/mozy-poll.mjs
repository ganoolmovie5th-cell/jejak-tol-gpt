// Wake immediately after a suspended tab or an offline connection returns.
export function waitForMozyPoll(ms,signal,doc=globalThis.document,win=globalThis.window){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(signal.reason||new DOMException('Dibatalkan','AbortError'));return;}
  let timer;
  const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);doc?.removeEventListener('visibilitychange',visible);win?.removeEventListener('online',done);};
  const done=()=>{cleanup();resolve();};
  const visible=()=>{if(doc.visibilityState==='visible')done();};
  const abort=()=>{cleanup();reject(signal.reason||new DOMException('Dibatalkan','AbortError'));};
  timer=setTimeout(done,ms);signal?.addEventListener('abort',abort,{once:true});doc?.addEventListener('visibilitychange',visible);win?.addEventListener('online',done);
 });
}
