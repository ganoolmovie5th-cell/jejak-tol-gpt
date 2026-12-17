export function searchProgress(completed,total){
 const done=Math.max(0,Math.min(completed,total));
 return {percent:total>0?Math.floor(done/total*100):0,label:`${done} dari ${total} tahap diperiksa`};
}
export function setupSearchDialog(){
 const progress=document.getElementById('search-progress');
 const dialog=document.createElement('dialog');dialog.id='search-status-dialog';dialog.className='status-dialog';dialog.setAttribute('aria-labelledby','search-status-title');
 dialog.innerHTML='<div class="status-dialog-heading"><span class="status-eyebrow"><span class="status-dot" aria-hidden="true"></span>PENCARIAN STRUK</span><h2 id="search-status-title" tabindex="-1">Sedang mencari struk</h2><p>Kami sedang memeriksa operator yang Anda pilih.</p></div><div class="search-progress-card"><div class="search-progress-heading"><span>Progres pencarian</span><strong id="search-percent">0%</strong></div><div id="search-status-content"></div></div><p class="status-explanation">Progres mengikuti tahap pemeriksaan. Waktu tunggu tiap operator dapat berbeda.</p><div class="search-dialog-actions"><button type="button" class="primary" id="search-status-close">Lihat hasil sementara</button></div>';
 const reopen=document.createElement('button');reopen.type='button';reopen.className='secondary search-status-reopen';reopen.textContent='Lihat status pencarian';progress.before(reopen);dialog.querySelector('#search-status-content').append(progress);document.body.append(dialog);dialog.querySelector('.search-dialog-actions').prepend(document.getElementById('stop-search'));document.getElementById('stop-search').textContent='Hentikan';
 reopen.onclick=()=>dialog.showModal();dialog.querySelector('#search-status-close').onclick=()=>dialog.close();
 return {
  start(){document.getElementById('stop-search').hidden=false;dialog.querySelector('h2').textContent='Sedang mencari struk';dialog.querySelector('.status-dialog-heading p').textContent='Kami sedang memeriksa operator yang Anda pilih.';dialog.querySelector('#search-status-close').textContent='Lihat hasil sementara';reopen.hidden=false;dialog.dataset.state='loading';if(!dialog.open)dialog.showModal();dialog.querySelector('h2').focus();},
  update(completed,total){const state=searchProgress(completed,total);dialog.querySelector('#search-percent').textContent=state.percent+'%';document.getElementById('progress-label').textContent=state.label;},
  finish({cancelled,incomplete,partial,count}){document.getElementById('stop-search').hidden=true;dialog.dataset.state=cancelled||incomplete||partial?'partial':'complete';dialog.querySelector('h2').textContent=cancelled?'Pencarian dihentikan':incomplete?'Pencarian belum selesai':partial?'Sebagian hasil sudah tersedia':'Pencarian selesai';dialog.querySelector('.status-dialog-heading p').textContent=`${count} transaksi diterima. ${partial||incomplete?'Beberapa sumber belum selesai. Lihat rinciannya di hasil pencarian.':'Hasil ditampilkan sesuai filter hari yang Anda pilih.'}`;dialog.querySelector('#search-status-close').textContent='Lihat hasil pencarian';
   if(!cancelled&&!incomplete&&!partial&&dialog.open){dialog.close();const results=document.getElementById('results');results.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});const heading=results.querySelector('h2');heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true});}
  },
  clear(){dialog.close();reopen.hidden=true;}
 };
}
