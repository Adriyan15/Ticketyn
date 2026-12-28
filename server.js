'use strict';
const { DatabaseSync } = require('node:sqlite');
const {randomUUID:id,randomBytes,createHash} = require('node:crypto');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const bcrypt=require('./vendor/bcrypt'),QR=require('./vendor/QRCode');
const {PDFDocument,StandardFonts,rgb}=require('./vendor/pdf-lib.min');
const host='127.0.0.1', port=Number(process.env.TICKETYN_PORT||4317);
const base=path.join(__dirname,'public'), dir=process.env.TICKETYN_DATA||path.join(__dirname,'data');
fs.mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(path.join(dir,'dev.db'));
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
db.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
db.exec('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id TEXT REFERENCES users, expires INTEGER);'+
'CREATE TABLE IF NOT EXISTS files(file_id TEXT PRIMARY KEY,mime TEXT NOT NULL,content BLOB NOT NULL);'+
'CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY,v TEXT);'+
'CREATE INDEX IF NOT EXISTS userOrders ON orders(user_id);');
const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
function tx(f){db.exec('BEGIN IMMEDIATE');try{let v=f();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}}
function ok(cond,msg='Masukan tidak valid.',status=400){if(!cond)throw Object.assign(new Error(msg),{status})}
function str(v,min=1,max=120){ok(typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max,'Lengkapi isian dengan panjang yang sesuai.');return v.trim()}
function num(v,min=0,max=1000000){ok(Number.isSafeInteger(v)&&v>=min&&v<=max,'Angka di luar batas.');return v}
const uang=n=>'Rp'+n.toLocaleString('id-ID'), rand=()=>randomBytes(5).toString('hex').toUpperCase();
const day=86400000, zone='Asia/Jakarta', dateText=t=>new Date(t).toLocaleString('id-ID',{timeZone:zone,day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})+' WIB';
const demoImgs=['synchronize-fest','java-jazz','dwp','pesta-pora'].map(x=>'/img/'+x+'.jpg');
function img(url){return demoImgs.includes(url)||/^\/poster\/[a-f0-9-]{36}$/.test(url)?url:demoImgs[3]}
function file(mime,content){const k=id();run('INSERT INTO files VALUES(?,?,?)',k,mime,content);return k}
function decode(b,poster=false){
 ok(typeof b?.base64==='string'&&b.base64.length<=7000000,'Ukuran berkas maksimal 5 MB.');
 let data=Buffer.from(b.base64,'base64');ok(data.length<=5242880&&data.length>10,'Ukuran berkas tidak sesuai.');
 const hex=data.subarray(0,8).toString('hex');
 let type=hex.startsWith('ffd8ff')?'image/jpeg':hex==='89504e470d0a1a0a'?'image/png':!poster&&hex.startsWith('255044462d')?'application/pdf':null;
 ok(type,poster?'Poster harus JPG atau PNG.':'Bukti harus JPG, PNG, atau PDF.');
 return file(type,data)
}
function issue(order){
 for(let d of all('SELECT * FROM order_details WHERE order_id=?',order)){
  const n=one('SELECT count(*) n FROM e_tickets WHERE detail_id=?',d.detail_id).n;
  for(let i=n;i<d.jumlah;i++){const code='TKT-'+rand();run('INSERT INTO e_tickets VALUES(?,?,?,?,?,?)',id(),d.detail_id,code,code,'aktif',Date.now())}
 }
}
function book(uid,category,count,method,time=Date.now(),code='SP-'+new Date().getFullYear()+'-'+rand(),expected){
 num(count,1,500);ok(['Transfer Bank (BCA)','Transfer Bank (Mandiri)','QRIS'].includes(method),'Metode pembayaran tidak valid.');
 const cat=one("SELECT c.*,e.tanggal FROM ticket_categories c JOIN concerts e USING(concert_id) WHERE category_id=? AND e.status='aktif' AND c.status='tersedia'",category);
 ok(cat&&cat.tanggal>Date.now(),'Penjualan tiket ini sudah ditutup.',409);
 ok(expected===undefined||expected===cat.harga,'Harga sudah berubah. Periksa kembali sebelum memesan.',409);
 ok(run('UPDATE ticket_categories SET kuota=kuota-? WHERE category_id=? AND kuota>=?',count,category,count).changes,'Jumlah melebihi sisa kuota. Periksa ketersediaan terbaru.',409);
 let oid=id(),total=count*cat.harga;
 run('INSERT INTO orders VALUES(?,?,?,?,?,?)',oid,uid,code,time,total,'menunggu_pembayaran');
 run('INSERT INTO order_details VALUES(?,?,?,?,?,?)',id(),oid,category,count,cat.harga,total);
 run('INSERT INTO payments VALUES(?,?,?,?,?,?,?)',id(),oid,method,null,'menunggu_pembayaran',null,null);
 return oid
}
function submit(oid,fid){
 run("UPDATE payments SET bukti_pembayaran=?,status_pembayaran='menunggu_verifikasi',catatan_penolakan=NULL,waktu_verifikasi=NULL WHERE order_id=?",fid,oid);
 run("UPDATE orders SET status_pesanan='menunggu_verifikasi' WHERE order_id=?",oid);
}
function review(oid,accept,note){
 const p=one("SELECT * FROM payments JOIN files ON file_id=bukti_pembayaran WHERE order_id=? AND status_pembayaran='menunggu_verifikasi'",oid);
 ok(p,'Pembayaran sudah diproses atau bukti belum tersedia.',409);
 run('UPDATE payments SET status_pembayaran=?,catatan_penolakan=?,waktu_verifikasi=? WHERE order_id=?',accept?'disetujui':'ditolak',accept?null:str(note,3,400),Date.now(),oid);
 run('UPDATE orders SET status_pesanan=? WHERE order_id=?',accept?'terverifikasi':'ditolak',oid);
  if(accept)issue(oid)
}
function rejectReview(oid,note){
 const p=one("SELECT * FROM payments WHERE order_id=? AND status_pembayaran='menunggu_verifikasi'",oid);
 ok(p,'Pembayaran sudah diproses atau bukti belum tersedia.',409);
 const details=all("SELECT category_id,jumlah FROM order_details WHERE order_id=?",oid);
 for(const d of details)run('UPDATE ticket_categories SET kuota=kuota+? WHERE category_id=?',d.jumlah,d.category_id);
 run("UPDATE payments SET status_pembayaran='ditolak',catatan_penolakan=?,waktu_verifikasi=? WHERE order_id=?",str(note,3,400),Date.now(),oid);
 run("UPDATE orders SET status_pesanan='ditolak' WHERE order_id=?",oid);
}
function release(oid,state){
 for(const r of all("SELECT category_id,jumlah FROM order_details WHERE order_id=?",oid))
  run('UPDATE ticket_categories SET kuota=kuota+? WHERE category_id=?',r.jumlah,r.category_id);
 run('UPDATE orders SET status_pesanan=? WHERE order_id=?',state,oid);
 run('UPDATE payments SET status_pembayaran=? WHERE order_id=?',state,oid)
}
function expire(){
 const ids=all("SELECT order_id FROM orders WHERE status_pesanan IN ('menunggu_pembayaran','ditolak') AND tanggal_pesan<? AND kode_pesanan LIKE 'SP-%' AND COALESCE((SELECT waktu_verifikasi FROM payments WHERE order_id=orders.order_id),tanggal_pesan)<?",Date.now()-day,Date.now()-day);
 if(ids.length)tx(()=>{for(let r of ids)if(one("SELECT 1 FROM orders WHERE order_id=? AND status_pesanan IN ('menunggu_pembayaran','ditolak')",r.order_id))release(r.order_id,'kedaluwarsa')})
}
function updateConcert(b,cid){
 let when=num(b.tanggal,1,8640000000000000),name=str(b.nama,2,85),location=str(b.lokasi,2,130),desc=str(b.deskripsi,3,2000);
 let old=cid&&one('SELECT * FROM concerts WHERE concert_id=?',cid);if(cid)ok(old,'Konser tidak ditemukan.',404);
 ok(when>Date.now()||old?.tanggal===when,'Pilih tanggal konser yang akan datang.');
 const key=cid||id(),poster=b.file?'/poster/'+decode(b.file,true):img(b.poster||old?.poster_url);
 ok(Array.isArray(b.tiket)&&b.tiket.length>0&&b.tiket.length<=30,'Sediakan sedikitnya satu kategori.');
 if(old)run('UPDATE concerts SET nama_konser=?,tanggal=?,lokasi=?,deskripsi=?,poster_url=? WHERE concert_id=?',name,when,location,desc,poster,key);
 else run('INSERT INTO concerts VALUES(?,?,?,?,?,?,?)',key,name,desc,when,location,poster,'aktif');
 const ids=[],names=new Set();
 for(let t of b.tiket){
  const cat=t.id||id(),n=str(t.nama,1,35),price=num(t.harga,1,100000000),stock=num(t.kuota);
  ok(!names.has(n.toLowerCase())&&!ids.includes(cat),'Kategori ganda. Gunakan nama berbeda.');names.add(n.toLowerCase());ids.push(cat);
  if(t.id){
   let current=one('SELECT * FROM ticket_categories WHERE category_id=? AND concert_id=?',cat,key);
   ok(current&&current.kuota===t.awal,'Kuota berubah. Muat ulang sebelum menyimpan.',409);
   run("UPDATE ticket_categories SET nama_kategori=?,harga=?,kuota=?,status='tersedia' WHERE category_id=?",n,price,stock,cat)
  }else run('INSERT INTO ticket_categories VALUES(?,?,?,?,?,?)',cat,key,n,price,stock,'tersedia')
 }
 for(let t of all("SELECT * FROM ticket_categories WHERE concert_id=? AND status='tersedia'",key))if(!ids.includes(t.category_id))run("UPDATE ticket_categories SET status='nonaktif' WHERE category_id=?",t.category_id);
 return key
}
// Only these original demonstration files get a refreshed preview.
const demoProofs=new Map([
 ['SP-2026-001','a94cc30ed028163d6536b5a83c8ca34ea4eec468a0d99c4f2497d56342c44612'],
 ['SP-2026-002','0dd0b48c7b46412c168724971c30cd966fc8f942f94759558c3b9b4425ceb789'],
 ['SP-2026-003','8ff4b1cb931a7940924f538184a7ae0803af81b925e066047ce713af8db2210c']
]);
function receipt(o){
 return pdf(o?[o.items[0].nama,o.kode,o.metode,uang(o.total)]:['Demo Ticketyn','CONTOH','Transfer simulasi','Rp0'])
}
async function pdf(lines,code){
 const doc=await PDFDocument.create(),h=code?640:320,p=doc.addPage([500,h]);
 const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const ink=rgb(.055,.1,.21),blue=rgb(.12,.31,.82),muted=rgb(.31,.38,.49),white=rgb(1,1,1),pale=rgb(.93,.96,1);
 function box(x,top,width,height,color){p.drawRectangle({x,y:h-top-height,width,height,color})}
 function text(value,x,top,size,width,color=ink,font=bold,center=false){
  const str=String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^ -~]/g,' ');
  size=Math.min(size,width/Math.max(1,font.widthOfTextAtSize(str,1)));
  if(center)x-=font.widthOfTextAtSize(str,size)/2;
  p.drawText(str,{x,y:h-top,size,font,color})
 }
 function field(label,value,x,top,width){
  text(label,x,top,10,width,muted);
  text(value,x,top+22,15,width)
 }
 box(0,0,500,58,ink);
 p.drawSvgPath('M3 10Q3 6 7 6H29Q33 6 33 10V15a3 3 0 0 0 0 6v5q0 4-4 4H7q-4 0-4-4v-5a3 3 0 0 0 0-6Z',{x:22,y:h-9,scale:1.1,color:blue});
 text('T',42,36,20,30,white,bold,true);text('Ticketyn',68,37,22,170,white);
 const title=code?'E-TICKET KONSER':'BUKTI PEMBAYARAN';
 text(title,474-bold.widthOfTextAtSize(title,11),33,11,155,white);
 if(!code){
  box(24,76,452,77,pale);
  text('TOTAL PEMBAYARAN',40,99,10,220,blue);
  text(lines[3],40,134,29,300);
  box(366,101,92,26,blue);text('SIMULASI',412,118,10,80,white,bold,true);
  field('KONSER',lines[0],26,181,245);field('KODE PESANAN',lines[1],295,181,178);
  field('METODE PEMBAYARAN',lines[2],26,232,448);
  box(26,274,448,1,pale);
  text('Bukti simulasi untuk verifikasi admin. Tidak ada transfer dana.',26,298,11,448,muted,regular)
 }else{
  text('KONSER',26,91,10,200,blue);text(lines[0],26,127,28,448);
  field('TANGGAL & WAKTU',lines[1],26,164,448);
  field('LOKASI',lines[2],26,218,448);
  box(24,262,452,72,pale);
  field('KATEGORI',lines[3],36,287,110);field('PEMILIK',lines[4],160,287,142);field('PESANAN',lines[5],318,287,145);
  for(let x=24;x<476;x+=10)box(x,357,5,1,muted);
  const qr=new QR(0,1);qr.addData(code);qr.make();
  // Keep at least four blank modules between the QR and the surrounding text.
  const n=qr.getModuleCount(),w=212/(n+8);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))box(250+(x-n/2)*w,464+(y-n/2)*w,w+.05,w+.05,ink);
  text(code,250,583,18,430,blue,bold,true);
  text('SIMULASI AKADEMIK / TIDAK BERLAKU UNTUK KONSER NYATA',250,619,10,450,muted,bold,true)
 }
 return Buffer.from(await doc.save())
}
async function init(){
 if(one("SELECT 1 FROM settings WHERE k='ticketyn-v1'"))return;
 const receipts=await Promise.all(['Jakarta Sound Week','Bandung Night Live','StagePass Festival'].map((n,i)=>pdf([n,'SP-2026-00'+(i+1),'Transfer Bank (BCA)',uang([150000,120000,200000][i])])));
 tx(()=>{
  if(one("SELECT 1 FROM settings WHERE k='ticketyn-v1'"))return;
  for(let [who,role]of [['nadia','buyer'],['raka','admin']]){
   const email=who+'@ticketyn.test';
   if(!one('SELECT 1 FROM users WHERE email=?',email))run('INSERT INTO users VALUES(?,?,?,?,?)',id(),who==='nadia'?'Nadia':'Raka',email,bcrypt.hashSync(who+'123',10),role)
  }
  const uid=one("SELECT user_id FROM users WHERE email='nadia@ticketyn.test'").user_id;
  const year=new Date().getUTCFullYear()+1;
  const shows=[
   ['Jakarta Sound Week','Gambir Expo Kemayoran, Jakarta','Satu panggung, beragam warna musik. Nikmati penampilan musisi pop, rock, dan alternatif pilihan dalam perayaan musik Jakarta.',150000,0,16],
   ['Bandung Night Live','Sabuga, Bandung','Malam intim bersama solois dan band indie Bandung. Nikmati aransemen akustik, pop, dan jazz di panggung yang hangat.',120000,1,6],
   ['StagePass Festival','JIExpo Kemayoran, Jakarta','Festival elektronik bersama DJ dan produser lokal. Rasakan tata cahaya dan set musik elektronik hingga malam.',200000,2,20]];
  shows.forEach(([nama,lokasi,deskripsi,harga,mo,d],i)=>{
   const c=updateConcert({nama,lokasi,deskripsi,tanggal:Date.UTC(year,mo,d,12),poster:demoImgs[i],tiket:['Regular','Festival','VIP'].map((nama,j)=>({nama,harga:harga+[0,125000,300000][j],kuota:[43,18,6][j]}))});
   let oid=book(uid,one("SELECT category_id FROM ticket_categories WHERE concert_id=? AND nama_kategori='Regular'",c).category_id,1,'Transfer Bank (BCA)',Date.now()-i*3600000,'SP-2026-00'+(i+1));
   submit(oid,file('application/pdf',receipts[i]));if(i>0)review(oid,i===1,'Nominal pada contoh bukti belum sesuai. Silakan unggah ulang.')
  });
  // Lengkapi tiket yang belum terbit tanpa mengubah kode yang sudah ada.
  for (const o of all("SELECT order_id FROM orders JOIN payments USING(order_id) WHERE status_pesanan='terverifikasi' AND status_pembayaran='disetujui'")) issue(o.order_id);
  run("INSERT INTO settings VALUES('ticketyn-v1','1')")
 })
}

function concerts(admin){
 const list=all('SELECT concert_id id,nama_konser nama,deskripsi,tanggal,lokasi,poster_url poster,status FROM concerts ORDER BY tanggal');
 return list.filter(e=>admin||e.status==='aktif'&&e.tanggal>Date.now()).map(e=>({...e,poster:img(e.poster),tiket:all("SELECT category_id id,nama_kategori nama,harga,kuota FROM ticket_categories WHERE concert_id=? AND status='tersedia' ORDER BY harga",e.id)}))
}
const orderSQL="SELECT o.order_id id,o.user_id uid,kode_pesanan kode,tanggal_pesan waktu,total_harga total,status_pesanan status,nama pembeli,metode,catatan_penolakan alasan,waktu_verifikasi cek,mime FROM orders o JOIN users USING(user_id) JOIN payments USING(order_id) LEFT JOIN files ON file_id=bukti_pembayaran ";
function orders(u,oid){
 let sql=orderSQL+'WHERE 1=1',args=[];
 if(u.role!=='admin'){sql+=' AND o.user_id=?';args.push(u.user_id)}
 if(oid){sql+=' AND o.order_id=?';args.push(oid)}
 return all(sql+' ORDER BY tanggal_pesan DESC',...args).map(o=>{
  const items=all('SELECT d.detail_id id,c.nama_konser nama,c.lokasi,c.tanggal,c.poster_url poster,t.nama_kategori kategori,d.jumlah,d.harga_tiket harga FROM order_details d JOIN ticket_categories t USING(category_id) JOIN concerts c USING(concert_id) WHERE d.order_id=?',o.id);
  o.items=items.map(d=>({...d,poster:img(d.poster),tickets:o.status==='terverifikasi'?all('SELECT ticket_id id,ticket_code kode,ticket_status status FROM e_tickets WHERE detail_id=?',d.id):[]}));
  delete o.uid;return o
 })
}
const digest=s=>createHash('sha256').update(s).digest('hex');
const attempts=new Map();
async function api(req,res,p,b){
 const key=digest((req.headers.cookie||'').match(/(?:^|;\s*)ticketyn=([0-9a-f]+)/)?.[1]||'');
 const user=one('SELECT u.user_id,u.nama,u.role,u.email FROM sessions s JOIN users u USING(user_id) WHERE token=? AND expires>?',key,Date.now());
 const admin=user?.role==='admin',get=req.method==='GET';
 function send(data){res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(data))}
 function binary(data,mime,name){res.setHeader('Content-Type',mime);if(name)res.setHeader('Content-Disposition','attachment; filename="'+name.replace(/[^A-Za-z0-9._-]/g,'')+'"');res.end(data)}
 if(get&&p[0]==='poster'){
  let f=one("SELECT * FROM files JOIN concerts ON poster_url='/poster/'||file_id WHERE file_id=? AND mime LIKE 'image/%'",p[1]);ok(f,'Poster tidak ditemukan.',404);

  return binary(f.content,f.mime)
 }
 expire();
 const action=p[1],oid=p[2]||'';
 if(get&&action==='home')return send({user,concerts:concerts(admin)});
 if(!get&&['login','register'].includes(action)){
  const email=str(b.email,3,140).toLowerCase(),pw=b.password;
  ok(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&typeof pw==='string'&&pw.length>0&&Buffer.byteLength(pw)<=72,'Periksa email dan kata sandi.');
  const recent=(attempts.get(email)||[]).filter(t=>t>Date.now()-60000);
  ok(recent.length<10,'Terlalu banyak percobaan. Tunggu satu menit.',429);
  attempts.set(email,recent.concat(Date.now()));
  let u=one('SELECT * FROM users WHERE email=? COLLATE NOCASE',email);
  if(action==='register'){
   ok(!u,'Email sudah terdaftar. Silakan masuk.');ok(pw.length>=8,'Gunakan minimal 8 karakter.');
   const hash=await bcrypt.hash(pw,10);
   u={user_id:id(),role:'buyer'};ok(run("INSERT OR IGNORE INTO users VALUES(?,?,?,?,'buyer')",u.user_id,str(b.nama,2,64),email,hash).changes,'Email sudah terdaftar.');
   return send({role:'buyer'});
  }else ok(u&&await bcrypt.compare(pw,u.password_hash),'Email atau kata sandi salah.',401);
  attempts.delete(email);
  const token=randomBytes(32).toString('hex');run('DELETE FROM sessions WHERE expires<=? OR token=?',Date.now(),key);
  run('INSERT INTO sessions VALUES(?,?,?)',digest(token),u.user_id,Date.now()+day*7);
  res.setHeader('Set-Cookie','ticketyn='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800');return send({role:u.role})
 }
 if(!get&&action==='logout'){run('DELETE FROM sessions WHERE token=?',key);res.setHeader('Set-Cookie','ticketyn=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/');return send({})}
 ok(user,'Silakan masuk terlebih dahulu.',401);
 if(get&&action==='orders')return send(orders(user,oid));
 if(get&&action==='sample'){
  const o=oid&&orders(user,oid)[0];
  return binary(await receipt(o),'application/pdf','contoh-bukti.pdf')
 }
 if(get&&action==='proof'){
  const order=oid&&orders(user,oid)[0];
  ok(order,'Pesanan tidak ditemukan.',404);
  const f=one('SELECT * FROM files JOIN payments ON file_id=bukti_pembayaran WHERE order_id=?',oid);
  ok(f,'Bukti tidak ditemukan.',404);
  if(demoProofs.has(order.kode)&&demoProofs.get(order.kode)===createHash('sha256').update(f.content).digest('hex'))return binary(await receipt(order),f.mime);
  return binary(f.content,f.mime)
 }
 if(get&&action==='ticket'){
  const t=one("SELECT ticket_code,ticket_status,nama,nama_konser,kode_pesanan,nama_kategori,tanggal,lokasi,user_id FROM e_tickets JOIN order_details USING(detail_id) JOIN orders USING(order_id) JOIN users USING(user_id) JOIN ticket_categories USING(category_id) JOIN concerts USING(concert_id) WHERE ticket_id=? AND status_pesanan='terverifikasi'",oid);
  ok(t&&(admin||t.user_id===user.user_id),'Tiket tidak ditemukan.',404);ok(t.ticket_status==='aktif','Tiket nonaktif.');
  if(p[3]==='pdf')return binary(await pdf([t.nama_konser,dateText(t.tanggal),t.lokasi,t.nama_kategori,t.nama,t.kode_pesanan],t.ticket_code),'application/pdf',t.ticket_code+'.pdf');
  let q=new QR(0,1);q.addData(t.ticket_code);q.make();let s=q.getModuleCount(),a='';
  for(let y=0;y<s;y++)for(let x=0;x<s;x++)if(q.isDark(y,x))a+='M'+x+' '+y+'h1v1h-1z';
  return binary('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 '+(s+8)+' '+(s+8)+'" shape-rendering="crispEdges"><path d="'+a+'"/></svg>','image/svg+xml')
 }
 ok(!get,'Tidak ditemukan.',404);
 if(action==='book'){
  ok(!admin,'Masuk dengan akun pembeli.',403);num(b.harga,1,100000000);
  return send({id:tx(()=>book(user.user_id,str(b.category),b.count,b.metode,Date.now(),undefined,b.harga))})
 }
 if(action==='proof'||action==='cancel'){
  ok(!admin&&oid,'Akses ditolak.',403);
  tx(()=>{const o=orders(user,oid)[0];ok(o&&['menunggu_pembayaran','ditolak'].includes(o.status),'Pesanan tidak dapat diubah.',409);
   if(action==='cancel')release(oid,'dibatalkan');else submit(oid,decode(b))
  });return send({})
 }
 ok(admin,'Hanya admin yang dapat mengakses halaman ini.',403);
 if(action==='concert')return send({id:tx(()=>updateConcert(b,oid))});
 if(action==='active'){ok(typeof b.active==='boolean'&&run('UPDATE concerts SET status=? WHERE concert_id=?',b.active?'aktif':'nonaktif',oid).changes,'Konser tidak ditemukan.');return send({})}
  if(action==='review'){
   ok(typeof b.accept==='boolean');
   if(b.accept) tx(()=>review(oid,true,b.note));
   else rejectReview(oid,b.note);
   return send({})
  }
 if(action==='ticket'){ok(typeof b.active==='boolean'&&run('UPDATE e_tickets SET ticket_status=? WHERE ticket_id=?',b.active?'aktif':'nonaktif',oid).changes,'Kode tidak ditemukan.');return send({})}
 ok(false,'Tidak ditemukan.',404)
}
const server=http.createServer(async(req,res)=>{
 try{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; object-src 'self'; base-uri 'none'; frame-ancestors 'self'");
  ok([host+':'+port,'localhost:'+port].includes(req.headers.host),'Alamat tidak sesuai.',403);
  const url=new URL(req.url,'http://'+req.headers.host),p=url.pathname.slice(1).split('/');
  let b={};ok(['GET','POST'].includes(req.method),'Metode tidak didukung.',405);
  if(req.method==='POST'){
   ok((!req.headers.origin||req.headers.origin==='http://'+req.headers.host)&&req.headers['content-type']?.split(';')[0]==='application/json','Permintaan tidak sesuai.',403);
   let data=[],len=0;for await(let chunk of req){len+=chunk.length;ok(len<=7100000,'Berkas terlalu besar.',413);data.push(chunk)}
   try{b=JSON.parse(Buffer.concat(data).toString())}catch{ok(false,'Format data tidak sesuai.')}
   ok(b&&typeof b==='object')
  }
  if(['api','poster'].includes(p[0]))return await api(req,res,p,b);
  const f=url.pathname==='/'?'index.html':p.join('/');
  ok(/^(index\.html|app\.js|style\.css|img\/[\w-]+\.jpg|fonts\/[\w-]+\.woff2|pdfjs\/pdf(\.worker)?\.min\.mjs)$/.test(f)&&fs.existsSync(path.join(base,f)),'Tidak ditemukan.',404);
  res.setHeader('Content-Type',({html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css',jpg:'image/jpeg',woff2:'font/woff2'})[path.extname(f).slice(1)]);
  res.end(fs.readFileSync(path.join(base,f)))
 }catch(e){if(!e.status)console.error(e);res.writeHead(e.status||500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.status?e.message:'Terjadi kesalahan pada server.'}))}
});
const address='http://'+host+':'+port;
function openPage(){
 if(process.argv.includes('--open')&&process.platform==='win32'){
  require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler',address],{windowsHide:true},()=>{});
 }
}
server.on('error',async err=>{
 if(err.code==='EADDRINUSE'){
  try{const h=await fetch(address+'/api/home',{redirect:'error',signal:AbortSignal.timeout(1500)});if(Array.isArray((await h.json()).concerts)){console.log('Ticketyn sudah aktif di '+address);openPage();return}}catch{}
  console.error('Port sedang digunakan. Jalankan dengan TICKETYN_PORT lain.');
 }else console.error(err);
 process.exitCode=1;
});
init().then(()=>server.listen(port,host,()=>{console.log('Ticketyn: '+address+'\nBiarkan jendela ini terbuka. Tekan Ctrl+C untuk berhenti.');openPage()})).catch(e=>{console.error(e);process.exitCode=1});


