'use strict'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],main=$('main'),dlg=$('dialog')
const paths={
home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
orders:'M5 3h14v18l-3-2-4 2-4-2-3 2ZM9 8h6m-6 5h6',
ticket:'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2',
menu:'M3 6h18M3 12h18M3 18h18',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',arrow:'M4 12h16m-7-7 7 7-7 7',back:'M20 12H4m7 7-7-7 7-7',close:'M6 6l12 12M18 6 6 18',
pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
date:'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16',
search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 6 5 5',
filter:'M3 7h5m4 0h9M3 17h9m4 0h5M8 4v6h4V4ZM12 14v6h4v-6Z',
plus:'M5 12h14M12 5v14',minus:'M5 12h14',user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',upload:'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',copy:'M9 9h12v12H9zM5 15H3V3h12v2',
grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',check:'m4 12 5 5 11-11',music:'M9 17V5l12-2v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',logout:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',edit:'M4 16 17 3l4 4-13 13-5 1ZM14 6l4 4',eye:'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',spark:'M10 3c0 6 2 9 8 9-6 0-8 3-8 9 0-6-2-9-8-9 6 0 8-3 8-9ZM19 2v5m-2.5-2.5h5'
}
const I=n=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[n]}"/></svg>`
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const money=n=>'Rp'+n.toLocaleString('id-ID'),fmt=(v,o)=>new Date(v).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',...o}),date=v=>fmt(v,{day:'numeric',month:'short',year:'numeric'}),time=v=>fmt(v,{hour:'2-digit',minute:'2-digit'})+' WIB',iso=v=>new Date(Number(v)+25200000).toISOString().slice(0,16)
const city=e=>e.lokasi.split(',').at(-1).trim(),low=e=>Math.min(...e.tiket.map(t=>t.harga)),avail=e=>e.tiket.reduce((a,t)=>a+t.kuota,0)
const states={menunggu_pembayaran:'Menunggu pembayaran',menunggu_verifikasi:'Menunggu verifikasi',terverifikasi:'Terverifikasi',ditolak:'Ditolak',dibatalkan:'Dibatalkan',kedaluwarsa:'Kedaluwarsa',aktif:'Aktif',nonaktif:'Nonaktif'}
const badge=s=>`<span class="badge ${esc(s)}">${esc(states[s]||s)}</span>`,empty=(t,l='Kembali ke beranda',url='home')=>`<section class="empty">${I('ticket')}<h3>${esc(t)}</h3><a href="#${url}">${l}</a></section>`
let user,events=[],orders=[],admin=false,route='',key='',args=[],returnTo='',slide=0,busy=false,timer,ver=0
const nav=r=>{if(location.hash==='#'+r)load();else location.hash=r}
function toast(t){clearTimeout(timer);(dlg.open?dlg:document.body).append(document.getElementById('notice'));$('#notice').textContent=t;$('#notice').classList.add('show');timer=setTimeout(()=>$('#notice').classList.remove('show'),3800)}
async function api(url,b){
 const r=await fetch('/api/'+url,b?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}:{});const data=await r.json()
 if(!r.ok)throw Error(data.error);return data
}
const logo=`<a class="brand" href="#home"><span class="mark"><svg viewBox="0 0 36 36" fill="none"><path fill="currentColor" d="M3 10Q3 6 7 6H29Q33 6 33 10V15a3 3 0 0 0 0 6v5q0 4-4 4H7q-4 0-4-4v-5a3 3 0 0 0 0-6Z"/><path stroke="white" stroke-width="3.4" d="M10 13h16m-8 0v12"/></svg></span>Ticketyn</a>`
function shell(){
 const links=admin?[['admin','grid','Dashboard'],['konser','music','Konser'],['adminorders','orders','Pesanan'],['tickets','ticket','E-ticket']]:[['home','home','Beranda'],['orders','orders','Pesanan'],['tickets','ticket','E-ticket']]
 const active=({event:'home',checkout:'home',payment:'orders',order:admin?'adminorders':'orders',form:'konser',verified:'tickets'})[route]||route
 const tabs=links.map(([h,i,t])=>`<a href="#${h}" class="${active===h?'active':''}">${I(i)}${t}</a>`).join('')
 const profile=user?`<button class="account" data-act="menu"><span class="avatar">${esc(user.nama[0].toUpperCase())}</span><span>${esc(user.nama.split(' ')[0])}</span>${I('menu')}</button>`:`<a class="signin" href="#login">Masuk</a><a class="btn small" href="#register">Daftar</a>`
 $('header').innerHTML=`<div class="wrap bar">${logo}<nav>${tabs}</nav><div class="tools">${profile}</div><button class="mobile" aria-label="Menu" data-act="menu">${I('menu')}</button></div>`
 $('#bottom').innerHTML=tabs
 $('footer').innerHTML=`<div class="wrap row"><span>© Ticketyn · Kelompok 1</span><span>Simulasi akademik</span></div>`
}
dlg.addEventListener('close',()=>{const tip=dlg.querySelector('#notice');if(tip)document.body.append(tip)});
function pop(title,content){if(dlg.querySelector('#notice'))document.body.append(dlg.querySelector('#notice'));dlg.innerHTML=`<div class="row"><h2>${title}</h2><button aria-label="Tutup" data-act="close">${I('close')}</button></div>${content}`;dlg.showModal()}
function heading(t,sub='',back='',label='Kembali'){return `${back?`<a class="back" href="#${back}">${I('back')}${label}</a>`:''}<h1>${esc(t)}</h1>${sub?`<p class="lead">${esc(sub)}</p>`:''}`}
function page(html,c='narrow'){main.className='wrap '+c;main.innerHTML=html;document.title=(main.querySelector('h1')?.textContent||'Konser')+' · Ticketyn'}
const info=(label,value)=>`<div class="row info"><span>${label}</span><b>${value}</b></div>`
const field=(label,name,type='text',value='',attr='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" required ${attr}></label>`
const button=(label,icon='arrow')=>`<button type="submit" class="btn wide">${label}${I(icon)}</button>`
const search=placeholder=>`<div class="search">${I('search')}<input id="search" type="search" aria-label="${placeholder}" placeholder="${placeholder}"></div>`
function hero(){
 if(!events.length)return ''
 slide=slide%events.length
 const e=events[slide]
 return `<img src="${e.poster}" alt=""><div class="shade"></div><div class="htext"><span class="over">${I('spark')} Konser pilihan</span><h2>${esc(e.nama)}</h2><div class="hero-info"><span>${I('date')}${date(e.tanggal)}</span><span>${I('pin')}${esc(city(e))}</span></div><a class="btn" href="#event/${e.id}">Lihat detail ${I('arrow')}</a></div>${events.length>1?`<div class="slide"><button aria-label="Konser sebelumnya" data-act="prev">${I('left')}</button><span>${slide+1} / ${events.length}</span><button aria-label="Konser berikutnya" data-act="next">${I('right')}</button></div>`:''}`
}
function catalog(){
 const cities=[...new Set(events.map(city))]
 page(`<section class="hero" ${!events.length?'hidden':''}>${hero()}</section><div class="row find"><div><span class="over intro">Beranda</span><h1>Temukan konser</h1><p class="intro">Cari acara dan periksa tiket yang tersedia.</p></div>${search('Cari konser atau lokasi')}</div><div class="filters"><div class="chips">${['Semua',...cities].map((v,i)=>`<button class="chip ${i?'':'on'}" data-city="${esc(v)}">${esc(v)}</button>`).join('')}</div><button class="chip" data-act="filter">${I('filter')}<span id="filterLabel">Filter</span></button></div><h2 class="intro list-title">Konser tersedia</h2><div id="cards" class="cards"></div>`,'catalog')
 let loc='Semua',min=0,max=Infinity,day='',sort='date'
 function show(){
  let query=$('#search').value.toLowerCase().trim(),list=events.filter(e=>(loc==='Semua'||city(e)===loc)&&(!day||day===iso(e.tanggal).slice(0,10))&&e.tiket.some(t=>t.harga>=min&&t.harga<=max)&&(e.nama+' '+e.lokasi+' '+e.deskripsi).toLowerCase().includes(query))
  if(sort!=='date')list.sort((a,b)=>(low(a)-low(b))*(sort==='asc'?1:-1))
  $('#cards').innerHTML=list.map(e=>`<a class="event" href="#event/${e.id}"><div class="cover"><img src="${e.poster}" alt=""><div class="stamp"><b>${fmt(e.tanggal,{day:'2-digit'})}</b>${fmt(e.tanggal,{month:'short'})}</div></div><div class="body"><h3>${esc(e.nama)}</h3><p>${I('pin')}${esc(e.lokasi)}</p><p>${I('clock')}${date(e.tanggal)} · ${time(e.tanggal)}</p><div class="row price"><div>${avail(e)?`<small>Mulai dari</small><b>${money(low(e))}</b>`:'Tiket habis'}</div><span>${I('arrow')}</span></div></div></a>`).join('')||empty('Konser tidak ditemukan','Tampilkan semua konser')
 }
 $('#search').oninput=show
 $$('[data-city]').forEach(b=>b.onclick=()=>{loc=b.dataset.city;$$('[data-city]').forEach(x=>x.classList.toggle('on',x===b));show()})
 $('[data-act=filter]').onclick=()=>{
  pop('Filter konser',`<form id="filters"><label>Tanggal konser<input type="date" name="day" value="${day}"></label><div class="pair"><label>Harga minimum<input type="number" min="0" name="min" placeholder="Rp0" value="${min||''}"></label><label>Harga maksimum<input name="max" type="number" min="0" placeholder="Tanpa batas" value="${isFinite(max)?max:''}"></label></div><label>Urutkan<select name="sort"><option value="date">Tanggal terdekat</option><option value="asc">Harga terendah</option><option value="desc">Harga tertinggi</option></select></label><div class="pair"><button type="button" class="btn secondary" id="reset">Atur ulang</button>${button('Terapkan','check')}</div></form>`)
  const f=$('#filters');f.elements.sort.value=sort
  $('#reset').onclick=()=>{for(let k of ['min','max','day'])f.elements[k].value='';f.elements.sort.value='date';f.requestSubmit()}
  f.onsubmit=ev=>{ev.preventDefault();let v=Object.fromEntries(new FormData(f));if(v.max&&+v.max<+v.min)return toast('Periksa rentang harga.');day=v.day;min=+v.min;max=v.max?+v.max:Infinity;sort=v.sort;dlg.close();$('#filterLabel').textContent=(day||min||isFinite(max)||sort!=='date')?'Filter aktif':'Filter';show()}
 }
 show()
}
function detail(e){
 const ts=e.tiket;let t=ts.find(x=>x.kuota)||ts[0]
 page(`<a class="back" href="#home">${I('back')} Katalog</a><div class="split"><div><img class="poster" alt="" src="${e.poster}"><h1>${esc(e.nama)}</h1><p class="line">${I('date')}${date(e.tanggal)} · ${time(e.tanggal)}</p><p class="line">${I('pin')}${esc(e.lokasi)}</p><p class="desc">${esc(e.deskripsi)}</p></div><form id="choose" class="panel stack"><h2>Kategori tiket</h2>${ts.map(c=>`<label class="option"><input name="category" type="radio" value="${c.id}" ${c===t?'checked':''} ${c.kuota?'':'disabled'}><span>${esc(c.nama)}<small>${c.kuota?'Sisa '+c.kuota:'Habis'}</small></span><b>${money(c.harga)}</b></label>`).join('')}<div class="row"><strong>Jumlah tiket</strong><div class="step"><button type="button" id="minus" aria-label="Kurangi">${I('minus')}</button><input required type="number" min="1" id="qty" aria-label="Jumlah tiket" value="1"><button type="button" id="plus" aria-label="Tambah">${I('plus')}</button></div></div><small id="limit"></small><div class="row total"><strong>Total</strong><b id="sum"></b></div>${button(available(t)?'Lanjut pesan':'Tiket habis')}</form></div>`,'')
 function available(t){return !!t?.kuota}
 const q=$('#qty')
 function calc(){
  let n=+q.value,m=Math.min(t.kuota,500)
  q.max=m;q.disabled=!m;$('#minus').disabled=n<=1||!m;$('#plus').disabled=n>=m;$('#limit').textContent=m?'Maksimal '+m+' tiket untuk pesanan ini.':'Kategori tidak tersedia.'
  $('#sum').textContent=money(Math.max(0,n*t.harga));$('#choose [type=submit]').disabled=!m||!q.validity.valid
 }
 $$('[name=category]').forEach(r=>r.onchange=()=>{t=ts.find(c=>c.id===r.value);q.value=1;calc()})
 $('#minus').onclick=()=>{q.stepDown();calc()};$('#plus').onclick=()=>{q.stepUp();calc()};q.oninput=calc;calc()
 $('#choose').onsubmit=ev=>{ev.preventDefault();nav('checkout/'+key+'/'+t.id+'/'+q.value)}
}
function auth(sign){
 const title=sign?'Daftar akun':'Masuk ke Ticketyn'
 page(`${heading(title,sign?'Buat akun pembeli untuk memesan tiket.':'Kelola pesanan dan e-ticket dalam satu akun.','home','Beranda')}<form class="panel stack" id="auth">${sign?field('Nama lengkap','nama','text','','minlength="2" maxlength="64" autocomplete="name"'):''}${field('Email','email','email','','autocomplete="email" placeholder="nama@email.com"')}<label>Kata sandi<span class="pw"><input name="password" id="pw" required type="password" maxlength="72" autocomplete="${sign?'new':'current'}-password" ${sign?'minlength="8" placeholder="Minimal 8 karakter"':''}><button type="button" aria-label="Tampilkan kata sandi" data-act="eye">${I('eye')}</button></span></label>${button(sign?'Daftar':'Masuk')}<p class="center">${sign?'Sudah punya akun? <a href="#login">Masuk</a>':'Belum punya akun? <a href="#register">Daftar</a>'}</p></form>`,'auth')
}
function checkout(e){
 const t=e.tiket.find(x=>x.id===args[2]),n=+args[3]
 if(!t||!Number.isInteger(n)||n<1||n>t.kuota||n>500)return page(empty('Jumlah atau kategori tidak tersedia','Periksa tiket','event/'+key))
 page(`${heading('Periksa pesanan','Langkah 2 dari 3 · Checkout','event/'+key)}<form id="checkout" class="stack"><section class="panel">${summary(e)}${info('Kategori',esc(t.nama))}${info('Jumlah',n+' tiket')}${info('Harga per tiket',money(t.harga))}<div class="row total"><b>Total pembayaran</b><b>${money(t.harga*n)}</b></div></section><label>Metode pembayaran<select name="metode"><option>Transfer Bank (BCA)</option><option>Transfer Bank (Mandiri)</option><option>QRIS</option></select></label><div class="note">Pembayaran simulasi. Jangan transfer uang sungguhan. Bukti contoh akan diperiksa admin.</div><input type="hidden" name="category" value="${t.id}"><input type="hidden" name="harga" value="${t.harga}"><input type="hidden" name="count" value="${n}">${button('Konfirmasi pesanan')}</form>`)
}
function summary(e){return `<div class="summary"><img src="${e.poster}" alt=""><div><h3>${esc(e.nama)}</h3><small>${date(e.tanggal)} · ${time(e.tanggal)}</small><small>${esc(e.lokasi)}</small></div></div>`}

const listRows=rows=>rows.map(o=>`<a class="panel ord" href="#order/${o.id}"><div class="row"><b class="code">${esc(o.kode)}</b>${badge(o.status)}</div><div class="summary"><img alt="" src="${o.items[0].poster}"><div><h3>${esc(o.items[0].nama)}</h3><small>${admin?esc(o.pembeli)+' · ':''}${o.items[0].jumlah} tiket · ${esc(o.items[0].kategori)}</small></div>${I('right')}</div><div class="row"><b>${money(o.total)}</b><strong>${admin?'Lihat detail':({terverifikasi:'Lihat e-ticket',ditolak:'Kirim ulang bukti',menunggu_pembayaran:'Kirim bukti'})[o.status]||'Lihat detail'} ›</strong></div></a>`).join('')
function orderList(){
 page(`${heading(admin?'Pesanan & verifikasi':'Pesanan saya',admin?'Periksa bukti dan kelola status pembayaran.':'Pantau status pembayaran dan buka tiket digital.')}<div class="pair block">${search(admin?'Kode, pembeli, atau konser':'Kode atau nama konser')}<select aria-label="Filter status" id="status"><option value="">Semua status</option>${Object.entries(states).slice(0,6).map(([s,t])=>`<option value="${s}">${t}</option>`).join('')}</select></div><div id="list" class="stack"></div>`,'medium')
 $('#status').value=key||''
 const show=()=>{let q=$('#search').value.trim().toLowerCase(),s=$('#status').value;$('#list').innerHTML=listRows(orders.filter(o=>(!s||o.status===s)&&(o.kode+' '+o.pembeli+' '+o.items[0].nama).toLowerCase().includes(q)))||empty('Tidak ada pesanan',admin?'Kembali ke dashboard':'Cari konser',admin?'admin':'home')}
 $('#search').oninput=show;$('#status').onchange=show;show()
}
function proof(src,mime,title='Bukti pembayaran'){
 return `<div class="row proof-heading"><h3>${title}</h3><a target="_blank" rel="noopener" href="${esc(src)}">Buka berkas &nearr;</a></div>
 ${mime==='application/pdf'?'<div class="receipt" aria-live="polite"><small>Memuat pratinjau PDF…</small></div>':`<img class="proof" src="${esc(src)}" alt="${title}">`}`
}
async function previewPdf(container,source){
 let task
 try{
  const pdf=await import('/pdfjs/pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc='/pdfjs/pdf.worker.min.mjs'
  const bytes=source instanceof File?await source.arrayBuffer():await (await fetch(source)).arrayBuffer()
  if(!container.isConnected)return
  task=pdf.getDocument({data:bytes,isEvalSupported:false,useWasm:false,maxImageSize:24000000})
  const doc=await task.promise,page=await doc.getPage(1)
  const {width,height}=page.getViewport({scale:1})
  const viewport=page.getViewport({scale:Math.min(1600/width,2200/height)})
  const canvas=document.createElement('canvas')
  canvas.width=Math.ceil(viewport.width)
  canvas.height=Math.ceil(viewport.height)
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label','Pratinjau bukti pembayaran, halaman pertama')
  await page.render({canvas,viewport}).promise
  container.replaceChildren(canvas)
  if(doc.numPages>1){
   const note=document.createElement('small')
   note.textContent=`Halaman 1 dari ${doc.numPages}. Pilih “Buka berkas” untuk melihat semua halaman.`
   container.append(note)
  }
 }catch{
  container.textContent='Pratinjau PDF tidak tersedia. Pilih “Buka berkas” untuk melihat dokumen.'
 }finally{
  await task?.destroy()
 }
}
function orderView(o){
 const pending=['ditolak','menunggu_pembayaran'].includes(o.status),verified=o.status==='terverifikasi',reviewable=admin&&o.status==='menunggu_verifikasi'&&o.mime
 const header=admin?'Periksa pembayaran':pending?'Kirim bukti pembayaran':'Detail pesanan'
 const suggestion=o.metode==='QRIS'?'Gunakan gambar bukti QRIS simulasi.':'Pilih bukti transfer contoh untuk '+esc(o.metode)+'.'
 const src='/api/proof/'+o.id
 page(`${heading(header,!admin&&pending?'Langkah 3 dari 3 · Pembayaran':'',admin?'adminorders':'orders','Daftar pesanan')}<div class="stack"><section class="panel"><div class="row"><button class="copy" data-act="copy" data-code="${esc(o.kode)}">${esc(o.kode)} ${I('copy')}</button>${badge(o.status)}</div>${o.items.map(t=>summary(t)+info(esc(t.kategori)+' × '+t.jumlah,money(t.harga*t.jumlah))).join('')}${admin?info('Pembeli',esc(o.pembeli)):''}${info('Metode',esc(o.metode))}<div class="row total"><b>Total pembayaran</b><b>${money(o.total)}</b></div></section>
 ${o.alasan?`<div class="note red"><b>Alasan penolakan</b><br>${esc(o.alasan)}</div>`:''}
 ${pending&&!admin?`<form class="panel stack" id="proof"><h3>Instruksi pembayaran simulasi</h3><p>${suggestion} Jangan mengirim uang atau data rekening pribadi.</p><a href="/api/sample/${o.id}" download>${I('download')} Unduh contoh bukti PDF</a><label class="upload">${I('upload')} Pilih bukti pembayaran<small>JPG, PNG atau PDF · Maks. 5 MB</small><input type="file" name="file" accept="image/png,image/jpeg,application/pdf" required></label><div id="preview"></div>${button(o.status==='ditolak'?'Kirim ulang bukti':'Kirim bukti','upload')}<small>Selesaikan pembayaran simulasi dalam 24 jam setelah memesan atau setelah penolakan.</small></form><button class="danger" data-act="cancel">Batalkan pesanan</button>`:''}
 ${verified?`<div class="note">Pembayaran disetujui. Tiket tersedia di menu E-ticket.</div><a class="btn" href="#tickets/${o.id}">${I('ticket')} Lihat e-ticket</a>`:''}
 ${o.status==='menunggu_verifikasi'&&!admin?'<div class="note">Bukti terkirim. Tunggu keputusan admin. Halaman ini diperbarui otomatis.</div>':''}
 ${o.mime&&(admin||o.status==='menunggu_verifikasi')?`<section class="panel stack">${proof(src,o.mime)}</section>`:''}
 ${reviewable?`<button class="btn wide" data-act="approve">${I('check')} Setujui pembayaran</button><button class="btn secondary danger" data-act="reject">Tolak bukti</button>`:''}
 ${admin&&pending?'<div class="note">Menunggu pembeli mengirim bukti. Verifikasi belum tersedia.</div>':''}
 <a class="center" href="#${admin?'adminorders':'orders'}">${admin?'Semua pesanan':'Lihat pesanan saya'}</a></div>`)
 if($('.receipt'))previewPdf($('.receipt'),src)
}
function tickets(){
 const ts=orders.filter(o=>!key||o.id===key).flatMap(o=>o.items.flatMap(d=>d.tickets.map(t=>({...t,d,o}))))
 page(`${heading(admin?'Kelola e-ticket':'Tiket digital',admin?'Cari kode tiket atau nama pemilik.':'Tunjukkan kode tiket saat memasuki acara.',key?'order/'+key:'')}${search('Cari tiket atau konser')}<div id="list" class="passes"></div>`,'medium')
 function show(){let s=$('#search').value.trim().toLowerCase()
 $('#list').innerHTML=ts.filter(t=>(t.kode+' '+t.o.pembeli+' '+t.d.nama).toLowerCase().includes(s)).map(t=>`<article class="pass"><img class="banner" src="${t.d.poster}" alt=""><section><div class="row"><h3>${esc(t.d.nama)}</h3>${badge(t.status)}</div><p>${date(t.d.tanggal)} · ${time(t.d.tanggal)}<br>${esc(t.d.lokasi)}</p>${info('Kategori',esc(t.d.kategori))}${info('Pemilik',esc(t.o.pembeli))}</section><div class="stub">${t.status==='aktif'?`<img class="qr" src="/api/ticket/${t.id}" alt="Kode QR tiket">`:''}<b class="code">${esc(t.kode)}</b><small>${esc(t.o.kode)}</small>${t.status==='aktif'?`<a class="btn wide" href="/api/ticket/${t.id}/pdf" download>${I('download')} Unduh e-ticket</a>`:''}${admin?`<button class="btn secondary wide" data-act="toggleTicket" data-id="${t.id}" data-active="${t.status}">${t.status==='aktif'?'Nonaktifkan':'Aktifkan'} tiket</button>`:''}</div></article>`).join('')||empty('Belum ada tiket yang sesuai','Lihat pesanan',admin?'adminorders':'orders')}
 $('#search').oninput=show;show()
}
function dashboard(){
 const active=events.filter(e=>e.status==='aktif'&&e.tanggal>Date.now()).length
 const pending=orders.filter(o=>o.status==='menunggu_verifikasi').length
 page(`<div class="row"><div><small class="over">Area admin</small><h1>Dashboard</h1></div><a href="#form" class="btn small">${I('plus')} Tambah konser</a></div><div class="stats">${[['music',active,'Konser aktif','konser'],['orders',orders.length,'Pesanan','adminorders'],['clock',pending,'Perlu verifikasi','adminorders/menunggu_verifikasi']].map(([icon,n,label,url])=>`<a href="#${url}" class="panel">${I(icon)}<b>${n}</b>${label}</a>`).join('')}</div><div class="row block"><h2>Pesanan terbaru</h2><a href="#adminorders">Lihat semua</a></div><div class="stack">${listRows(orders.slice(0,5))||empty('Belum ada pesanan')}<a class="btn secondary" href="#konser">Kelola konser & kuota</a></div>`,'medium')
}
function manage(){
 page(`<div class="row"><h1>Konser & kuota</h1><a href="#form" class="btn small">${I('plus')} Tambah konser</a></div><p class="lead">Atur kategori, harga, dan stok tiket.</p><div class="stack">${events.slice().reverse().map(e=>`<section class="panel">${summary(e)}<div class="row">${badge(e.tanggal<Date.now()?'kedaluwarsa':e.status)}<small>${avail(e)} tiket tersisa</small></div>${e.tiket.map(t=>info(esc(t.nama)+' · '+money(t.harga),t.kuota+' tersisa')).join('')}<div class="row block"><a href="#form/${e.id}">${I('edit')} Ubah konser & kuota</a>${e.tanggal>Date.now()?`<button class="soft" data-act="toggle" data-id="${e.id}" data-active="${e.status}">${e.status==='aktif'?'Nonaktifkan':'Aktifkan'}</button>`:''}</div></section>`).join('')}</div>`,'medium')
}
function catRow(t={}){
 return `<div class="catrow" data-id="${t.id||''}" data-stock="${t.kuota??0}">${field('Kategori','category','text',t.nama||'','maxlength="35"') }${field('Harga (Rp)','price','number',t.harga??'','min="1" max="100000000"')}${field('Sisa kuota','stock','number',t.kuota??'','min="0" max="1000000"')}<button type="button" data-act="remove" aria-label="Hapus kategori">${I('close')}</button></div>`
}
function edit(e){
 page(`${heading(e?'Ubah konser':'Tambah konser','Data acara dan kategori tiket','konser')}<form class="stack" id="concert"><div class="panel stack">${field('Nama konser','nama','text',e?.nama,'maxlength="85" minlength="2"')}${field('Tanggal & waktu (WIB)','tanggal','datetime-local',e?iso(e.tanggal):'')}${field('Lokasi','lokasi','text',e?.lokasi,'placeholder="Nama tempat, Kota" maxlength="130"')}<label>Deskripsi<textarea name="deskripsi" required maxlength="2000" minlength="3" rows="4">${esc(e?.deskripsi)}</textarea></label><label>Poster JPG atau PNG (maks. 5 MB)<input type="file" name="file" accept="image/jpeg,image/png"></label><div id="preview"><img class="proof" alt="Poster" src="${e?.poster||'/img/pesta-pora.jpg'}"></div></div><div class="panel stack"><h2>Kategori tiket</h2><div id="cats">${(e?.tiket||[{nama:'Regular'}]).map(catRow).join('')}</div><button type="button" class="soft" data-act="add">${I('plus')} Tambah kategori</button><small>Kuota adalah jumlah yang masih bisa dibeli. Menghapus kategori menutup penjualan tanpa menghapus pesanan lama.</small></div>${button(e?'Simpan perubahan':'Simpan konser','check')}</form>`,'medium')
}

async function load(){
 const n=++ver;dlg.close();window.scrollTo(0,0)
 if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}
 args=location.hash.slice(1).split('/');route=args[0]||'home';key=args[1]||''
 try{
 const data=await api('home');if(n!==ver)return
 user=data.user;events=data.concerts;admin=user?.role==='admin'
 if(route==='home')returnTo=''; if(!user&&!['home','login','register','event'].includes(route)){returnTo=args.join('/');return nav('login')}
 if(user&&['login','register'].includes(route))return nav(admin?'admin':'home')
 if(!admin&&['admin','adminorders','konser','form'].includes(route))return nav('home')
 if(admin&&['orders','checkout','payment'].includes(route))return nav('admin')
 shell()
 const e=events.find(x=>x.id===key)
 if(['admin','orders','order','payment','adminorders','tickets'].includes(route)){
  const arr=await api('orders'+(['order','payment'].includes(route)&&key?'/'+key:''));if(n!==ver)return;orders=arr
 }
 if(['event','checkout'].includes(route)&&!e||route==='form'&&key&&!e)return page(empty('Konser tidak ditemukan'))
 switch(route){
  case 'home':catalog();break
  case 'event':detail(e);if(admin){document.querySelector('#choose').innerHTML='<h2>Area admin</h2><a class="btn" href="#form/'+key+'">Ubah konser dan kuota</a>'}break
  case 'login':case 'register':auth(route==='register');break
  case 'checkout':checkout(e);break
  case 'orders':case 'adminorders':orderList();break
  case 'payment':case 'order':if(orders[0]?.id===key)orderView(orders[0]);else page(empty('Pesanan tidak ditemukan'));break
  case 'tickets':tickets();break
  case 'admin':dashboard();break
  case 'konser':manage();break
  case 'form':edit(e);break
  default:page(empty('Halaman tidak ditemukan'))
 }
 }catch(e){console.error(e);page(empty(e.message,'Coba lagi',location.hash.slice(1)))}
}
async function lock(fn){
 if(busy)return;busy=true
 try{await fn()}catch(e){toast(e.message)}finally{busy=false}
}
async function readFile(f){
 if(!f?.size||f.size>5*1024*1024)throw Error('Pilih berkas maksimal 5 MB.')
 return new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve({base64:reader.result.split(',')[1]});reader.onerror=()=>reject(Error('Berkas tidak dapat dibaca.'));reader.readAsDataURL(f)})
}
let previewURL
document.addEventListener('change',ev=>{
 if(ev.target.type!=='file')return
 const f=ev.target.files[0],preview=$('#preview')
 if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}
 preview.replaceChildren()
 if(!f)return
 if(f.size>5242880){ev.target.value='';return toast('Berkas melebihi 5 MB.')}
 const isProof=ev.target.form.id==='proof'
 if(!['image/png','image/jpeg'].includes(f.type)&&!(isProof&&f.type==='application/pdf')){
  ev.target.value='';return toast(isProof?'Pilih JPG, PNG atau PDF.':'Pilih JPG atau PNG.')
 }
 previewURL=URL.createObjectURL(f)
 preview.innerHTML=isProof?proof(previewURL,f.type,'Pratinjau bukti'):`<img class="proof" alt="Pratinjau" src="${previewURL}">`
 if(f.type==='application/pdf')previewPdf(preview.querySelector('.receipt'),f)
})
document.addEventListener('submit',ev=>{
 ev.preventDefault();let form=ev.target;if(['choose','filters'].includes(form.id))return
 const b=Object.fromEntries(new FormData(form))
 lock(async()=>{
 switch(form.id){
  case 'auth':{
   let res=await api(route,b);
   if(route==='register'){toast('Akun berhasil didaftarkan. Silakan masuk.');nav('login');break}
   const dest=returnTo;returnTo='';nav(res.role==='admin'?'admin':dest||'home');break}
 case 'checkout':{let o=await api('book',{...b,count:+b.count,harga:+b.harga});nav('payment/'+o.id);break}
 case 'proof':await api('proof/'+key,await readFile(b.file));toast('Bukti berhasil dikirim.');nav('order/'+key);break
 case 'review':await api('review/'+key,{accept:b.decision==='yes',note:b.note});toast(b.decision==='yes'?'Pembayaran disetujui. Tiket diterbitkan.':'Bukti ditolak.');await load();break
 case 'cancel':await api('cancel/'+key,{});toast('Pesanan dibatalkan. Kuota dikembalikan.');await load();break
 case 'concert':{
 const tiket=$$('.catrow').map(c=>({id:c.dataset.id,awal:+c.dataset.stock,nama:c.querySelector('[name=category]').value,harga:+c.querySelector('[name=price]').value,kuota:+c.querySelector('[name=stock]').value}))
 await api('concert/'+key,{nama:b.nama,tanggal:Date.parse(b.tanggal+':00+07:00'),deskripsi:b.deskripsi,lokasi:b.lokasi,tiket,file:b.file.size?await readFile(b.file):null});toast('Konser berhasil disimpan.');nav('konser');break}
 }
 })
})
document.addEventListener('click',ev=>{
 const a=ev.target.closest('a')
 if(a&&a.hash&&a.hash===location.hash){ev.preventDefault();load();return}
 const el=ev.target.closest('[data-act]');if(!el)return
 const {act,id,active,code}=el.dataset
 switch(act){
 case 'menu':pop(user?esc(user.nama):'Ticketyn',`<div class="stack block">${user?`<span>${esc(user.email)}</span>${admin?'<a href="#admin">Dashboard admin</a><a href="#home">Lihat katalog</a>':'<a href="#orders">Pesanan saya</a>'}<a href="#tickets">E-ticket</a><button class="btn secondary" data-act="logout">${I('logout')} Keluar</button>`:'<a href="#login" class="btn">Masuk</a><a href="#register" class="btn secondary">Daftar</a>'}</div>`);break
 case 'close':dlg.close();break
 case 'eye':$('#pw').type=$('#pw').type==='password'?'text':'password';break
 case 'logout':lock(async()=>{await api('logout',{});orders=[];returnTo='';nav('home')});break
 case 'next':case 'prev':slide=(slide+(act==='next'?1:-1)+events.length)%events.length;$('.hero').innerHTML=hero();break
 case 'copy':lock(async()=>{await navigator.clipboard.writeText(code);toast('Kode pesanan disalin.')});break
 case 'approve':case 'reject':{
 const yes=act==='approve'
 pop(yes?'Setujui pembayaran?':'Tolak bukti',`<form id="review"><input type="hidden" name="decision" value="${yes?'yes':'no'}">${yes?'<p>Pastikan nominal dan bukti sesuai. E-ticket akan langsung diterbitkan.</p>':'<label>Alasan penolakan<textarea name="note" required minlength="3" maxlength="400" rows="4"></textarea></label>'}${button(yes?'Setujui dan terbitkan tiket':'Kirim alasan penolakan','check')}</form>`);break}
 case 'cancel':pop('Batalkan pesanan?',`<form id="cancel"><p>Kuota tiket akan dikembalikan.</p>${button('Ya, batalkan','check')}</form>`);break
 case 'toggle':case 'toggleTicket':lock(async()=>{await api((act==='toggle'?'active/':'ticket/')+id,{active:active!=='aktif'});toast('Status berhasil diubah.');await load()});break
 case 'add':$('#cats').insertAdjacentHTML('beforeend',catRow());break
 case 'remove':if($$('.catrow').length===1)toast('Harus ada minimal satu kategori.');else el.closest('.catrow').remove();break
 }
})
window.onhashchange=load
window.addEventListener('pageshow',e=>{if(e.persisted)load()})
setInterval(async()=>{
 if(document.hidden||busy||dlg.open||!['order','payment','orders','adminorders','admin','tickets'].includes(route)||$('input:focus')||$('#search')?.value)return
 let n=ver
 try{
  const arr=await api('orders'+(['order','payment'].includes(route)?'/'+key:''))
  if(n===ver&&JSON.stringify(arr)!==JSON.stringify(orders))load()
 }catch{}
},6000)
load()

