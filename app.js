'use strict';
{
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(n,d=1)=>Number(n||0).toLocaleString('en-BE',{maximumFractionDigits:d});
const wt=n=>n==null?'':String(+(+n).toFixed(2)).replace('.',',');
const pn=s=>{const v=parseFloat(String(s).replace(',','.'));return isFinite(v)?v:null};
const mmss=s=>s==null?'':Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0');
const dur=ms=>{const m=Math.max(0,Math.round(ms/6e4));return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')};
const dt=(t,o)=>new Date(t).toLocaleDateString('en-BE',o||{weekday:'short',day:'numeric',month:'short',year:'numeric'});
const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d};
const ago=t=>{const n=Math.round((day0(Date.now())-day0(t))/864e5);return n<=0?'today':n===1?'yesterday':n<60?n+' days ago':n<700?Math.round(n/30.4)+' months ago':Math.round(n/365)+(Math.round(n/365)===1?' year ago':' years ago')};
const uid=p=>p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clone=o=>JSON.parse(JSON.stringify(o));
const ls={get(k){try{return JSON.parse(localStorage.getItem('sch.'+k))}catch{return null}},set(k,v){try{localStorage.setItem('sch.'+k,JSON.stringify(v))}catch{}}};
const P={back:'M15 5l-7 7 7 7',down:'M5 9l7 7 7-7',dots:'M5 12h.01M12 12h.01M19 12h.01',x:'M6 6l12 12M18 6L6 18',ck:'M5 13l4 4L19 7',plus:'M12 5v14M5 12h14',gear:'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 104 0 2 2 0 10-4 0M6 17a2 2 0 104 0 2 2 0 10-4 0',clock:'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18',bar:'M2 12h20M6 6v12M18 6v12M9 8v8M15 8v8',cal:'M4 6h16v14H4zM4 11h16M9 3v4M15 3v4',list:'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',chart:'M4 20V10M10 20V4M16 20v-7M21 20H3'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const GR=['Chest','Back','Shoulders','Biceps','Triceps','Quadriceps','Hamstrings','Glutes','Calves','Core','Traps','Cardio','Other'];
const NL={Borst:'Chest',Rug:'Back',Schouders:'Shoulders',Billen:'Glutes',Kuiten:'Calves',Trapezius:'Traps',Overig:'Other'}; /* older data uses Dutch group names */
const KN={k:'Weight and reps',r:'Bodyweight and reps',a:'Assisted (counterweight)',s:'Time',m:'Distance and time'};
const TN=['Normal set','Warm-up set','Drop set','To failure'],TL=['','W','D','F'];
const PL=[[25,'#d2261d',62],[20,'#1761bd',62],[15,'#f0b90b',55],[10,'#23925a',47],[5,'#f4f4f2',36],[2.5,'#b3322b',28],[1.25,'#b9bcc1',22]];

/* ---------- data ---------- */
let base={w:{},r:{},x:{}},cloud={workouts:{},routines:{},exercises:{},body:{},meta:{}},pend=ls.get('pend')||{},db=null,dbState='wait';
let EX={},WK=[],RT=[],BODY=[],SET={},IDX={};
let tab='home',ed=null,rest=null,lim=25,q='',mf='',calM=null,per='12w',exT='e1',page=null;
const upd={};
function rebuild(){
  const mrg=(b,c)=>{const o={...b,...cloud[c]};for(const p in pend){const[k,i]=p.split('/');if(k===c)o[i]=pend[p]}for(const i in o)if(!o[i]||o[i].del)delete o[i];return o};
  EX=mrg(base.x,'exercises');for(const i in EX)if(NL[EX[i].g])EX[i]={...EX[i],g:NL[EX[i].g]};
  WK=Object.entries(mrg(base.w,'workouts')).map(([id,w])=>({...w,id})).sort((a,b)=>b.s-a.s);
  RT=Object.entries(mrg(base.r,'routines')).map(([id,r])=>({...r,id})).sort((a,b)=>(a.o??0)-(b.o??0));
  BODY=Object.entries(mrg({},'body')).map(([id,b])=>({...b,id})).sort((a,b)=>a.d-b.d);
  SET={rest:90,sound:true,bar:20,...mrg({},'meta').settings};
  IDX={};for(const w of WK)for(const x of w.x)(IDX[x.e]??=[]).push({w,x});
}
function save(path,data){pend[path]=clone(data);ls.set('pend',pend);if(!path.startsWith('meta/live'))rebuild();flush()}
let busy=false,tmr=0;
async function flush(){
  clearTimeout(tmr);if(busy||!db)return;busy=true;
  try{for(const p of Object.keys(pend)){const v=pend[p],s=JSON.stringify(v);await db.doc(p).set(v);const[c,i]=p.split('/');cloud[c][i]=v;if(JSON.stringify(pend[p])===s)delete pend[p];ls.set('pend',pend)}
    dbState='ok'}
  catch(e){dbState=e&&e.code==='quota_exceeded'?'vol':e&&e.code==='invalid_argument'?'fout':'off';tmr=setTimeout(flush,20000)}
  busy=false;if(Object.keys(pend).length&&dbState==='ok')flush();syncText()}
addEventListener('online',flush);
function syncText(){const e=$('#sync');if(!e)return;const n=Object.keys(pend).length;
  e.textContent=dbState==='vol'?'This device is out of storage. Make a backup and free up some space.':dbState==='none'?'Saving does not work on this device.':n?(n===1?'1 change is being saved…':n+' changes are being saved…'):dbState==='ok'?'Everything is saved on this device. Make a backup now and then.':'Opening storage…'}
const ex=i=>EX[i]||{n:'Deleted exercise',g:'Other',k:'k'};
const work=x=>x.s.filter(s=>s.t!==1);
const vol=w=>w.x.reduce((a,x)=>a+(ex(x.e).k==='k'?x.s.reduce((b,s)=>b+(s.k||0)*(s.r||0),0):0),0);
const cnt=w=>w.x.reduce((a,x)=>a+x.s.length,0);
const e1=s=>!s.k||!s.r?0:s.r===1?s.k:s.k*(1+s.r/30);
const stx=(s,k)=>k==='s'?mmss(s.d):k==='m'?[s.m?nf(s.m/1000,2)+' km':'',s.d?mmss(s.d):''].filter(Boolean).join(' · '):k==='a'?`−${wt(s.k||0)} kg × ${s.r??0}`:k==='r'?`${s.k?'+'+wt(s.k)+' kg × ':''}${s.r??0}${s.k?'':' reps'}`:`${wt(s.k||0)} kg × ${s.r??0}`;
const METR={k:[['k','Heaviest weight',s=>s.k||0,v=>wt(v)+' kg'],['e1','Estimated one-rep max',e1,v=>nf(v)+' kg'],['v','Best set (weight × reps)',s=>(s.k||0)*(s.r||0),v=>nf(v)+' kg']],r:[['r','Most reps',s=>s.r||0,v=>v+' reps'],['k','Heaviest added weight',s=>s.k||0,v=>wt(v)+' kg']],a:[['r','Most reps',s=>s.r||0,v=>v+' reps']],s:[['d','Longest time',s=>s.d||0,mmss]],m:[['m','Longest distance',s=>s.m||0,v=>nf(v/1000,2)+' km'],['d','Longest time',s=>s.d||0,mmss]]};
function bests(id,before=Infinity,not){const b={};for(const[k,,f]of METR[ex(id).k])for(const h of IDX[id]||[])if(h.w.s<before&&h.w.id!==not)for(const s of work(h.x)){const v=f(s);if(v>(b[k]?.v||0))b[k]={v,s,w:h.w}}return b}
function prs(w){const out=[];for(const id of new Set(w.x.map(x=>x.e))){if(!(IDX[id]||[]).some(h=>h.w.s<w.s&&h.w.id!==w.id))continue;const b=bests(id,w.s,w.id),ss=w.x.filter(x=>x.e===id).flatMap(work);for(const[k,l,f,o]of METR[ex(id).k]){const v=Math.max(0,...ss.map(f));if(v>(b[k]?.v||0)+1e-6&&b[k])out.push({n:ex(id).n,l,v:o(v)})}}return out}

/* ---------- drawing ---------- */
function plates(kg,bar=SET.bar){let l=(kg-bar)/2,o=[];if(l<0)return{o,l};for(const p of PL)while(l>=p[0]-1e-6){o.push(p);l-=p[0]}return{o,l:+l.toFixed(2)}}
function barbell(kg,bar){const{o}=plates(kg,bar);let x=118,s='';
  for(const[p,c,h]of o){const w=h>50?19:h>40?16:12;s+=`<rect x="${x}" y="${70-h}" width="${w}" height="${2*h}" rx="3.5" fill="${c}"/><rect x="${x+w-4}" y="${70-h+3}" width="3" height="${2*h-6}" rx="1.5" fill="#0003"/><rect x="${x+2}" y="${70-h+4}" width="2" height="${2*h-8}" rx="1" fill="#fff5"/>`;x+=w+2}
  const e=Math.max(x+66,290);
  return`<svg viewBox="0 0 360 140" preserveAspectRatio="xMinYMid slice" role="img" aria-label="Barbell with ${wt(kg)} kg"><rect y="65" width="106" height="10" fill="#a9adb3"/><rect y="66" width="106" height="2.5" fill="#dfe1e4"/><path d="M8 65v10m5-10v10m5-10v10m5-10v10m5-10v10m5-10v10m5-10v10m5-10v10m5-10v10m5-10v10" stroke="#7d8187"/><rect x="116" y="60" width="${e-116}" height="20" rx="2" fill="#b9bdc2"/><rect x="116" y="62" width="${e-116}" height="4" fill="#e9ebed"/><rect x="104" y="51" width="13" height="38" rx="3" fill="#8e9298"/><rect x="106" y="53" width="3" height="34" fill="#cfd2d6"/>${s}<rect x="${x+1}" y="54" width="11" height="32" rx="3" fill="#4a4e54"/><rect x="${x+3}" y="46" width="4" height="10" rx="2" fill="#777b81"/></svg>`}
function line(pts,fmt,label){ /* pts [{t,v}] */
  if(!pts.length)return'<p class="dim">No data yet.</p>';
  if(pts.length===1)return`<p>${esc(fmt(pts[0].v))} on ${esc(dt(pts[0].t))}</p>`;
  const W=Math.min(688,innerWidth-32),H=190,L=44,R=12,T=14,B=26,vs=pts.map(p=>p.v),lo0=Math.min(...vs),hi0=Math.max(...vs),pad=(hi0-lo0)*.12||hi0*.1||1,lo=Math.max(0,lo0-pad),hi=hi0+pad,t0=pts[0].t,t1=pts.at(-1).t||1;
  const X=t=>L+(W-L-R)*(t-t0)/((t1-t0)||1),Y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo)),mx=pts.reduce((a,p)=>p.v>a.v?p:a);
  const ds=t=>dt(t,t1-t0>3e10?{month:'short',year:'numeric'}:{day:'numeric',month:'short'});
  return`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${[lo0,(lo0+hi0)/2,hi0].filter((v,i,a)=>a.indexOf(v)===i).map(v=>`<path d="M${L} ${Y(v)}H${W-R}" stroke="var(--line)"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${esc(fmt(v).replace(/ .*/,''))}</text>`).join('')}<path d="M${pts.map(p=>X(p.t).toFixed(1)+' '+Y(p.v).toFixed(1)).join('L')}" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round"/>${pts.length<40?pts.map(p=>`<circle cx="${X(p.t)}" cy="${Y(p.v)}" r="3" fill="var(--red)"/>`).join(''):''}<circle cx="${X(mx.t)}" cy="${Y(mx.v)}" r="5.5" fill="var(--bg)" stroke="var(--red)" stroke-width="3"/><text x="${L}" y="${H-6}">${ds(t0)}</text><text x="${W-R}" y="${H-6}" text-anchor="end">${ds(t1)}</text></svg>`}
function cols(b,label){const W=Math.min(688,innerWidth-32),H=170,m=Math.max(1,...b.map(x=>x.v)),g=W/b.length,st=Math.ceil(b.length*42/W);
  return`<svg class="ch" style="height:${H}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${b.map((x,i)=>{const h=(H-46)*x.v/m;return`<rect x="${i*g+2}" y="${H-24-h}" width="${g-4}" height="${Math.max(h,1)}" rx="2" fill="${i===b.length-1?'var(--red)':'light-dark(#3a3d42,#b9bcc1)'}"/>${x.v?`<text x="${i*g+g/2}" y="${H-29-h}" text-anchor="middle">${x.v}</text>`:''}${(b.length-1-i)%st?'':`<text x="${i===b.length-1&&st>1?W-2:i*g+g/2}" y="${H-6}" text-anchor="${i===b.length-1&&st>1?'end':'middle'}">${esc(x.l)}</text>`}`}).join('')}</svg>`}

/* ---------- pages ---------- */
const TABS=[['home','Workout','bar'],['hist','History','cal'],['exs','Exercises','list'],['stat','Stats','chart']];
const lastR=r=>WK.find(w=>w.rid===r.id);
function nextR(){const f=RT.filter(r=>r.f);const l=f.length?f:RT;return l.slice().sort((a,b)=>(lastR(a)?.s||0)-(lastR(b)?.s||0))[0]}
const top=(t,b='')=>`<div class="top"><h1>${t}</h1><div>${b}</div></div>`;
const V={
home(){const n=nextR();let h=top('Workout',`<button class="ic" data-a="settings" aria-label="Settings">${ic('gear')}</button>`);
  if(n){const l=lastR(n),bx=n.x.find(x=>/Barbell/.test(ex(x.e).n)&&x.s.some(s=>s.k)),kg=bx?Math.max(...bx.s.map(s=>s.k||0)):0;
    h+=`<div class="hero"><p>Up next${l?`, last done ${ago(l.s)}`:''}</p><h2>${esc(n.n)}</h2><p>${bx?`${esc(ex(bx.e).n)} at <span class="num">${wt(kg)} kg</span>, then ${n.x.length-n.x.indexOf(bx)-1} more exercises`:n.x.length+' exercises'}</p>${kg?barbell(kg,20):'<div style="height:16px"></div>'}<button class="btn red" data-a="start" data-id="${esc(n.id)}">Start ${esc(n.n)}</button></div>`}
  if(!WK.length)h+=`<div class="sec" style="padding-top:0"><h2>Bring your workouts</h2><p style="margin-bottom:12px">Choose the file with your history, or a backup. You can also start right away.</p>${IMP.replace('btn wide','btn wide red').replace('Restore a backup','Choose file')}</div>`;
  h+=`<div class="sec"><button class="btn wide" data-a="empty">${ic('plus')}Start empty workout</button></div>`;
  const fs=[...new Set(RT.map(r=>r.f||''))].sort((a,b)=>!a-!b);
  for(const f of fs)h+=`<div class="sec"><h2>${esc(f||(fs.length>1?'Other routines':'Routines'))}</h2>${RT.filter(r=>(r.f||'')===f).map(r=>`<div class="li"><button class="gr" style="text-align:left" data-a="rview" data-id="${esc(r.id)}"><h3>${esc(r.n)}</h3><p class="dim sm clip">${esc(r.x.map(x=>ex(x.e).n).join(', '))}</p></button><button class="btn small" data-a="start" data-id="${esc(r.id)}">Start</button></div>`).join('')}</div>`;
  return h+`<div class="sec"><button class="btn wide" data-a="rnew">${ic('plus')}New routine</button></div>`},
hist(){const m=calM||(calM=new Date(new Date().getFullYear(),new Date().getMonth(),1)),y=m.getFullYear(),mo=m.getMonth(),by={};for(const w of WK){const d=new Date(w.s);if(d.getFullYear()===y&&d.getMonth()===mo)by[d.getDate()]??=w}
  const off=(m.getDay()+6)%7,nd=new Date(y,mo+1,0).getDate(),now=new Date();let c='';for(let i=0;i<off;i++)c+='<span></span>';
  for(let d=1;d<=nd;d++){const n=now.getDate()===d&&now.getMonth()===mo&&now.getFullYear()===y?' class="now"':'';c+=by[d]?`<button${n} data-a="wview" data-id="${esc(by[d].id)}" aria-label="${d}: ${esc(by[d].n)}">${d}</button>`:`<span${n}>${d}</span>`}
  let h=top('History')+`<div class="sec" style="padding-top:0"><div class="li" style="border:0;padding:0"><button class="ic" data-a="cal" data-d="-1" aria-label="Previous month">${ic('back')}</button><h2 class="gr" style="text-align:center">${dt(m,{month:'long',year:'numeric'})}</h2><button class="ic" style="transform:scaleX(-1)" data-a="cal" data-d="1" aria-label="Next month">${ic('back')}</button></div><div class="cal num">${['Mo','Tu','We','Th','Fr','Sa','Su'].map(d=>`<span class="hd">${d}</span>`).join('')}${c}</div></div><div class="sec"><h2>${nf(WK.length)} workouts</h2>`;
  h+=WK.slice(0,lim).map(w=>`<button class="li" data-a="wview" data-id="${esc(w.id)}"><span class="gr"><h3>${esc(w.n)}</h3><p class="dim sm">${dt(w.s)}, ${dur(w.end-w.s)}</p><p class="sm clip">${esc(w.x.map(x=>x.s.length+'× '+ex(x.e).n).join(', '))}</p></span><b class="num">${nf(vol(w),0)} kg</b></button>`).join('');
  return h+(WK.length>lim?`<button class="btn wide" style="margin-top:14px" data-a="more">Show more</button>`:'')+'</div>'},
exs(){return top('Exercises',`<button class="btn small" data-a="xnew">${ic('plus')}New</button>`)+picker(false)},
stat(){const now=new Date(),b=[];let from;
  if(per==='12w'){const mo=day0(now);mo.setDate(mo.getDate()-(mo.getDay()+6)%7);for(let i=11;i>=0;i--){const a=new Date(mo);a.setDate(a.getDate()-7*i);const z=new Date(a);z.setDate(z.getDate()+7);b.push({a:+a,z:+z,l:dt(a,{day:'numeric',month:'numeric'})})}}
  else if(per==='1j')for(let i=11;i>=0;i--){const a=new Date(now.getFullYear(),now.getMonth()-i,1);b.push({a:+a,z:+new Date(a.getFullYear(),a.getMonth()+1,1),l:dt(a,{month:'short'})})}
  else{const y0=WK.length?new Date(WK.at(-1).s).getFullYear():now.getFullYear();for(let y=y0;y<=now.getFullYear();y++)b.push({a:+new Date(y,0,1),z:+new Date(y+1,0,1),l:String(y)})}
  from=b[0].a;const ws=WK.filter(w=>w.s>=from);for(const x of b)x.v=ws.filter(w=>w.s>=x.a&&w.s<x.z).length;
  const g={};let tv=0,td=0;for(const w of ws){tv+=vol(w);td+=w.end-w.s;for(const x of w.x){const k=ex(x.e).g;g[k]=(g[k]||0)+work(x).length}}
  const gs=Object.entries(g).filter(x=>x[1]&&x[0]!=='Cardio').sort((a,b)=>b[1]-a[1]),gm=gs[0]?.[1]||1;
  const big=['D04AC939','79D0BB3A','C6272009','7B8D84E8','55E6546F'].filter(i=>IDX[i]);
  return top('Stats')+`<div class="chips" style="padding-top:0">${[['12w','12 weeks'],['1j','1 year'],['alles','All']].map(([k,l])=>`<button data-a="per" data-v="${k}" aria-pressed="${per===k}">${l}</button>`).join('')}</div>
  <div class="sec" style="padding-top:8px"><div class="kp num"><div><b>${nf(ws.length)}</b><span>workouts</span></div><div><b>${nf(td/36e5,0)} h</b><span>trained</span></div><div><b>${nf(tv/1000,1)} t</b><span>lifted</span></div></div></div>
  <div class="sec"><h2>Workouts per ${per==='12w'?'week':per==='1j'?'month':'year'}</h2>${cols(b,'Number of workouts per period')}</div>
  <div class="sec"><h2>Sets per muscle group</h2><p class="dim sm" style="margin-bottom:10px">Warm-up sets not counted</p><div class="bars">${gs.map(([k,v])=>`<span>${esc(k)}</span><i style="width:${100*v/gm}%"></i><b class="num">${v}</b>`).join('')||'<span>No sets yet.</span>'}</div></div>
  <div class="sec"><h2>All-time best lifts</h2><table class="num"><tr><th>Exercise</th><th>Heaviest</th><th>Est. max</th></tr>${big.map(i=>{const x=bests(i);return`<tr data-a="xview" data-id="${i}" style="cursor:pointer"><td>${esc(ex(i).n)}</td><td>${wt(x.k?.v)} kg</td><td>${nf(x.e1?.v)} kg</td></tr>`}).join('')}</table></div>
  <div class="sec"><h2>Bodyweight</h2>${BODY.length?line(BODY.map(x=>({t:x.d,v:x.k})),v=>nf(v)+' kg','Bodyweight over time'):''}<div style="display:flex;gap:8px;margin-top:8px"><input class="fld" id="bw" inputmode="decimal" placeholder="Weight in kg" aria-label="Weight in kg"><button class="btn" data-a="bw">Save</button></div>${BODY.slice(-5).reverse().map(x=>`<div class="li"><span class="gr">${dt(x.d)}</span><b class="num">${wt(x.k)} kg</b><button class="ic" data-a="bwdel" data-id="${esc(x.id)}" aria-label="Delete">${ic('x')}</button></div>`).join('')}</div>`}
};
function xlist(pick){const s=q.toLowerCase().trim().split(/\s+/);const l=Object.entries(EX).filter(([i,x])=>(!mf||x.g===mf)&&s.every(p=>(x.n+' '+x.g).toLowerCase().includes(p))).sort((a,b)=>(IDX[b[0]]?.length||0)-(IDX[a[0]]?.length||0)||a[1].n.localeCompare(b[1].n));
  return l.slice(0,150).map(([i,x])=>{const h=IDX[i];return`<button class="li" data-a="${pick?'pick':'xview'}" data-id="${esc(i)}"><span class="gr"><h3>${esc(x.n)}</h3><p class="dim sm">${esc(x.g)}${h?`, ${h.length}× done, last ${ago(h[0].w.s)}`:''}</p></span></button>`}).join('')||'<p class="dim" style="padding:16px 0">Nothing found. Add the exercise with New.</p>'}
function picker(pick){return`<div style="padding:0 16px"><input class="fld" id="q" type="search" placeholder="Search exercises" aria-label="Search exercises" value="${esc(q)}"></div><div class="chips"${pick?' style="margin:0 -16px"':''}>${['',...GR].map(g=>`<button data-a="mf" data-v="${g}" aria-pressed="${mf===g}">${g||'All'}</button>`).join('')}</div><div id="xl" style="padding:0 16px" data-p="${pick?1:''}">${xlist(pick)}</div>`}
function render(keep){const m=$('#main'),y=m.scrollTop;m.innerHTML=V[tab]()+'<div class="end"></div>';m.scrollTop=keep?y:0;tabs()}
function tabs(){$('#tabs').innerHTML=TABS.map(([k,l,i])=>`<button data-a="tab" data-v="${k}"${tab===k?' aria-current="page"':''}>${ic(i)}${l}</button>`).join('');mini()}
function mini(){const e=$('#mini'),on=ed&&ed.mode==='live'&&$('#ed').hidden;e.hidden=!on;if(on)e.innerHTML=`<b>${esc(ed.n)} in progress</b><span class="num clk"></span><span>Resume</span>`;tick()}

/* ---------- sheet ---------- */
let back=null;
function sheet(t,h){$('#sheet').innerHTML=`<div class="sh"><h2 id="sht">${esc(t)}</h2><button class="ic" data-a="close" aria-label="Close">${ic('x')}</button></div>${h}`;if($('#veil').hidden)back=document.activeElement;$('#veil').hidden=false;$('#sheet').scrollTop=0}
function close(){$('#veil').hidden=true;$('#sheet').innerHTML='';page=null;back?.isConnected&&back.focus({preventScroll:true})}
let tt;function toast(s){const e=$('#toast');e.textContent=s;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,3200)}
let yes=null;
function ask(t,p,b,f){yes=f;sheet(t,`<div class="stk"><p>${esc(p)}</p><button class="btn wide warn" data-a="yes">${esc(b)}</button><button class="btn wide" data-a="close">Cancel</button></div>`)}
function wview(id){const w=WK.find(x=>x.id===id);if(!w)return;const p=prs(w);
  sheet(w.n,`<p class="dim">${dt(w.s,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, ${new Date(w.s).toLocaleTimeString('en-BE',{hour:'2-digit',minute:'2-digit'})}</p>${w.d?`<p style="margin-top:6px">${esc(w.d)}</p>`:''}<div class="kp num" style="margin:14px 0"><div><b>${dur(w.end-w.s)}</b><span>duration</span></div><div><b>${nf(vol(w),0)}</b><span>kg volume</span></div><div><b>${cnt(w)}</b><span>sets</span></div></div>${p.length?`<div style="margin-bottom:8px"><h3 class="pr">${p.length===1?'1 record':p.length+' records'}</h3>${p.map(x=>`<p class="sm">${esc(x.n)}: ${esc(x.l.toLowerCase())} ${esc(x.v)}</p>`).join('')}</div>`:''}${w.x.map(x=>{let n=0;return`<div style="padding:12px 0;border-top:1px solid var(--line)"><button data-a="xview" data-id="${esc(x.e)}" style="text-align:left;min-height:36px"><h3>${esc(ex(x.e).n)}</h3></button>${x.n?`<p class="dim sm">${esc(x.n)}</p>`:''}${x.s.map(s=>`<p class="num"><span class="dim" style="display:inline-block;width:28px">${s.t?TL[s.t]:++n}</span>${stx(s,ex(x.e).k)}${s.p?` <span class="dim">RPE ${wt(s.p)}</span>`:''}</p>`).join('')}</div>`}).join('')}<div class="stk"><button class="btn wide red" data-a="again" data-id="${esc(id)}">Do it again</button><button class="btn wide" data-a="wedit" data-id="${esc(id)}">Edit</button><button class="btn wide" data-a="w2r" data-id="${esc(id)}">Save as routine</button><button class="btn wide warn" data-a="wdel" data-id="${esc(id)}">Delete</button></div>`)}
function rview(id){const r=RT.find(x=>x.id===id);if(!r)return;sheet(r.n,`${r.x.map(x=>`<div style="padding:10px 0;border-bottom:1px solid var(--line)"><h3>${esc(ex(x.e).n)}</h3><p class="num">${x.s.filter(s=>s.t!==1).length} sets${(s=>s?(s.k?`, ${wt(s.k)} kg`:'')+(s.a?`, ${rng(s)} reps`:s.d?`, ${mmss(s.d)}`:''):'')(x.s.find(s=>s.t!==1))}${x.rest?`, ${mmss(x.rest)} rest`:''}</p>${x.n?`<p class="dim sm">${esc(x.n)}</p>`:''}</div>`).join('')}<div class="stk"><button class="btn wide red" data-a="start" data-id="${esc(id)}">Start</button><button class="btn wide" data-a="redit" data-id="${esc(id)}">Edit</button><button class="btn wide" data-a="rdup" data-id="${esc(id)}">Duplicate</button><button class="btn wide warn" data-a="rdel" data-id="${esc(id)}">Delete</button></div>`)}
const rng=s=>s.a==null?'':s.b&&s.b!==s.a?s.a+'–'+s.b:String(s.a);
function xview(id){page={id};const x=ex(id),h=IDX[id]||[],M=METR[x.k],b=bests(id);if(!M.some(m=>m[0]===exT))exT=M.length>1&&x.k==='k'?'e1':M[0][0];const m=M.find(a=>a[0]===exT);
  const pts=h.map(i=>({t:i.w.s,v:Math.max(0,...work(i.x).map(m[2]))})).filter(p=>p.v).reverse();
  let rp='';if(x.k==='k'&&h.length){const R={};for(const i of h)for(const s of work(i.x))if(s.r>0&&s.r<=12&&(s.k||0)>(R[s.r]?.k||0))R[s.r]={k:s.k,t:i.w.s};rp=`<h3 style="margin-top:18px">Best weight per rep count</h3><table class="num"><tr><th>Reps</th><th>Weight</th><th>Date</th></tr>${Object.entries(R).map(([r,v])=>`<tr><td>${r}</td><td>${wt(v.k)} kg</td><td>${dt(v.t,{day:'numeric',month:'short',year:'numeric'})}</td></tr>`).join('')}</table>`}
  sheet(x.n,`<p class="dim">${esc(x.g)}${h.length?`, done ${h.length}×`:', not done yet'}</p>${h.length?`<div class="opts" style="margin:12px 0">${M.length>1?M.map(a=>`<button data-a="ext" data-v="${a[0]}" aria-pressed="${exT===a[0]}">${{k:'Weight',e1:'Est. max',v:'Best set',r:'Reps',d:'Time',m:'Distance'}[a[0]]}</button>`).join(''):''}</div>${line(pts,m[3],m[1]+' over time')}<table class="num" style="margin-top:8px"><tr><th>Record</th><th></th></tr>${M.filter(a=>b[a[0]]).map(a=>`<tr><td>${a[1]}<br><span class="dim sm">${dt(b[a[0]].w.s)}</span></td><td><b>${esc(a[3](b[a[0]].v))}</b></td></tr>`).join('')}</table>${rp}<h3 style="margin-top:18px">Recent sessions</h3>${h.slice(0,15).map(i=>`<div style="padding:9px 0;border-bottom:1px solid var(--line)"><p class="sm dim">${dt(i.w.s)}, ${esc(i.w.n)}</p><p class="num">${i.x.s.map(s=>(s.t?TL[s.t]+' ':'')+stx(s,x.k)).join(' &nbsp; ')}</p></div>`).join('')}`:''}<div class="stk"><button class="btn wide" data-a="xedit" data-id="${esc(id)}">Edit exercise</button></div>`)}
function xform(id,pick){const x=id?ex(id):{n:q,g:mf||'Chest',k:'k'};sheet(id?'Edit exercise':'New exercise',`<div class="stk"><label class="f">Name<input class="fld" id="xn" value="${esc(x.n)}"></label><label class="f">Muscle group<select class="fld" id="xg">${GR.map(g=>`<option${g===x.g?' selected':''}>${g}</option>`).join('')}</select></label><label class="f">What you track<select class="fld" id="xk"${id&&IDX[id]?' disabled':''}>${Object.entries(KN).map(([k,l])=>`<option value="${k}"${k===x.k?' selected':''}>${l}</option>`).join('')}</select></label><button class="btn wide red" data-a="xsave" data-id="${esc(id||'')}" data-p="${pick?1:''}">Save</button>${id&&!IDX[id]?`<button class="btn wide warn" data-a="xdel" data-id="${esc(id)}">Delete</button>`:''}</div>`)}
function settings(){sheet('Settings',`<div class="stk"><label class="f">Rest time for new exercises<select class="fld" id="srest">${RS.map(s=>`<option value="${s}"${s===SET.rest?' selected':''}>${s?mmss(s):'Off'}</option>`).join('')}</select></label><label class="f">Bar weight<select class="fld" id="sbar">${[20,15,10,7.5].map(s=>`<option value="${s}"${s===SET.bar?' selected':''}>${wt(s)} kg</option>`).join('')}</select></label><label class="c"><input type="checkbox" id="ssound"${SET.sound?' checked':''}>Sound when rest is over</label><button class="btn wide" data-a="backup">Make a backup</button>${IMP}<button class="btn wide" data-a="csv">Export everything (CSV)</button><p class="dim sm" id="sync"></p></div>`);syncText()}
function plateSheet(kg){sheet('Plates per side',`<label class="f">Total weight in kg<input class="fld num" id="pk" inputmode="decimal" value="${wt(kg||60)}"></label><div id="pp"></div>`);plateDraw()}
function plateDraw(){const kg=pn($('#pk').value)||0,{o,l}=plates(kg),c={};for(const p of o)c[p[0]]=(c[p[0]]||0)+1;$('#pp').innerHTML=`<div style="background:#1f2124;border-radius:8px;margin:12px 0;overflow:hidden">${barbell(kg)}</div><h3 class="num">${kg<SET.bar?`Less than the bar (${wt(SET.bar)} kg)`:o.length?Object.entries(c).sort((a,b)=>b[0]-a[0]).map(([p,n])=>`${n} × ${wt(p)}`).join(' + ')+' kg':'Just the bar'}</h3>${l>0?`<p class="dim">${wt(l)} kg per side can’t be made with these plates.</p>`:''}<p class="dim sm">${wt(SET.bar)} kg bar. You can change it in Settings.</p>`}
const IMP='<label class="btn wide">Restore a backup<input type="file" id="imp" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px"></label>';
const RS=[0,30,45,60,75,90,105,120,150,180,240,300];

/* ---------- editor (live / edit / routine) ---------- */
const nset=s=>({t:s?.t===1?0:s?.t||0,k:null,r:null,d:null,m:null,a:s?.a??null,b:s?.b??null});
const last=(id,not)=>(IDX[id]||[]).find(h=>h.w.id!==not);
function prevOf(x,i){const h=last(x.e,ed.id);if(!h)return null;const w=x.s[i].t===1,n=x.s.slice(0,i).filter(s=>(s.t===1)===w).length;return h.x.s.filter(s=>(s.t===1)===w)[n]||null}
function start(o){if(ed?.mode==='live')return ask('A workout is already in progress','Discard it and start a new one?','Discard and start',()=>{ed=null;start(o)});
  close();ed={mode:'live',id:uid('w'),rid:o.rid||0,n:o.n||'Workout',d:'',s:Date.now(),x:clone(o.x||[])};persist();openEd();sndInit()}
const fromR=r=>({rid:r.id,n:r.n,x:r.x.map(x=>({e:x.e,n:x.n,rest:x.rest,s:x.s.map(s=>({t:s.t||0,k:null,r:null,d:null,m:null,pk:s.k??null,pd:s.d??null,a:s.a??null,b:s.b??null}))}))});
let pt;function persist(){if(ed?.mode!=='live')return;ed.u=Date.now();ls.set('live',{ed,rest,u:ed.u});clearTimeout(pt);pt=setTimeout(()=>ed?.mode==='live'&&save('meta/live',{ed,u:ed.u}),4000)}
function dropLive(){clearTimeout(pt);ed=null;rest=null;const v={ed:null,u:Date.now()};ls.set('live',v);save('meta/live',v)}
function openEd(){$('#ed').hidden=false;drawEd();$('#eb').scrollTop=0;mini();wake()}
function closeEd(){$('#ed').hidden=true;if(ed&&ed.mode!=='live')ed=null;render(true)}
function drawEd(){const L=ed.mode==='live';
  $('#eh').innerHTML=`<button class="ic" data-a="min" aria-label="${L?'Minimise':'Cancel'}">${ic(L?'down':'x')}</button><div class="gr"><b>${esc(ed.n||'Untitled')}</b>${L?'<div class="num sm dim"><span class="clk"></span>, <span id="evol"></span></div>':''}</div>${L?`<button class="ic" data-a="plates" aria-label="Calculate plates">${ic('bar')}</button>`:''}<button class="btn small red" data-a="finish">${L?'Finish':'Save'}</button>`;
  $('#eb').innerHTML=(L?'':`<div class="stk" style="padding:14px 16px 0"><label class="f">Name<input class="fld" id="en" value="${esc(ed.n)}"></label>${ed.mode==='routine'?`<label class="f" style="margin-top:10px">Folder (optional)<input class="fld" id="ef" value="${esc(ed.f)}"></label>`:`<label class="f" style="margin-top:10px">Start<input class="fld" type="datetime-local" id="es" value="${loc(ed.s)}"></label><label class="f" style="margin-top:10px">Duration in minutes<input class="fld" inputmode="numeric" id="edu" value="${Math.round((ed.end-ed.s)/6e4)}"></label><label class="f" style="margin-top:10px">Note<textarea class="fld" id="edn">${esc(ed.d)}</textarea></label>`}</div>`)+ed.x.map((x,i)=>card(i)).join('')+`<div style="padding:16px 12px"><button class="btn wide red" data-a="xadd">${ic('plus')}Add exercise</button>${L?`<button class="btn wide warn" style="margin-top:10px" data-a="discard">Discard workout</button>`:''}</div>`;evol();tick();drawRest()}
const loc=t=>{const d=new Date(t);return new Date(t-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)};
function card(i){const x=ed.x[i],e=ex(x.e),k=e.k,R=ed.mode==='routine',one=k==='s',two=R&&(k==='m');
  const hd=k==='s'?['Time']:k==='m'?['Km','Time']:R?[k==='a'?'Assist kg':k==='r'?'+ kg':'Kg','Min.','Max.']:[k==='a'?'Assist kg':k==='r'?'+ kg':'Kg','Reps'];const c=(R?' rt':'')+(one?' one':'')+(two?' two':'');
  return`<div class="ex" id="x${i}"><div class="exh"><button data-a="xview" data-id="${esc(x.e)}"><h3>${esc(e.n)}</h3></button><button class="ic" data-a="xmenu" data-i="${i}" aria-label="Options for ${esc(e.n)}"><b style="font-size:24px;line-height:1;letter-spacing:1px">⋯</b></button></div><textarea class="nt" rows="${Math.min(5,Math.max(1,Math.ceil((x.n||'').length/42)))}" data-f="n" data-i="${i}" placeholder="Add note" aria-label="Note">${esc(x.n)}</textarea>${ed.mode!=='edit'?`<button class="rs" data-a="xrest" data-i="${i}">${ic('clock')}Rest ${x.rest?mmss(x.rest):'off'}</button>`:''}<div class="row hd${c}"><span>Set</span>${R?'':'<span>Previous</span>'}${hd.map(h=>`<span>${h}</span>`).join('')}<span></span></div><div>${x.s.map((_,j)=>row(i,j)).join('')}</div><button class="btn add" data-a="sadd" data-i="${i}">${ic('plus')}Add set</button></div>`}
function ph(x,j){const s=x.s[j],p=prevOf(x,j)||{};return{k:s.pk??p.k??null,r:p.r??null,d:s.pd??p.d??null,m:p.m??null}}
function row(i,j){const x=ed.x[i],s=x.s[j],k=ex(x.e).k,R=ed.mode==='routine',L=ed.mode==='live',p=L?ph(x,j):{},pv=R?null:prevOf(x,j),n=x.s.slice(0,j+1).filter(a=>!a.t).length;
  const inp=(f,v,h,l,m='decimal')=>`<input data-f="${f}" data-i="${i}" data-j="${j}" inputmode="${m}" value="${esc(v)}" placeholder="${esc(h||'')}" aria-label="${l}, set ${j+1}" autocomplete="off">`;
  const kg=inp('k',wt(s.k),wt(p.k),'Weight'),rr=inp('r',s.r??'',p.r??rng(s),'Reps','numeric'),d=inp('d',mmss(s.d),mmss(p.d)||'0:00','Time','numeric'),m=inp('m',s.m==null?'':wt(s.m/1000),p.m?wt(p.m/1000):'','Kilometres');
  const f=k==='s'?d:k==='m'?m+d:R?kg+inp('a',s.a??'','','Minimum reps','numeric')+inp('b',s.b??'','','Maximum reps','numeric'):kg+rr;
  return`<div class="row${R?' rt':''}${k==='s'?' one':''}${R&&k==='m'?' two':''}${s.done&&L?' done':''}" id="s${i}-${j}"><button class="sn num t${s.t||0}" data-a="stype" data-i="${i}" data-j="${j}" aria-label="Set type: ${TN[s.t||0]}">${s.t?TL[s.t]:n}</button>${R?'':`<span class="pv num">${s.done&&s.rec?'<b class="pr">Record</b>':pv?esc(stx(pv,k).replace(' kg','')):'–'}${L&&s.a!=null&&(k==='k'||k==='r'||k==='a')?`<small>goal ${rng(s)}</small>`:''}</span>`}${f}${L?`<button class="ck" data-a="check" data-i="${i}" data-j="${j}" aria-pressed="${!!s.done}" aria-label="Set ${j+1} done">${ic('ck')}</button>`:`<button class="ic" data-a="sdel" data-i="${i}" data-j="${j}" aria-label="Delete set ${j+1}">${ic('x')}</button>`}</div>`}
const reCard=i=>{const e=$('#x'+i);if(e)e.outerHTML=card(i);evol();persist()};
function evol(){const e=$('#evol');if(!e||!ed)return;let v=0,n=0;for(const x of ed.x)for(const s of x.s)if(s.done){n++;if(ex(x.e).k==='k')v+=(s.k||0)*(s.r||0)}e.textContent=`${nf(v,0)} kg, ${n} sets`}
function check(i,j){const x=ed.x[i],s=x.s[j],k=ex(x.e).k;sndInit();
  if(s.done){s.done=false;s.rec=false;reCard(i);return}
  const p=ph(x,j),need=k==='s'?['d']:k==='m'?['m','d']:k==='k'?['k','r']:['r'];
  if(k==='a'||k==='r')s.k??=p.k;for(const f of need)s[f]??=p[f];
  const mis=k==='m'?(s.m==null&&s.d==null?'m':null):need.find(f=>s[f]==null);
  if(mis){reCard(i);const e=$(`#s${i}-${j} [data-f=${mis}]`);e?.focus();toast(mis==='k'?'Enter the weight first':mis==='r'?'Enter the reps first':'Enter a value first');return}
  s.done=true;
  if(s.t!==1&&IDX[x.e]){const b=bests(x.e),o=ed.x.filter(y=>y.e===x.e).flatMap(y=>y.s).filter(y=>y.done&&y!==s&&y.t!==1);s.rec=METR[k].some(([a,,f])=>b[a]&&f(s)>Math.max(b[a].v,0,...o.map(f))+1e-6)}
  if(x.rest)rest={end:Date.now()+x.rest*1000,tot:x.rest,rang:false,n:ex(x.e).n};reCard(i);drawRest()}
function exact(s){const o={t:s.t||0};for(const f of['k','r','d','m','p'])if(s[f]!=null)o[f]=s[f];return o}
function finish(){
  if(ed.mode==='routine'){if(!ed.n.trim())return toast('Give the routine a name');save('routines/'+ed.id,{n:ed.n.trim(),f:(ed.f||'').trim(),o:ed.o??Date.now(),x:ed.x.map(x=>({e:x.e,n:x.n||'',rest:x.rest||0,s:x.s.map(s=>({...exact(s),r:null,a:s.a??null,b:s.b??null}))}))});closeEd();return toast('Routine saved')}
  if(ed.mode==='edit'){const w={n:ed.n.trim()||'Workout',d:ed.d||'',s:ed.s,end:ed.end,rid:ed.rid||0,x:ed.x.map(x=>({e:x.e,n:x.n||'',s:x.s.filter(s=>s.r!=null||s.d!=null||s.m!=null).map(exact)})).filter(x=>x.s.length)};save('workouts/'+ed.id,w);closeEd();return toast('Workout updated')}
  const all=ed.x.flatMap(x=>x.s),n=all.filter(s=>s.done).length,o=all.length-n;
  if(!n)return ask('No sets ticked off yet','Tick off at least one set to save, or discard the workout.','Discard workout',()=>{dropLive();close();closeEd()});
  const r=RT.find(r=>r.id===ed.rid);
  sheet('Finish workout',`<div class="stk"><p class="num">${dur(Date.now()-ed.s)}, ${n} sets</p>${o?`<p class="pr">${o===1?"1 set isn’t ticked off and":o+" sets aren’t ticked off and"} won’t be saved.</p>`:''}<label class="f">Name<input class="fld" id="fn" value="${esc(ed.n)}"></label><label class="f">Note<textarea class="fld" id="fd" rows="2">${esc(ed.d)}</textarea></label>${r?`<label class="c"><input type="checkbox" id="fr" checked>Update routine ${esc(r.n)} with these weights and sets</label>`:''}<button class="btn wide red" data-a="fsave">Save</button></div>`)}
function fsave(){const r=RT.find(r=>r.id===ed.rid),id=ed.id;
  const w={n:$('#fn').value.trim()||'Workout',d:$('#fd').value.trim(),s:ed.s,end:Date.now(),rid:ed.rid||0,x:ed.x.map(x=>({e:x.e,n:x.n||'',s:x.s.filter(s=>s.done).map(exact)})).filter(x=>x.s.length)};
  if(r&&$('#fr')?.checked){const left=r.x.slice();const nx=ed.x.map(x=>{const i=left.findIndex(o=>o.e===x.e),o=i>=0?left.splice(i,1)[0]:null,dn=x.s.filter(s=>s.done);if(!dn.length)return o;const lr=x.s.find(s=>s.t!==1&&s.a!=null);return{e:x.e,n:x.n||'',rest:x.rest||0,s:x.s.map(s=>({...(s.done?exact(s):{...exact(s),k:s.k??s.pk??null,d:s.d??s.pd??null}),r:null,a:s.a??lr?.a??null,b:s.b??lr?.b??null}))}}).filter(Boolean);const{id:_,...rr}=r;save('routines/'+r.id,{...rr,x:nx})}
  save('workouts/'+id,w);dropLive();$('#rest').hidden=true;closeEd();wview(id);toast(`Workout ${WK.length} saved`)}

/* ---------- timer ---------- */
let ac;function sndInit(){try{ac??=new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}}
function beep(){if(!SET.sound||!ac)return;try{for(const o of[0,.25,.5]){const a=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+o;a.frequency.value=o===.5?1175:880;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.2);a.connect(g).connect(ac.destination);a.start(t);a.stop(t+.22)}}catch{}}
let wl;async function wake(){try{if(ed?.mode==='live'&&!wl){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>wl=null)}}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){wake();tick();flush()}else if(ed?.mode==='live'){ls.set('live',{ed,rest,u:ed.u})}});
function drawRest(){const e=$('#rest');e.hidden=!(rest&&ed?.mode==='live');if(e.hidden)return;e.innerHTML='<i></i><button data-a="radj" data-d="-15" aria-label="15 seconds less">−15</button><b class="num" role="timer"></b><button data-a="radj" data-d="15" aria-label="15 seconds more">+15</button><button data-a="rskip">Skip</button>';tick()}
function tick(){if(ed?.mode==='live'){const s=Math.floor((Date.now()-ed.s)/1000),t=s>=3600?Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0'):mmss(s);
    const l=rest?Math.ceil((rest.end-Date.now())/1000):null;
    document.querySelectorAll('.clk').forEach(e=>e.textContent=e.closest('#mini')&&l>0?'rest '+mmss(l):t);
    if(rest){const e=$('#rest');if(l<=0&&!rest.rang){rest.rang=true;if(l>-3)beep()}if(l<-60){rest=null;e.hidden=true}else if(!e.hidden){e.classList.toggle('over',l<=0);e.querySelector('b').textContent=l>0?mmss(l):'Next set';e.querySelector('b').style.fontSize=l>0?'':'20px';e.querySelector('i').style.width=Math.max(0,Math.min(100,100*l/rest.tot))+'%'}}}}
setInterval(tick,500);

/* ---------- actions ---------- */
let pickCb=null;
function pick(cb){pickCb=cb;q='';mf='';sheet('Choose an exercise',`<div style="margin:0 -16px">${picker(true)}</div><button class="btn wide" style="margin-top:12px" data-a="xnew" data-p="1">${ic('plus')}New exercise</button>`)}
const newX=e=>{const h=last(e),n=h?Math.max(1,h.x.s.length):3;return{e,n:'',rest:SET.rest,s:Array.from({length:n},(_,i)=>({...nset(),t:h?.x.s[i]?.t||0}))}};
async function csv(){const c=v=>`"${String(v??'').replace(/"/g,'""')}"`,rows=[['title','start','end','note','exercise','muscle_group','exercise_note','set','set_type','weight_kg','reps','seconds','metres','rpe'].join(',')];
  for(const w of WK)for(const x of w.x)x.s.forEach((s,i)=>rows.push([c(w.n),loc(w.s),loc(w.end),c(w.d),c(ex(x.e).n),c(ex(x.e).g),c(x.n),i+1,c(TN[s.t||0]),s.k??'',s.r??'',s.d??'',s.m??'',s.p??''].join(',')));
  try{const d=await window.claude?.use?.('downloads');if(!d)return toast('Export isn’t available in this view');await d.save({filename:'workouts.csv',data:rows.join('\n')})}catch{toast('Export failed')}}
const A={
tab(d){tab=d.v;lim=25;q='';mf='';render()},open(){openEd()},min(){if(ed.mode==='live')closeEd();else ask('Leave without saving?','Your changes will be lost.',"Don’t save",()=>{close();closeEd()})},
close(){close()},yes(){const f=yes;yes=null;close();f&&f()},settings(){settings()},csv(){csv()},
start(d){const r=RT.find(r=>r.id===d.id);r&&start(fromR(r))},empty(){start({n:'Workout',x:[]})},again(d){const w=WK.find(w=>w.id===d.id);start({rid:RT.some(r=>r.id===w.rid)?w.rid:0,n:w.n,x:w.x.map(x=>({e:x.e,n:x.n,rest:SET.rest,s:x.s.map(s=>({...nset(),t:s.t||0,pk:s.k??null,pd:s.d??null}))}))})},
rview(d){rview(d.id)},wview(d){wview(d.id)},xview(d){if(!$('#ed').hidden&&document.activeElement?.blur)document.activeElement.blur();xview(d.id)},ext(d){exT=d.v;xview(page.id)},
rnew(){if(liveBlock())return;ed={mode:'routine',id:uid('r'),n:'',f:'',x:[]};openEd()},redit(d){if(liveBlock())return;const r=RT.find(r=>r.id===d.id);close();ed={...clone(r),mode:'routine'};openEd()},rdup(d){const{id,...r}=clone(RT.find(r=>r.id===d.id));r.n+=' (copy)';r.o=Date.now();save('routines/'+uid('r'),r);close();render(true)},
rdel(d){ask('Delete routine?','Your saved workouts are kept.','Delete',()=>{save('routines/'+d.id,{del:true});render(true)})},
wdel(d){ask('Delete workout?','This can’t be undone.','Delete',()=>{save('workouts/'+d.id,{del:true});render(true)})},
wedit(d){if(liveBlock())return;const w=WK.find(w=>w.id===d.id);close();ed={...clone(w),mode:'edit'};openEd()},
w2r(d){const w=WK.find(w=>w.id===d.id);save('routines/'+uid('r'),{n:w.n,f:'',o:Date.now(),x:w.x.map(x=>({e:x.e,n:x.n||'',rest:SET.rest,s:x.s.map(s=>({...exact(s),r:null,a:s.r??null,b:s.r??null}))}))});close();toast('Saved to your routines');render(true)},
more(){lim+=40;render(true)},cal(d){calM=new Date(calM.getFullYear(),calM.getMonth()+ +d.d,1);render(true)},per(d){per=d.v;render(true)},
mf(d,b){mf=d.v;b.parentNode.querySelectorAll('button').forEach(e=>e.setAttribute('aria-pressed',e===b));$('#xl').innerHTML=xlist($('#xl').dataset.p)},
xnew(d){xform('',d.p)},xedit(d){xform(d.id)},
xsave(d){const n=$('#xn').value.trim();if(!n)return toast('Give the exercise a name');const id=d.id||uid('x');save('exercises/'+id,{n,g:$('#xg').value,k:$('#xk').value});if(d.p&&pickCb){const f=pickCb;close();f(id)}else{close();render(true)}if(!$('#ed').hidden)drawKeep()},
xdel(d){save('exercises/'+d.id,{del:true});close();render(true)},
pick(d){const f=pickCb;pickCb=null;close();f&&f(d.id)},
xadd(){pick(id=>{ed.x.push(newX(id));persist();drawKeep();$('#x'+(ed.x.length-1))?.scrollIntoView({block:'start'})})},
xmenu(d){const i=+d.i,x=ed.x[i];sheet(ex(x.e).n,[['xup','Move up',i>0],['xdn','Move down',i<ed.x.length-1],['xrep','Replace with another exercise',1],['xpl','Calculate plates',ex(x.e).k==='k'],['xrm','Delete exercise',1]].filter(a=>a[2]).map(a=>`<button class="act${a[0]==='xrm'?' warn':''}" data-a="${a[0]}" data-i="${i}">${a[1]}</button>`).join(''))},
xup(d){mv(+d.i,-1)},xdn(d){mv(+d.i,1)},xrm(d){ed.x.splice(+d.i,1);close();persist();drawKeep()},
xrep(d){pick(id=>{const o=ed.x[+d.i];ed.x[+d.i]={...o,e:id,n:'',s:o.s.map(s=>({...nset(s),t:s.t}))};persist();drawKeep()})},
xpl(d){const x=ed.x[+d.i],s=x.s.find(s=>!s.done&&s.t!==1)||x.s[0];plateSheet(s?.k??(s&&ed.mode==='live'?ph(x,x.s.indexOf(s)).k:60))},plates(){plateSheet(60)},
xrest(d){const x=ed.x[+d.i];sheet('Rest after each set',`<div class="opts">${RS.map(s=>`<button data-a="rset" data-i="${d.i}" data-v="${s}" aria-pressed="${s===x.rest}">${s?mmss(s):'Off'}</button>`).join('')}</div>`)},rset(d){ed.x[+d.i].rest=+d.v;close();reCard(+d.i)},
sadd(d){const x=ed.x[+d.i],l=x.s.at(-1),n=nset(l);if(ed.mode==='live')n.pk=l?.k??l?.pk??null;else if(l){n.k=l.k;n.d=l.d}x.s.push(n);reCard(+d.i)},
sdel(d){ed.x[+d.i].s.splice(+d.j,1);if(!$('#veil').hidden)close();reCard(+d.i)},
stype(d){const s=ed.x[+d.i].s[+d.j];sheet('Set '+(+d.j+1),TN.map((n,t)=>`<button class="act" data-a="tset" data-i="${d.i}" data-j="${d.j}" data-v="${t}">${n}${(s.t||0)===t?' (selected)':''}</button>`).join('')+(ed.mode==='routine'?'':`<h3 style="margin:14px 0 8px">How hard was it (RPE)?</h3><div class="opts">${['',6,7,7.5,8,8.5,9,9.5,10].map(p=>`<button data-a="rpe" data-i="${d.i}" data-j="${d.j}" data-v="${p}" aria-pressed="${(s.p??'')===p}">${p===''?'None':wt(p)}</button>`).join('')}</div>`)+`<button class="act warn" style="margin-top:10px" data-a="sdel" data-i="${d.i}" data-j="${d.j}">Delete set</button>`)},
tset(d){ed.x[+d.i].s[+d.j].t=+d.v;close();reCard(+d.i)},rpe(d){ed.x[+d.i].s[+d.j].p=d.v===''?null:+d.v;close();persist()},
check(d){check(+d.i,+d.j)},finish(){finish()},fsave(){fsave()},discard(){ask('Discard workout?','Everything you entered in this workout will be lost.','Discard',()=>{dropLive();$('#rest').hidden=true;closeEd()})},
radj(d){rest.end+=+d.d*1000;rest.tot=Math.max(rest.tot+ +d.d,1);if(rest.end>Date.now())rest.rang=false;persist();tick()},rskip(){rest=null;$('#rest').hidden=true;persist()},
bw(){const k=pn($('#bw').value);if(!k)return toast('Enter a weight');save('body/'+uid('b'),{d:Date.now(),k});render(true)},bwdel(d){save('body/'+d.id,{del:true});render(true)},retry(){boot()},async backup(){try{await schLocal.backup()}catch{toast('Backup failed')}}
};
const mv=(i,d)=>{const x=ed.x;[x[i],x[i+d]]=[x[i+d],x[i]];close();persist();drawKeep()};
const drawKeep=()=>{const y=$('#eb').scrollTop;drawEd();$('#eb').scrollTop=y};
function liveBlock(){if(ed?.mode==='live'){close();toast('Finish your current workout first');return true}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b){A[b.dataset.a]?.(b.dataset,b)}else if(e.target.id==='veil')close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#veil').hidden)close()});
document.addEventListener('focusin',e=>{if(e.target.matches('.row input'))setTimeout(()=>{try{e.target.select()}catch{}},0)});
document.addEventListener('input',e=>{const t=e.target,f=t.dataset.f;
  if(t.id==='q'){q=t.value;$('#xl').innerHTML=xlist($('#xl').dataset.p);return}
  if(t.id==='pk')return plateDraw();
  if(!ed)return;
  if(t.id==='en'){ed.n=t.value;return}if(t.id==='ef'){ed.f=t.value;return}if(t.id==='edn'){ed.d=t.value;return}
  if(t.id==='es'){const v=+new Date(t.value);if(v){const l=ed.end-ed.s;ed.s=v;ed.end=v+l}return}if(t.id==='edu'){ed.end=ed.s+(pn(t.value)||0)*6e4;return}
  if(!f)return;const x=ed.x[+t.dataset.i];if(f==='n'){x.n=t.value;persist();return}
  const s=x.s[+t.dataset.j];
  if(f==='d'){const g=t.value.replace(/\D/g,'').replace(/^0+/,'').slice(0,5);if(!g){s.d=null;t.value=''}else{s.d=+(g.slice(0,-2)||0)*60+ +g.slice(-2);t.value=(g.slice(0,-2)||'0')+':'+g.slice(-2).padStart(2,'0')}}
  else if(f==='m'){const v=pn(t.value);s.m=v==null?null:Math.round(v*1000)}
  else{const v=pn(t.value);s[f]=v==null?null:f==='k'?v:Math.round(v)}
  if(s.done){s.rec=false;evol()}persist()});
let impF=null;const doImp=async()=>{try{await schLocal.restore(impF);ls.set('pend',{});location.reload()}catch{toast('This file is not a valid backup')}};
document.addEventListener('change',e=>{if(e.target.id==='imp'){impF=e.target.files[0];if(!impF)return;if(liveBlock())return;if(WK.length)ask('Restore backup?','The workouts on this device will be replaced.','Replace',doImp);else doImp();return}const m={srest:['rest',v=>+v.value],sbar:['bar',v=>+v.value],ssound:['sound',v=>v.checked]}[e.target.id];if(m)save('meta/settings',{...SET,[m[0]]:m[1](e.target)})});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(tab==='stat'&&!$('#bw')?.matches(':focus'))render(true)},200)});

/* ---------- start ---------- */
const live0=v=>{if(v?.ed&&!ed){ed=v.ed;rest=v.rest||null;mini()}};
async function boot(){
  try{const h=await schLocal.history();base={w:{},r:{},x:{}};
    for(const[i,n,g,k]of h.exercises)base.x[i]={n,g,k};
    const S=a=>{const o={t:a[0]||0};['k','r','d','m','p'].forEach((f,i)=>{if(a[i+1]!=null)o[f]=a[i+1]});return o};
    h.routines.forEach(([id,n,f,x],o)=>base.r[id]={n,f,o:f?2-o:o,x:x.map(([e,n,rest,s])=>({e,n,rest,s:s.map(a=>({...S(a.slice(0,4)),r:null,a:a[4],b:a[5]}))}))});
    for(const[id,n,s,e,rid,d,x]of h.workouts)base.w[id]={n,s:s*1000,end:e*1000,rid,d,x:x.map(([e,n,s])=>({e,n,s:s.map(S)}))};
  }catch{$('#msg').innerHTML='Your workouts could not be loaded. Check your connection.<br><br><button class="btn red" data-a="retry">Try again</button>';return}
  rebuild();const l=ls.get('live');live0(l);render();if(ed)openEd();
  let u;try{u=await window.claude?.use?.('db')}catch{}
  if(!u){dbState='none';syncText();return}db=u;
  const seen=()=>{rebuild();if($('#ed').hidden&&$('#veil').hidden&&!document.activeElement?.matches('input'))render(true)};
  for(const c of Object.keys(cloud))db.collection(c).onSnapshot(s=>{const o={};for(const d of s.docs)o[d.id]=d.data();cloud[c]=o;if(!s.metadata.fromCache&&dbState==='wait')dbState='ok';
    if(c==='meta'){const v=o.live&&clone(o.live),n=ls.get('live');if(v?.ed&&!ed&&!(n&&n.u>=v.u)){live0(v);toast('Your current workout was restored')}rebuild()}else seen();syncText()},()=>{dbState='off';syncText()});
  flush()}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({tab}));
const go=d=>{if(d?.tab&&V[d.tab])tab=d.tab;boot()};hot?.ready?hot.ready(go):go(hot?.data);
}
