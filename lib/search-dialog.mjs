export function searchProgress(completed,total){
 const done=Math.max(0,Math.min(completed,total));
 return {percent:total>0?Math.floor(done/total*100):0,label:`${done} dari ${total} tahap diperiksa`};
}
export function setupSearchDialog(){
 const progress=document.getElementById('search-progress');
 const dialog=document.createElement('dialog');dialog.id='search-status-dialog';dialog.className='status-dialog';dialog.setAttribute('aria-labelledby','search-status-title');
 dialog.innerHTML='<div class="status-dialog-heading"><span class="kicker">PENCARIAN STRUK</span><h2 id="search-status-title">Mengambil data dari operator</h2><p>Mohon tunggu. Hasil akan muncul setelah data diterima.</p></div><div class="search-percent" id="search-percent">0%</div><div id="search-status-content"></div><p class="status-explanation">Persentase berdasarkan tahap yang selesai diperiksa, bukan jumlah struk. Satu tahap dapat membutuhkan beberapa menit.</p><button type="button" class="primary" id="search-status-close">Lihat hasil sementara</button>';
 const reopen=document.createElement('button');reopen.type='button';reopen.className='secondary search-status-reopen';reopen.textContent='Lihat status pencarian';progress.before(reopen);dialog.querySelector('#search-status-content').append(progress);document.body.append(dialog);
 reopen.onclick=()=>dialog.showModal();dialog.querySelector('#search-status-close').onclick=()=>dialog.close();
 return {
  start(){document.getElementById('stop-search').hidden=false;dialog.querySelector('h2').textContent='Mengambil data dari operator';dialog.querySelector('.status-dialog-heading p').textContent='Mohon tunggu. Hasil akan muncul setelah data diterima.';dialog.querySelector('#search-status-close').textContent='Lihat hasil sementara';reopen.hidden=false;if(!dialog.open)dialog.showModal();},
  update(completed,total){const state=searchProgress(completed,total);dialog.querySelector('#search-percent').textContent=state.percent+'%';document.getElementById('progress-label').textContent=state.label;},
  finish({cancelled,incomplete,partial,count}){document.getElementById('stop-search').hidden=true;dialog.querySelector('h2').textContent=cancelled?'Pencarian dihentikan':incomplete?'Pencarian belum selesai':partial?'Selesai, sebagian sumber belum tersedia':'Pencarian selesai';dialog.querySelector('.status-dialog-heading p').textContent=`${count} transaksi diterima sebelum filter hari. ${partial||incomplete?'Periksa status operator pada hasil pencarian.':'Buka hasil untuk melihat struk sesuai filter Anda.'}`;dialog.querySelector('#search-status-close').textContent='Lihat hasil pencarian';},
  clear(){dialog.close();reopen.hidden=true;}
 };
}
