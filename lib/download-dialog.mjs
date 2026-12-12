export function downloadMessage(state,format){
 const name=format==='xlsx'?'Excel':format.toUpperCase();
 if(state==='loading')return {title:`Menyiapkan ${name}`,message:'Struk pilihan Anda sedang disusun. Mohon tunggu sebentar.',button:'Sembunyikan'};
 if(state==='success')return {title:'File siap diunduh',message:`File ${name} sudah dikirim ke browser. Periksa daftar unduhan untuk membukanya.`,button:'Selesai'};
 return {title:'Unduhan belum berhasil',message:'File belum dapat disiapkan. Tutup popup, lalu coba unduh kembali.',button:'Tutup'};
}
export function setupDownloadDialog(){
 const dialog=document.createElement('dialog');dialog.id='download-status-dialog';dialog.className='status-dialog';dialog.setAttribute('aria-labelledby','download-status-title');
 dialog.innerHTML='<span class="status-eyebrow">UNDUH STRUK</span><div class="download-state-icon" aria-hidden="true"></div><h2 id="download-status-title" tabindex="-1"></h2><p id="download-status-message" role="status" aria-live="polite"></p><p class="download-file-summary"></p><div class="jlb-loading-track" aria-hidden="true"><span></span></div><p class="download-error-detail" hidden></p><div class="status-dialog-actions"><button type="button" class="primary"></button></div>';
 document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();
 return {set(state,{format,count,error}={}){const copy=downloadMessage(state,format);dialog.dataset.state=state;dialog.querySelector('h2').textContent=copy.title;dialog.querySelector('#download-status-message').textContent=copy.message;dialog.querySelector('button').textContent=copy.button;dialog.querySelector('.download-file-summary').textContent=`${count} struk dipilih · ${format==='xlsx'?'Excel':format.toUpperCase()}`;dialog.querySelector('.download-state-icon').textContent=state==='success'?'✓':state==='error'?'!':'…';const detail=dialog.querySelector('.download-error-detail');detail.hidden=state!=='error'||!error;detail.textContent=error||'';if(!dialog.open)dialog.showModal();dialog.querySelector('h2').focus();}};
}
