// ==UserScript==
// @name         NV Flow Auto Production
// @namespace    nv-genesis
// @version      0.2.0
// @description  Dry-run first bridge from NV GENESIS dashboard to Google Flow. Separate from NV Credit Sync.
// @match        https://flow.google.com/*
// @match        https://*.chatgpt.site/*
// @grant        GM_setValue
// @grant        GM_getValue
// @run-at       document-end
// ==/UserScript==
(function(){
'use strict';
const DRY_RUN_DEFAULT=true;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function panel(){
 if($('#nv-flow-auto'))return $('#nv-flow-auto');
 const d=document.createElement('div');d.id='nv-flow-auto';
 d.style.cssText='position:fixed;left:10px;top:70px;z-index:2147483647;background:#111827;color:#fff;border:2px solid #22d3ee;border-radius:14px;padding:10px;font:12px system-ui;max-width:320px;box-shadow:0 8px 30px #0008';
 const title=document.createElement('b');title.textContent='NV Flow Auto Production';d.appendChild(title);
 const st=document.createElement('div');st.id='nvfa-status';st.textContent='DRY RUN siap';d.appendChild(st);
 const ta=document.createElement('textarea');ta.id='nvfa-package';ta.rows=5;ta.style.cssText='width:100%;margin-top:6px';ta.placeholder='Paste paket JSON';d.appendChild(ta);
 const label=document.createElement('label');const dry=document.createElement('input');dry.type='checkbox';dry.id='nvfa-dry';dry.checked=true;label.appendChild(dry);label.appendChild(document.createTextNode(' Dry run 0 kredit'));d.appendChild(label);
 const row=document.createElement('div');row.style.cssText='display:flex;gap:6px;margin-top:6px';
 const load=document.createElement('button');load.id='nvfa-load';load.textContent='Ambil paket dashboard';row.appendChild(load);
 const runBtn=document.createElement('button');runBtn.id='nvfa-run';runBtn.textContent='Jalankan';row.appendChild(runBtn);d.appendChild(row);
 document.body.appendChild(d);try{const m=location.hash.match(/nv_pkg=([^&]+)/);if(m){ta.value=decodeURIComponent(m[1]);st.textContent='Paket launcher diterima ✅';}}catch(e){}return d;
}
function status(x){const e=$('#nvfa-status');if(e)e.textContent=x;console.log('[NVFA]',x);}
function accountText(){return document.body.innerText.slice(0,20000);}
function verifyAccount(expected){
 const t=accountText().toLowerCase();
 if(expected&&!t.includes(String(expected).toLowerCase()))throw new Error('Akun aktif tidak cocok: '+expected);
 return true;
}
function setNative(el,val){
 const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
 const set=Object.getOwnPropertyDescriptor(proto,'value')?.set;
 if(set)set.call(el,val);else el.value=val;
 el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:val}));
 el.dispatchEvent(new Event('change',{bubbles:true}));
}
async function fillPrompt(prompt){
 const els=$$('textarea,[contenteditable="true"],input[type="text"]');
 const el=els.find(e=>e.offsetParent!==null&&(e.placeholder||'').toLowerCase().match(/prompt|describe|deskripsi|ceritakan/))||els.find(e=>e.offsetParent!==null);
 if(!el)throw new Error('Kolom prompt Flow tidak ditemukan');
 el.focus();
 if(el.isContentEditable){document.execCommand('selectAll',false,null);document.execCommand('insertText',false,prompt);}
 else setNative(el,prompt);
 await sleep(500);return true;
}
async function clickText(words){
 const els=$$('button,[role="button"],[role="option"],[role="menuitem"]');
 const el=els.find(e=>e.offsetParent!==null&&words.some(w=>e.innerText?.trim().toLowerCase()===w.toLowerCase()));
 if(el){el.click();await sleep(500);return true;}return false;
}
async function configure(pkg){
 const wanted=[pkg.model,pkg.ratio,pkg.duration?pkg.duration+'s':null,pkg.duration?pkg.duration+' detik':null,pkg.resolution].filter(Boolean);
 const done=[];
 for(const w of wanted){if(await clickText([w]))done.push(w);}
 return done;
}
async function attachReference(url){
 if(!url)return false;
 const input=$('input[type="file"][accept*="image"]');
 if(!input)throw new Error('Input gambar referensi tidak ditemukan');
 const blob=await fetch(url).then(r=>{if(!r.ok)throw new Error('Referensi gagal diunduh');return r.blob();});
 const file=new File([blob],'reference.jpg',{type:blob.type||'image/jpeg'});
 const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;
 input.dispatchEvent(new Event('change',{bubbles:true}));await sleep(1000);return true;
}
async function monitor(){
 for(let i=0;i<120;i++){
  const t=document.body.innerText;
  if(/gagal|error|failed/i.test(t.slice(-5000)))return 'FAILED';
  if(document.querySelector('video'))return 'DONE_VIDEO_VISIBLE';
  status('Memantau render '+(i*5)+' detik');await sleep(5000);
 }return 'TIMEOUT';
}
function report(pkg,result){
 const url=pkg.dashboardCallbackUrl;if(!url)return;
 fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({taskId:pkg.taskId||null,status:result,at:new Date().toISOString()})}).catch(()=>{});
}
async function run(){
 try{
  const raw=$('#nvfa-package').value.trim();if(!raw)throw new Error('Paket kosong');
  const pkg=JSON.parse(raw);const dry=$('#nvfa-dry').checked;
  verifyAccount(pkg.expectedAccount||'creativesounds2023@gmail.com');
  status('Akun terverifikasi');
  await fillPrompt(pkg.imagePrompt||pkg.videoPrompt||pkg.prompt||'');
  const configured=await configure(pkg);
  if(pkg.referenceImageUrl)await attachReference(pkg.referenceImageUrl);
  status('Prompt terisi. Setting cocok: '+(configured.join(', ')||'tidak ada, cek manual'));
  if(dry){status('DRY RUN PASS 0 kredit. Generate tidak diklik.');report(pkg,'DRY_RUN_PASS');return;}
  if(!confirm('Generate sekarang? Ini dapat memakai kredit Flow.')){status('Dibatalkan pengguna');return;}
  const ok=await clickText(['Generate','Buat','Create','Hasilkan']);
  if(!ok)throw new Error('Tombol Generate tidak ditemukan');
  const result=await monitor();status(result);report(pkg,result);
 }catch(e){status('GAGAL: '+e.message);}
}
function dashboardMode(){
 const p=panel();status('Dashboard terdeteksi. Paste paket lalu Ambil paket dashboard.');
 $('#nvfa-load').onclick=()=>{
  let raw=$('#nvfa-package').value.trim()||$('#external-package')?.value||''; if(!raw){const fields=$$('textarea,input,select').map(e=>e.value).filter(Boolean); raw=JSON.stringify({taskId:'LAUNCHER-'+Date.now(),expectedAccount:'creativesounds2023@gmail.com',prompt:fields.join(' | '),model:fields.find(x=>/Omni|Nano/i.test(x))||'',ratio:fields.find(x=>/^\d+:\d+$/.test(x))||'9:16',resolution:fields.find(x=>/360p|720p/.test(x))||'360p'});}
  if(!raw){status('Paket dashboard kosong');return;}
  GM_setValue('nvfa_package',raw);status('Paket tersimpan untuk Flow. Buka Google Flow akun Creative.');
 };
 $('#nvfa-run').onclick=()=>status('Jalankan dari tab Google Flow.');
}
function flowMode(){
 panel();
 $('#nvfa-load').onclick=()=>{const raw=GM_getValue('nvfa_package','');$('#nvfa-package').value=raw;status(raw?'Paket dashboard dimuat':'Belum ada paket dashboard');};
 $('#nvfa-run').onclick=run;
 const raw=GM_getValue('nvfa_package','');if(raw)$('#nvfa-package').value=raw;
}
const start=()=>{if(location.hostname==='flow.google.com')flowMode();else dashboardMode();};start();setInterval(()=>{if(!document.getElementById('nv-flow-auto'))start();},2000);
})();
