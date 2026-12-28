'use strict';
/* Keeps everything in IndexedDB on this device, behind the same interface as the online store. */
{
const open=new Promise((ok,no)=>{const r=indexedDB.open('schijven',1);r.onupgradeneeded=()=>{r.result.createObjectStore('docs');r.result.createObjectStore('base')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(s,m,f)=>{const d=await open;return new Promise((ok,no)=>{const t=d.transaction(s,m),q=f(t);t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no({code:t.error?.name==='QuotaExceededError'?'quota_exceeded':'unavailable'})})};
const all=async()=>{const d=await open;return new Promise((ok,no)=>{const t=d.transaction('docs'),s=t.objectStore('docs'),k=s.getAllKeys(),v=s.getAll();t.oncomplete=()=>ok(Object.fromEntries(k.result.map((p,i)=>[p,v.result[i]])));t.onerror=()=>no(t.error)})};
const db={doc:p=>({set:v=>tx('docs','readwrite',t=>{t.objectStore('docs').put(v,p)})}),
  collection:c=>({onSnapshot(f,e){all().then(o=>f({docs:Object.keys(o).filter(p=>p.startsWith(c+'/')).map(p=>({id:p.slice(c.length+1),data:()=>o[p]})),metadata:{fromCache:false}})).catch(e)}})};
const save=async({filename,data})=>{const file=new File([data],filename,{type:filename.endsWith('.csv')?'text/csv':'application/json'});
  if(navigator.canShare?.({files:[file]})){try{return await navigator.share({files:[file]})}catch(e){if(e.name==='AbortError')return;throw e}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
window.claude={use:async n=>n==='db'?db:n==='downloads'?{save}:null};
const history=async()=>await tx('base','readonly',t=>t.objectStore('base').get('h'))||await(await fetch('oefeningen.json')).json();
window.schLocal={history,
  async backup(){const d=await all();delete d['meta/live'];const n=new Date();await save({filename:`schijven-${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}.json`,data:JSON.stringify({schijven:1,history:await history(),docs:d})})},
  async restore(file){const j=JSON.parse(await file.text()),h=j.schijven?j.history:j;if(!Array.isArray(h?.workouts)||!Array.isArray(h.exercises)||!Array.isArray(h.routines))throw 0;
    await tx(['base','docs'],'readwrite',t=>{t.objectStore('base').put(h,'h');if(j.schijven){const s=t.objectStore('docs');s.clear();for(const p in j.docs)s.put(j.docs[p],p)}})}};
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
