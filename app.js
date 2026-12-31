import {operatorSelection,selectOperator} from './lib/operator-selection.mjs';
import {setupDownloadDialog} from './lib/download-dialog.mjs';
import {setupSearchDialog} from './lib/search-dialog.mjs';
import {createMozyQueue} from './lib/mozy-queue.mjs';
import {receiptDayMatches} from './lib/trip-calendar.mjs';
import {setupTripPlanner} from './lib/trip-planner.mjs';
import {fetchedTime,tariffPage} from './lib/tariff-display.mjs';
import {ARCHIVE_KEY,readArchive,saveArchive,deleteArchive,filterTransactions,summarizeTransactions} from './lib/local-archive.mjs';
import {resultColumns,resultValue} from './lib/result-columns.mjs';
import {setupDisplayPreferences} from './lib/display-preferences.mjs';
import {searchWithRetry} from './lib/search-retry.mjs';
import {saveSpreadsheet} from './lib/transaction-export.mjs';
import {readFavorites,saveFavorite,removeFavorite,clearFavorites} from './lib/favorite-cards.mjs';
import {trackEvent} from './lib/analytics.mjs';
import {detectCardBrand} from './lib/card-brand.mjs';
import {operators,operatorName} from './lib/operator-catalog.mjs';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import '@fontsource/roboto/900.css';
import {escapeHTML as e,money,dateLabel,receiptPages,savePDF} from './receipts.js';
import {ARCHIVE_START,searchWindows,mergeTransactions,abortableDelay} from './lib/search-plan.mjs';
import { inject } from '@vercel/analytics';

// Initialize Vercel Web Analytics
if(!['localhost','127.0.0.1','::1'].includes(location.hostname))inject({mode:'production',beforeSend(event){const url=new URL(event.url,location.origin);url.search='';url.hash='';return {...event,url:url.href};}});
const $=id=>document.getElementById(id);
let rows=[],statuses=[],selected=new Set(),filter='all',view=matchMedia('(max-width:700px)').matches?'card':'table',query=null,previewRows=[],controller=null,loading=false,exporting=false;
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function syncDates(){for(const id of ['start','end']){const value=$(id).value;$(id+'-display').textContent=value?value.split('-').reverse().join(' / '):'Pilih tanggal';}}
function updateCardBrand(field='card',prefix='card-brand'){const brand=detectCardBrand($(field).value);$(prefix+'-icon').innerHTML=brand?`<img src="/assets/brands/${brand.id}.svg" alt="">`:'▣';$(prefix+'-icon').classList.toggle('recognized',!!brand);$(prefix+'-status').textContent=brand?`Perkiraan jenis kartu: ${brand.name}.`:'Jenis kartu belum dikenali.';}
function period(days){$('archive-hint').hidden=true;const end=today(),start=new Date(end+'T00:00:00Z');start.setUTCDate(start.getUTCDate()-days+1);$('start').value=start.toISOString().slice(0,10);$('end').value=end;syncDates();}
period(7);$('start').max=$('end').max=today();
document.querySelectorAll('[data-days]').forEach(b=>b.onclick=()=>period(Number(b.dataset.days)));
$('all-history').onclick=()=>{$('start').value=ARCHIVE_START;$('end').value=today();$('archive-hint').hidden=false;syncDates();};
for(const id of ['start','end'])$(id).addEventListener('input',syncDates);
$('end').onchange=syncDates;
$('start').onchange=()=>{$('archive-hint').hidden=$('start').value!==ARCHIVE_START;syncDates();};
$('card').oninput=()=>{$('card').value=$('card').value.replace(/\D/g,'').slice(0,16).replace(/(.{4})(?=.)/g,'$1 ');updateCardBrand();};
$('card').addEventListener('change',()=>updateCardBrand());
window.addEventListener('pageshow',()=>{updateCardBrand();syncDates();});
let favoriteCards=[];
function renderFavorites(){
 $('favorite-list').replaceChildren();
 const groups=new Map();
 for(const item of favoriteCards){
  const detected=detectCardBrand(item.card),brand=detected?.name||'Kartu lainnya';
  if(!groups.has(brand)){const group=document.createElement('details');const title=document.createElement('summary');if(detected){const logo=document.createElement('img');logo.src=`/assets/brands/${detected.id}.svg`;logo.alt=brand;title.append(logo);}else title.textContent=brand;const list=document.createElement('ul');group.append(title,list);$('favorite-list').append(group);groups.set(brand,list);}
  const li=document.createElement('li');li.className='favorite-item';
  const use=document.createElement('button');use.type='button';use.className='favorite-use';use.textContent=item.name;
  const detail=document.createElement('small');detail.textContent=`${detectCardBrand(item.card)?.name||'Kartu'} · •••• ${item.card.slice(-4)}`;use.append(detail);
  use.onclick=()=>{$('card').value=item.card.replace(/(.{4})(?=.)/g,'$1 ');$('favorite-name').value=item.name;updateCardBrand();$('favorite-message').textContent='Nomor kartu terisi. Pilih tanggal dan tekan Cari struk.';$('card').focus();};
  const remove=document.createElement('button');remove.type='button';remove.className='text-button';remove.textContent='Hapus';remove.setAttribute('aria-label',`Hapus kartu ${item.name}`);
  remove.onclick=()=>{try{favoriteCards=removeFavorite(localStorage,item.card);renderFavorites();$('favorite-message').textContent='Kartu favorit dihapus.';}catch{$('favorite-message').textContent='Kartu tidak dapat dihapus. Periksa izin penyimpanan browser.';}};
  li.append(use,remove);groups.get(brand).append(li);
 }
 $('clear-favorites').hidden=!favoriteCards.length;
}
function loadFavorites(){try{favoriteCards=readFavorites(localStorage);renderFavorites();}catch{$('favorite-message').textContent='Favorit tidak dapat dibaca. Anda tetap bisa mengetik nomor kartu untuk mencari.';$('clear-favorites').hidden=false;}}
$('add-favorite').onclick=()=>{$('favorite-card').value=$('card').value;$('favorite-name').value='';$('favorite-error').textContent='';updateCardBrand('favorite-card','favorite-brand');$('favorite-dialog').showModal();$('favorite-card').focus();};
$('favorite-card').oninput=()=>{$('favorite-card').value=$('favorite-card').value.replace(/\D/g,'').slice(0,16).replace(/(.{4})(?=.)/g,'$1 ');updateCardBrand('favorite-card','favorite-brand');};
$('cancel-favorite').onclick=()=>$('favorite-dialog').close();
$('favorite-form').onsubmit=event=>{event.preventDefault();try{favoriteCards=saveFavorite(localStorage,$('favorite-card').value,$('favorite-name').value);renderFavorites();$('card').value=$('favorite-card').value.replace(/\s/g,'').replace(/(.{4})(?=.)/g,'$1 ');updateCardBrand();$('favorite-dialog').close();$('favorite-message').textContent='Kartu disimpan dan siap dipakai untuk pencarian.';}catch(err){$('favorite-error').textContent=err.name==='Error'?err.message:'Penyimpanan browser tidak tersedia.';}};
$('clear-favorites').onclick=()=>{try{clearFavorites(localStorage);favoriteCards=[];renderFavorites();$('favorite-message').textContent='Semua kartu favorit dihapus.';}catch{$('favorite-message').textContent='Penyimpanan tidak dapat diakses. Hapus data situs lewat pengaturan browser.';}};
window.addEventListener('storage',event=>{if(event.key===null||event.key==='jejaktol.favorite-cards.v1')loadFavorites();});
loadFavorites();
let mozyQueue=null;
function enableMozy(){
 if(operators.mozy)return;
 operators.mozy={name:'MOZY by HK',url:'https://hutamakarya.com',company:'Hutama Karya',road:''};
 resultColumns.mozy=[['dateTime','Waktu transaksi'],['exit','Gerbang'],['fare','Tarif'],['receiptNo','No. Resi']];
 const label=document.createElement('label');label.innerHTML='<input type="checkbox" name="receipt-operators" value="mozy"><span>MOZY by HK</span>';$('receipt-operators').querySelector('.filter-checks').append(label);
 const tab=document.createElement('button');tab.dataset.filter='mozy';tab.innerHTML='<img src="/assets/brands/mozy.png" alt="MOZY by HK" width="76" height="28"> <span id="tab-mozy">0</span>';tab.onclick=()=>{selected.clear();filter='mozy';render();};document.querySelector('.filter-tabs').append(tab);
 $('receipt-operators').dispatchEvent(new Event('change',{bubbles:true}));
}
const mozyAccess=document.createElement('details');mozyAccess.className='mozy-access';mozyAccess.innerHTML='<summary><span><img src="/assets/brands/mozy.png" alt="" width="58" height="28"><span>Struk MOZY<small>Akses uji terbatas</small></span></span><span class="mozy-access-indicator" aria-hidden="true"></span></summary><div class="mozy-access-body"><p>Gunakan kode akses pribadi untuk mencari struk kartu Anda.</p><div class="mozy-access-controls"><label for="mozy-code">Kode akses<input type="password" id="mozy-code" autocomplete="off" maxlength="64" placeholder="Masukkan kode akses pribadi" aria-describedby="mozy-access-status"></label><button type="button" id="mozy-connect" class="secondary">Hubungkan</button></div><p id="mozy-access-status" role="status" aria-live="polite"></p><small>Struk tersedia selama 24 jam. Pengambilan data dapat membutuhkan beberapa menit.</small></div>';$('search-form').append(mozyAccess);
$('mozy-connect').onclick=async()=>{const token=$('mozy-code').value.trim();$('mozy-code').value='';if(!/^[a-f0-9]{64}$/.test(token)){$('mozy-access-status').textContent='Kode akses tidak valid.';return;}$('mozy-connect').disabled=true;$('mozy-access-status').textContent='Memeriksa akses…';try{const base='https://api.jejak-tol.web.id/api/mozy-pilot';const response=await fetch(base+'/access',{headers:{Authorization:`Bearer ${token}`},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error();const access=await response.json();mozyQueue?.clear();mozyQueue=createMozyQueue({base,token});enableMozy();$('mozy-access-status').textContent=`Terhubung · ${access.label}. Pilih MOZY pada filter operator, lalu cari struk.`;}catch{$('mozy-access-status').textContent='Belum terhubung. Periksa kode akses dan koneksi, lalu coba lagi.';}finally{$('mozy-connect').disabled=false;}};
const checkedValues=id=>[...document.querySelectorAll('#'+id+' input:checked:not([data-group-all])')].map(el=>el.value);
const visible=()=>filterTransactions(rows.filter(r=>checkedValues('receipt-day').length===3||checkedValues('receipt-day').some(day=>receiptDayMatches(r.dateTime,day))),{operator:filter,text:$('result-search').value,card:$('result-card').value,month:$('result-month').value,min:$('result-min').value,max:$('result-max').value}).sort((a,b)=>$('sort').value==='asc'?a.dateTime.localeCompare(b.dateTime):b.dateTime.localeCompare(a.dateTime));
for(const id of ['receipt-operators','receipt-day']){const group=$(id);const update=()=>{const boxes=[...group.querySelectorAll('input[type=checkbox]:not([data-group-all])')],count=boxes.filter(box=>box.checked).length;const all=group.querySelector('[data-group-all]');all.checked=count===boxes.length;all.indeterminate=count>0&&count<boxes.length;$(id+'-value').textContent=count===boxes.length?'Semua dipilih':count?`${count} dipilih`:'Belum dipilih';};group.querySelector('[data-group-all]').addEventListener('change',event=>{group.querySelectorAll('input:not([data-group-all])').forEach(box=>box.checked=event.target.checked);});group.addEventListener('change',update);update();}
const filterDropdowns=[...document.querySelectorAll('.receipt-filter-dropdown')];
filterDropdowns.forEach(menu=>{menu.addEventListener('toggle',()=>{if(menu.open)filterDropdowns.forEach(other=>{if(other!==menu)other.open=false;});});menu.addEventListener('keydown',event=>{if(event.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}});});
document.addEventListener('click',event=>filterDropdowns.forEach(menu=>{if(!menu.contains(event.target))menu.open=false;}));
$('receipt-day').onchange=()=>{selected.clear();render();};
function selection(){const list=visible();document.querySelectorAll('[data-select-operator]').forEach(c=>{const state=operatorSelection(list,selected,c.dataset.selectOperator);c.checked=state.checked;c.indeterminate=state.indeterminate;});$('selected-count').textContent=`${selected.size} dipilih`;$('select-all').checked=!!list.length&&list.every(r=>selected.has(r.id));$('select-all').indeterminate=list.some(r=>selected.has(r.id))&&!$('select-all').checked;$('preview').disabled=$('download').disabled=!selected.size||exporting;}
function render(){
 const list=visible();for(const key of ['month','card'])$(key+'-summary').innerHTML=summarizeTransactions(list,key).map(g=>{const favorite=favoriteCards.find(item=>item.card===g.key);const brand=key==='card'?detectCardBrand(g.key):null;return key==='card'?`<div class="summary-favorite">${brand?`<img src="/assets/brands/${brand.id}.svg" alt="${e(brand.name)}">`:'<span class="summary-card-icon" aria-hidden="true">▣</span>'}<span class="operator-data">${e(favorite?.name||'•••• '+g.key.slice(-8))}</span><b>${money(g.total)}</b></div>`:`<p>${e(key==='card'?'•••• '+g.key.slice(-8):g.key)} · ${g.count} · <b>${money(g.total)}</b></p>`;}).join('');$('save-archive').disabled=!rows.length||loading;$('count').textContent=list.length;$('total').textContent=money(list.reduce((s,r)=>s+r.fare,0));$('operator-count').textContent=`${new Set(list.map(r=>r.operator)).size} operator`;
 for(const op of ['all',...Object.keys(operators)])$('tab-'+op).textContent=rows.filter(r=>op==='all'||r.operator===op).length;
 $('source-status').innerHTML=statuses.map(s=>`<div class="source-chip ${s.status==='pending'?'pending':s.status!=='success'?'error-status':''}">${e(s.name)} · ${s.status==='pending'?e(s.message||'Menghubungkan…'):s.status==='success'?`${s.count} transaksi`:e(s.message)}${s.status==='error'?` <a href="${operators[s.source]?.url||operators.astra.url}" target="_blank" rel="noopener noreferrer">Situs resmi </a>`:''}</div>`).join('');
 const check=r=>`<input type="checkbox" data-select="${r.id}" ${selected.has(r.id)?'checked':''} aria-label="Pilih transaksi ${e(r.dateTime)}">`,badge=r=>`<span class="operator-label ${r.operator}"><img src="/assets/brands/${r.operator}.${r.operator==='jtd'?'svg':'png'}" alt="${e(operatorName(r.operator))}" width="90" height="30"></span>`,preview=r=>`${r.originalReceiptUrl&&r.source!=='mozy'?`<a class="row-preview" href="${e(r.originalReceiptUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Struk asli operator">Struk asli</a>`:''}<button class="row-preview" data-preview="${r.id}" aria-label="Pratinjau transaksi">Lihat struk</button>`;
 const value=(r,key)=>key==='fare'||key==='balance'?money(r[key]??null):e(resultValue(r,key));
 const groups=Object.keys(operators).map(op=>({op,items:list.filter(r=>r.operator===op)})).filter(g=>g.items.length);
 const groupHeading=(op,items)=>{const state=operatorSelection(list,selected,op);return `<div class="operator-results-heading"><h3>${e(operatorName(op))}</h3><label class="operator-select-all"><input type="checkbox" data-select-operator="${e(op)}" aria-label="Pilih semua struk ${e(operatorName(op))}"><span>Pilih semua yang tampil</span><small>${state.count} dipilih</small></label></div>`;};
 $('table-container').innerHTML=groups.map(({op,items})=>`<section class="operator-results">${groupHeading(op,items)}<div class="operator-scroll"><table><thead><tr><th><span class="sr-only">Pilih</span></th>${resultColumns[op].map(([,label])=>`<th>${e(label)}</th>`).join('')}<th>Tindakan</th></tr></thead><tbody>${items.map(r=>`<tr><td>${check(r)}</td>${resultColumns[op].map(([key])=>`<td class="operator-data ${['fare','balance'].includes(key)?'fare':''}">${value(r,key)}</td>`).join('')}<td>${preview(r)}</td></tr>`).join('')}</tbody></table></div></section>`).join('');
 $('transaction-cards').innerHTML=groups.map(({op,items})=>`<section class="operator-results">${groupHeading(op,items)}${items.map(r=>`<article class="transaction-card"><div class="transaction-card-head">${check(r)}${badge(r)}</div><dl>${resultColumns[op].map(([key,label])=>`<dt>${e(label)}</dt><dd class="operator-data">${value(r,key)}</dd>`).join('')}</dl>${preview(r)}</article>`).join('')}</section>`).join('');
 $('table-container').hidden=view!=='table'||!list.length;$('transaction-cards').hidden=view!=='card'||!list.length;$('empty-results').hidden=!!list.length;
 $('empty-title').textContent=loading?'Mencari jejak perjalanan…':statuses.length&&statuses.every(s=>s.status==='error')?'Operator belum dapat dihubungi':'Belum ada transaksi untuk pilihan ini';
 $('empty-message').textContent=loading?'Hasil akan muncul saat setiap operator selesai merespons.':'Ubah filter atau periksa nomor kartu, tanggal, dan status operator.';
 $('visible-count').textContent=`${list.length} transaksi ditampilkan`;
 document.querySelectorAll('[data-select]').forEach(c=>c.onchange=()=>{c.checked?selected.add(c.dataset.select):selected.delete(c.dataset.select);render();});document.querySelectorAll('[data-preview]').forEach(b=>b.onclick=()=>showPreview(rows.filter(r=>r.id===b.dataset.preview)));
 document.querySelectorAll('[data-select-operator]').forEach(c=>c.onchange=()=>{selectOperator(list,selected,c.dataset.selectOperator,c.checked);render();});
 selection();
}
$('select-all').onchange=()=>{visible().forEach(r=>$('select-all').checked?selected.add(r.id):selected.delete(r.id));render();};
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{selected.clear();filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(t=>t.classList.toggle('selected',t===b));render();});
$('sort').onchange=render;
for(const mode of ['table','card']){$(mode+'-view').classList.toggle('selected',view===mode);$(mode+'-view').setAttribute('aria-pressed',String(view===mode));}
for(const mode of ['table','card'])$(mode+'-view').onclick=()=>{view=mode;for(const m of ['table','card']){$(m+'-view').classList.toggle('selected',m===mode);$(m+'-view').setAttribute('aria-pressed',String(m===mode));}render();};
const searchDialog=setupSearchDialog();
$('search-form').onsubmit=async event=>{
 event.preventDefault();$('form-error').hidden=true;
 const q={card:$('card').value.replace(/\D/g,''),start:$('start').value,end:$('end').value};
 let error=!/^\d{15,16}$/.test(q.card)?'Masukkan nomor kartu 15–16 digit.':!q.start||!q.end?'Lengkapi tanggal mulai dan akhir.':q.start.startsWith('0000')||q.end.startsWith('0000')?'Tahun tidak valid.':q.start>q.end?'Tanggal mulai harus sebelum tanggal akhir.':q.end>today()?'Tanggal akhir tidak boleh melewati hari ini.':'';
 const ops=checkedValues('receipt-operators');if(!ops.length)error='Pilih minimal satu operator.';if(!checkedValues('receipt-day').length)error='Pilih minimal satu hari transaksi.';
 let periods;try{periods=searchWindows(q.start,q.end);}catch{error=error||'Tanggal tidak valid.';}
 if(error){$('form-error').textContent=error;$('form-error').hidden=false;return;}
 archiveView=false;$('remove-archived').hidden=true;resetFilters();$('result-card').innerHTML='<option value="">Semua kartu</option>';trackEvent('toll_search_start');controller?.abort();controller=new AbortController();const active=controller;query=q;rows=[];selected.clear();loading=true;
 statuses=ops.map(op=>({source:op,name:operatorName(op),status:'pending'}));
 $('results').hidden=false;$('query-summary').textContent=`Kartu •••• ${q.card.slice(-4)} · ${q.start} — ${q.end}`;$('retention-note').hidden=!ops.includes('astra')||(Date.parse(today())-Date.parse(q.start))/86400000<=30;$('search-button').disabled=true;render();$('results').scrollIntoView({behavior:'smooth',block:'start'});
 const jobs=periods.flatMap(period=>ops.map(operator=>({...period,operator})));let completed=0;const sourceTotals=new Map();
 $('search-progress').hidden=false;$('progress-bar').max=jobs.length;$('progress-bar').value=0;$('stop-search').disabled=false;searchDialog.start();
 const updateProgress=()=>{searchDialog.update(completed,jobs.length);$('progress-bar').value=completed;};updateProgress();
 try{
  for(const job of jobs){
   if(active.signal.aborted)break;
   $('progress-detail').textContent=`${operatorName(job.operator)} · ${job.start} — ${job.end}${completed?' · Mengambil arsip berikutnya…':''}`;
   // Ten requests/minute leaves room under the server's 12/minute safety limit.
   if(completed)await abortableDelay(6100,active.signal);
   const data=job.operator==='mozy'?await mozyQueue.search({...q,...job},{signal:active.signal,onStatus:message=>{$('progress-detail').textContent=message;}}):await searchWithRetry({...q,...job},{signal:active.signal,onRetry:(attempt,wait)=>{trackEvent('toll_search_retry');$('progress-detail').textContent=`${operatorName(job.operator)} · Coba ulang ${attempt}/2 dalam ${Math.ceil(wait/1000)} detik…`;}});if(controller!==active)return;
   const previousCount=rows.length;rows=mergeTransactions(rows,data.transactions);
   if(data.nextPage){if(rows.length===previousCount){for(const source of data.sources){source.status='partial';source.message='Operator mengulang halaman yang sama; buka situs resmi untuk memeriksa kelengkapan.';}}else{jobs.splice(completed+1,0,{...job,page:data.nextPage});$('progress-bar').max=jobs.length;}}
   for(const source of data.sources){
    const total=sourceTotals.get(source.source)||{...source,count:0,failed:[],partial:[],checked:0};total.checked++;
    if(source.status==='error')total.failed.push(`${job.start} — ${job.end}: ${source.message}`);
    if(source.status==='partial')total.partial.push(`${job.start} — ${job.end}: ${source.message}`);
    total.count=rows.filter(r=>r.source===source.source).length;
    total.status=total.failed.length===total.checked?'error':total.failed.length||total.partial.length?'partial':'success';
    total.message=[`${total.count} transaksi ditemukan.`,...total.failed,...total.partial].join(' ');sourceTotals.set(source.source,total);
   }
   statuses=[...sourceTotals.values()];completed++;updateProgress();render();
  }
 }catch(err){
  if(controller!==active)return;
  if(err.name!=='AbortError'){$('progress-detail').textContent=err.message;}
 }finally{
  if(controller===active){loading=false;$('search-button').disabled=false;$('stop-search').disabled=true;updateProgress();
   statuses=statuses.map(s=>s.status==='pending'?{...s,status:'partial',message:'Belum selesai diperiksa.'}:s);
   if(active.signal.aborted)trackEvent('toll_search_cancelled');
   else if(completed===jobs.length&&statuses.every(s=>s.status==='success'))trackEvent('toll_search_success');
   else trackEvent(rows.length?'toll_search_partial':'toll_search_failed');
   if(completed===jobs.length)$('progress-detail').textContent='Pemeriksaan selesai. Lihat status tiap operator untuk rincian hasil.';
   else {$('progress-label').textContent=`Pencarian belum lengkap · ${completed}/${jobs.length} tahap`;$('progress-detail').textContent=active.signal.aborted?'Pencarian dihentikan. Hasil yang sudah ditemukan tetap tersedia.':$('progress-detail').textContent;}
   searchDialog.finish({cancelled:active.signal.aborted,incomplete:completed<jobs.length,partial:statuses.some(s=>s.status!=='success'),count:rows.length});
   render();
  }
 }

};
$('stop-search').onclick=()=>controller?.abort();
$('clear-results').onclick=()=>{searchDialog.clear();controller?.abort();controller=null;rows=[];statuses=[];query=null;selected.clear();previewRows=[];$('receipt-pages').replaceChildren();$('receipt-dialog').close();$('results').hidden=true;$('search-progress').hidden=true;$('search-button').disabled=false;loading=false;};
let previewEnlarged=false;
function fitReceipt(){if($('receipt-pages').querySelector('iframe'))return;const scroll=$('receipt-pages').parentElement;const width=scroll.clientWidth-parseFloat(getComputedStyle(scroll).paddingLeft)-parseFloat(getComputedStyle(scroll).paddingRight);$('receipt-pages').style.zoom=previewEnlarged?1.5:Math.min(1,width/794);$('preview-size').textContent=previewEnlarged?'Pas layar':'Perbesar';$('preview-size').setAttribute('aria-pressed',String(previewEnlarged));}
new ResizeObserver(()=>{if($('receipt-dialog').open)fitReceipt();}).observe($('receipt-dialog'));
$('preview-size').onclick=()=>{previewEnlarged=!previewEnlarged;fitReceipt();};
const jlbNotice=document.createElement('dialog');jlbNotice.className='status-dialog';jlbNotice.id='jlb-notice-dialog';jlbNotice.setAttribute('aria-labelledby','jlb-notice-title');jlbNotice.innerHTML='<div class="jlb-notice-brand"><img src="/assets/brands/jlb.png" alt="JLB" width="100" height="36"><span>PDF asli operator</span></div><h2 id="jlb-notice-title" tabindex="-1">Buka struk JLB secara terpisah</h2><p>Struk JLB menggunakan PDF asli operator, sehingga perlu dipilih terpisah dari struk lainnya.</p><div class="jlb-notice-hint"><span aria-hidden="true">i</span><p>Hanya pilihan struk yang berubah. Semua hasil pencarian tetap tersimpan di halaman ini.</p></div><div class="status-dialog-actions"><button type="button" class="secondary" id="jlb-notice-close">Kembali</button><button type="button" class="primary" id="jlb-select-only">Pilih struk JLB</button></div>';document.body.append(jlbNotice);
jlbNotice.querySelector('#jlb-notice-close').onclick=()=>jlbNotice.close();jlbNotice.querySelector('#jlb-select-only').onclick=()=>{for(const r of rows)if(r.source!=='jlb')selected.delete(r.id);jlbNotice.close();render();};
function showJlbNotice(){if(!jlbNotice.open)jlbNotice.showModal();jlbNotice.querySelector('h2').focus();}
let jlbPreviewUrl;
const jlbLoading=document.createElement('dialog');jlbLoading.className='status-dialog';jlbLoading.id='jlb-loading-dialog';jlbLoading.setAttribute('aria-labelledby','jlb-loading-title');jlbLoading.innerHTML='<div class="jlb-notice-brand"><img src="/assets/brands/jlb.png" alt="JLB" width="100" height="36"><span>PDF asli operator</span></div><h2 id="jlb-loading-title" tabindex="-1">Menyiapkan PDF JLB</h2><p id="jlb-loading-message" role="status">Mengambil struk asli dari JLB. Mohon tunggu sebentar.</p><div class="jlb-loading-track" aria-hidden="true"><span></span></div><div class="status-dialog-actions"><button type="button" class="secondary" id="jlb-loading-close">Batal</button></div>';document.body.append(jlbLoading);
let jlbRequest;
function closeJlbLoading(){jlbRequest?.abort();jlbLoading.close();}
jlbLoading.querySelector('button').onclick=closeJlbLoading;jlbLoading.addEventListener('cancel',event=>{event.preventDefault();closeJlbLoading();});
async function originalJlb(list,{showStatus=true}={}){
 if(jlbRequest)throw Error('PDF JLB sedang disiapkan.');
 const active=new AbortController();jlbRequest=active;jlbLoading.dataset.state='loading';jlbLoading.querySelector('h2').textContent='Menyiapkan PDF JLB';$('jlb-loading-message').textContent='Mengambil struk asli dari JLB. Mohon tunggu sebentar.';$('jlb-loading-close').textContent='Batal';if(showStatus){jlbLoading.showModal();jlbLoading.querySelector('h2').focus();}
 try{
  if(new Set(list.map(r=>r.card)).size!==1)throw Error('Pilih satu kartu untuk mengambil PDF asli JLB.');
  const dates=list.map(r=>r.dateTime.slice(0,10)).sort();
  const response=await fetch('/api/jlb-pdf',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({card:list[0].card,start:dates[0],end:dates.at(-1),ids:list.map(r=>r.receiptNo)}),signal:AbortSignal.any([active.signal,AbortSignal.timeout(60000)])});
  if(!response.ok){let message='JLB belum dapat mengirim PDF. Silakan coba lagi.';try{message=(await response.json()).error||message;}catch{}throw Error(message);}
  const blob=await response.blob();active.signal.throwIfAborted();jlbLoading.close();return blob;
 }catch(error){if(showStatus&&!active.signal.aborted){jlbLoading.dataset.state='error';jlbLoading.querySelector('h2').textContent='PDF JLB belum tersedia';$('jlb-loading-message').textContent=error.name==='TimeoutError'?'JLB belum merespons. Tutup popup dan coba kembali.':error.message||'Periksa koneksi Anda, lalu coba lagi.';$('jlb-loading-close').textContent='Tutup';}throw error;
 }finally{jlbRequest=null;}
}
async function showPreview(list){if(list.some(r=>r.source==='jlb')){if(!list.every(r=>r.source==='jlb'))return showJlbNotice();try{const blob=await originalJlb(list);if(jlbPreviewUrl)URL.revokeObjectURL(jlbPreviewUrl);jlbPreviewUrl=URL.createObjectURL(blob);$('receipt-pages').innerHTML=`<iframe title="PDF asli JLB" src="${jlbPreviewUrl}" style="width:100%;height:75vh;border:0"></iframe>`;$('receipt-pages').style.zoom=1;$('preview-size').hidden=true;$('receipt-dialog').showModal();}catch(err){/* The JLB dialog displays request errors. */}return;}$('preview-size').hidden=false;previewRows=list;previewEnlarged=false;$('receipt-pages').innerHTML=receiptPages(list,query);$('receipt-dialog').showModal();fitReceipt();}
$('preview').onclick=()=>showPreview(rows.filter(r=>selected.has(r.id)));$('close-dialog').onclick=()=>$('receipt-dialog').close();
const archiveNotice=document.createElement('dialog');archiveNotice.id='archive-status-dialog';archiveNotice.className='status-dialog';archiveNotice.setAttribute('aria-labelledby','archive-notice-title');archiveNotice.innerHTML='<span class="status-eyebrow">ARSIP PERANGKAT</span><div class="download-state-icon" aria-hidden="true"></div><h2 id="archive-notice-title" tabindex="-1"></h2><p id="archive-notice-message" role="status"></p><div class="status-dialog-actions"><button type="button" class="primary">Selesai</button></div>';document.body.append(archiveNotice);archiveNotice.querySelector('button').onclick=()=>archiveNotice.close();
function showArchiveNotice(title,message,error=false){archiveNotice.dataset.state=error?'error':'success';archiveNotice.querySelector('.download-state-icon').textContent=error?'!':'✓';archiveNotice.querySelector('h2').textContent=title;$('archive-notice-message').textContent=message;archiveNotice.querySelector('button').textContent=error?'Tutup':'Selesai';if(!archiveNotice.open)archiveNotice.showModal();archiveNotice.querySelector('h2').focus();}
const downloadDialog=setupDownloadDialog();
async function download(list,format='pdf'){
 if(exporting)return;
 if(format==='pdf'&&list.some(r=>r.source==='jlb')&&!list.every(r=>r.source==='jlb'))return showJlbNotice();
 exporting=true;selection();const context={format,count:list.length};downloadDialog.set('loading',context);
 try{
  // Let the browser paint the loading dialog before synchronous spreadsheet work.
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  if(format==='pdf'){
   if(list.some(r=>r.source==='jlb')){const url=URL.createObjectURL(await originalJlb(list,{showStatus:false})),link=document.createElement('a');try{link.href=url;link.download='JLB-struk.pdf';link.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}}
   else await savePDF(list,{...query});
   trackEvent('toll_pdf_download');
  }else{saveSpreadsheet(list,format);trackEvent(format==='csv'?'toll_csv_download':'toll_excel_download');}
  downloadDialog.set('success',context);
 }catch(err){trackEvent('toll_download_failed');downloadDialog.set('error',{...context,error:err.name==='TimeoutError'?'Operator belum merespons. Silakan coba beberapa saat lagi.':err.message});}
 finally{exporting=false;selection();}
}
$('export-format').onchange=()=>{$('download').setAttribute('aria-label','Unduh '+({pdf:'PDF',csv:'CSV',xlsx:'Excel'}[$('export-format').value]));};
$('download').onclick=()=>download(rows.filter(r=>selected.has(r.id)),$('export-format').value);

let archiveView=false;
function resetFilters(){for(const id of ['result-search','result-card','result-month','result-min','result-max'])$(id).value='';filter='all';document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('selected',b.dataset.filter==='all'));selected.clear();}
for(const id of ['result-search','result-card','result-month','result-min','result-max'])$(id).oninput=()=>{selected.clear();render();};
$('reset-filters').onclick=()=>{resetFilters();render();};
$('save-archive').onclick=()=>{try{saveArchive(localStorage,rows);$('archive-status').textContent='Hasil tersimpan di perangkat.';showArchiveNotice('Arsip berhasil disimpan','Transaksi tersimpan di browser perangkat ini. Arsip tidak disinkronkan ke perangkat lain.');}catch{showArchiveNotice('Arsip belum tersimpan','Penyimpanan browser mungkin penuh, diblokir, atau arsip tidak dapat dibaca. Periksa pengaturan browser, lalu coba lagi.',true);}};
$('open-archive').onclick=()=>{try{const saved=readArchive(localStorage);controller?.abort();controller=null;loading=false;rows=saved;statuses=[];archiveView=true;resetFilters();$('result-card').innerHTML='<option value="">Semua kartu</option>'+[...new Set(rows.map(r=>r.card))].map(c=>`<option value="${e(c)}">${e(c.replace(/(.{4})(?=.)/g,'$1 '))}</option>`).join('');const dates=rows.map(r=>r.dateTime.slice(0,10)).sort();query={card:'',start:dates[0]||today(),end:dates.at(-1)||today()};$('results').hidden=false;$('search-progress').hidden=true;$('retention-note').hidden=true;$('search-button').disabled=false;$('query-summary').textContent='Arsip di perangkat';$('remove-archived').hidden=false;render();$('results').scrollIntoView();}catch{$('archive-status').textContent='Arsip tidak dapat dibaca. Data tersimpan tidak diubah.';}};
$('remove-archived').onclick=()=>{if(!selected.size||!confirm('Hapus transaksi terpilih dari arsip?'))return;try{deleteArchive(localStorage,selected);$('open-archive').click();showArchiveNotice('Transaksi berhasil dihapus','Transaksi yang dipilih sudah dihapus dari arsip perangkat ini.');}catch{showArchiveNotice('Arsip belum terhapus','Browser belum dapat menghapus arsip. Periksa izin penyimpanan, lalu coba lagi.',true);}};
$('clear-archive').onclick=()=>{if(!confirm('Hapus seluruh arsip di perangkat ini?'))return;try{localStorage.removeItem(ARCHIVE_KEY);$('archive-status').textContent='Arsip dihapus.';if(archiveView)$('clear-results').click();showArchiveNotice('Arsip berhasil dikosongkan','Seluruh transaksi dalam arsip perangkat ini sudah dihapus.');}catch{showArchiveNotice('Arsip belum terhapus','Browser belum dapat menghapus arsip. Periksa izin penyimpanan, lalu coba lagi.',true);}};
let tariffs=[],tariffCurrentPage=1;
function renderTariffs(){const term=$('tariff-search').value.toLowerCase(),region=$('tariff-region').value;const found=tariffs.filter(r=>(!region||r.region===region)&&[r.road,r.origin,r.destination].join(' ').toLowerCase().includes(term));const page=tariffPage(found,tariffCurrentPage);tariffCurrentPage=page.page;$('tariff-rows').innerHTML=page.rows.map(r=>`<tr>${[r.region,r.road,r.origin,r.destination||'—',money(r.fares[Number($('tariff-class').value)])].map(v=>`<td>${e(v)}</td>`).join('')}</tr>`).join('');$('tariff-page-info').innerHTML=`<strong><span>Halaman</span> ${page.page} <span>dari</span> ${page.pages}</strong><small><span>Menampilkan</span> ${page.total?(page.page-1)*25+1:0}–${Math.min(page.page*25,page.total)} <span>dari</span> ${page.total.toLocaleString('id-ID')} <span>tarif</span></small>`;$('tariff-prev').disabled=page.page===1;$('tariff-next').disabled=page.page===page.pages;if(!page.total)$('tariff-rows').innerHTML='<tr><td colspan="5">Tidak ada tarif yang cocok. Coba kata kunci lain.</td></tr>';}
$('load-tariffs').onclick=async()=>{$('load-tariffs').disabled=true;try{const response=await fetch('/api/tariffs');const data=await response.json();if(!response.ok)throw Error(data.error);tariffs=data.rows;tariffCurrentPage=1;$('tariff-status').textContent=`${tariffs.length} pasangan tarif · ${new Set(tariffs.map(r=>r.road)).size} ruas · Diambil: ${fetchedTime(data.fetchedAt)} WIB`;$('tariff-region').innerHTML='<option value="">Semua wilayah</option>'+[...new Set(tariffs.map(r=>r.region))].map(r=>`<option>${e(r)}</option>`).join('');$('tariff-controls').hidden=false;renderTariffs();}catch{$('tariff-controls').hidden=true;$('tariff-status').textContent='Data tarif belum dapat diambil. Buka sumber resmi BPJT.';}finally{$('load-tariffs').disabled=false;}};
for(const id of ['tariff-search','tariff-region','tariff-class'])$(id).oninput=()=>{tariffCurrentPage=1;renderTariffs();};for(const [id,step] of [['tariff-prev',-1],['tariff-next',1]])$(id).onclick=()=>{tariffCurrentPage+=step;renderTariffs();$('tariff-controls').scrollIntoView({block:'start'});};

setupDisplayPreferences();

setupTripPlanner();
