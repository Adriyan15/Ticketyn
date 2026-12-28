// Uji integrasi dengan database sementara, tanpa menyentuh data/dev.db.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { PDFDocument } = require('./vendor/pdf-lib.min');
const dir = mkdtempSync(join(tmpdir(), 'ticketyn-test-'));
const port = 18000 + Math.floor(Math.random()*9000);
const endpoint = 'http://127.0.0.1:'+port+'/api/';

function client() {
  let cookie = '';
  return async function request(url, data, status = 200) {
    const res = await fetch(endpoint+url, {
      headers: {cookie, 'content-type':'application/json'},
      method: data ? 'POST':'GET',
      body: data ? JSON.stringify(data) : undefined
    });
    if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
    assert.equal(res.status,status,url+' / '+status);
    if (res.headers.get('content-type').includes('json')) return res.json();
    return Buffer.from(await res.arrayBuffer());
  }
}

test('Pemesanan, verifikasi lintas sesi, kuota, dan persistensi', {timeout:30000}, async t=>{
  let proc;
  async function start() {
    proc=spawn(process.execPath,[join(__dirname,'server.js')],{
      env:{...process.env,TICKETYN_DATA:dir,TICKETYN_PORT:String(port)},
      windowsHide:true,stdio:['ignore','pipe','inherit']
    });
    await once(proc.stdout,'data',{signal:AbortSignal.timeout(6500)});
  }
  async function stop(){
    if(proc && proc.exitCode===null && !proc.killed){
      const done=once(proc,'exit');proc.kill();await done;
    }
  }
  t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true,maxRetries:4})});
  await start();
  for(const module of ['pdf.min.mjs','pdf.worker.min.mjs']){
    const res=await fetch(new URL('/pdfjs/'+module,endpoint));
    assert.equal(res.status,200);
    assert.match(res.headers.get('content-type'),/javascript/);
    await res.arrayBuffer();
  }
  const admin=client(), buyer=client(), other=client();
  const credentials={email:'user@example.test',password:'abc12345',nama:'Pengguna Tes'};
  await admin('login',{email:'raka@ticketyn.test',password:'raka123'});
  await buyer('register',credentials);
  await other('register',credentials,400);
  await other('login',{email:'nadia@ticketyn.test',password:'nadia123'});
  const demo=(await other('orders')).find(o=>o.kode==='SP-2026-001');
  const receipt=await PDFDocument.load(await other('proof/'+demo.id));
  assert.deepEqual(receipt.getPage(0).getSize(),{width:500,height:320});
  assert.equal((await fetch(new URL(demo.items[0].poster,endpoint))).status,200);
  const concert={nama:'Uji kuota',lokasi:'Kampus, Bandung',deskripsi:'Data simulasi',
    tanggal:Date.now()+86400000,tiket:[{nama:'Regular',harga:100000,kuota:2}]};
  await buyer('concert',concert,403);
  const event=await admin('concert',concert);
  const read=async()=> (await buyer('home')).concerts.find(e=>e.id===event.id).tiket[0];
  const cat=await read();
  const input={category:cat.id,harga:cat.harga,count:2,metode:'QRIS'};
  await buyer('book',{...input,count:3},409);
  await buyer('book',{...input,harga:1},409);
  const {id}=await buyer('book',input);
  await other('book',input,409);
  assert.equal((await read()).kuota,0);
  assert.equal((await other('orders/'+id)).length,0);
  await admin('review/'+id,{accept:true},409);
  const sample=await buyer('sample/'+id);
  const proof={base64:sample.toString('base64')};
  await buyer('proof/'+id,{base64:'YWJj'},400);
  await buyer('proof/'+id,proof);
  assert.deepEqual(await buyer('proof/'+id),sample);
  await other('proof/'+id,undefined,404);
  await buyer('review/'+id,{accept:true},403);
  await admin('review/'+id,{accept:false,note:'Unggah ulang'});
  assert.equal((await buyer('orders/'+id))[0].alasan,'Unggah ulang');
  await buyer('proof/'+id,proof);
  await admin('review/'+id,{accept:true});
  await admin('review/'+id,{accept:true},409);
  await stop();
  await start();
  const [order]=await buyer('orders/'+id);
  assert.equal(order.total,200000);
  const tickets=order.items[0].tickets;
  assert.equal(tickets.length,2);
  assert.notEqual(tickets[0].kode,tickets[1].kode);
  const route='ticket/'+tickets[0].id;
  await other(route,undefined,404);
  assert.match((await buyer(route)).toString(),/svg/);
  const ticket=await PDFDocument.load(await buyer(route+'/pdf'));
  assert.deepEqual(ticket.getPage(0).getSize(),{width:500,height:640});
  await admin(route,{active:false});
  await buyer(route,undefined,400);
  await admin(route,{active:true});
  await admin('concert/'+event.id,{...concert,tiket:[{...cat,kuota:1,awal:0}]});
  const race=await Promise.all([buyer,other].map(async user=>{
    try{return {user,order:await user('book',{...input,count:1})}}
    catch(e){assert.equal(e.actual,409);return null}
  }));
  assert.equal(race.filter(Boolean).length,1);
  const win=race.find(Boolean);
  await win.user('cancel/'+win.order.id,{});
  assert.equal((await read()).kuota,1);
  await admin('active/'+event.id,{active:false});
  assert.ok(!(await buyer('home')).concerts.some(e=>e.id===event.id));
  await buyer('logout',{});
  await buyer('orders',undefined,401);
  const db=new DatabaseSync(join(dir,'dev.db'),{readOnly:true});
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  db.close();
});

