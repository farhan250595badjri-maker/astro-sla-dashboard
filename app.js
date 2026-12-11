// Astro Hub Fulfillment Monitoring — static dashboard. Data: data/manifest.json, data/days/YYYY-MM-DD.txt, data/partial/*.tsv
(function(){
'use strict';
const NF0=new Intl.NumberFormat('id-ID',{maximumFractionDigits:0}), NF1=new Intl.NumberFormat('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1}), NF2=new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2});
const fi=v=>v==null||!isFinite(v)?'—':NF0.format(v), f1=v=>v==null||!isFinite(v)?'—':NF1.format(v), f2=v=>v==null||!isFinite(v)?'—':NF2.format(v);
const fp=v=>v==null||!isFinite(v)?'—':NF1.format(v)+'%', fp2=v=>v==null||!isFinite(v)?'—':NF2.format(v)+'%', frp=v=>v==null||!isFinite(v)?'—':'Rp'+NF0.format(v);
const div=(a,b)=>b?a/b:null, pct=(a,b)=>b?100*a/b:null;
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const dl=s=>{ const d=+s.slice(8,10), m=+s.slice(5,7); return d+' '+MON[m-1]; };
const addDays=(s,n)=>{ const d=new Date(s+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const dayDiff=(a,b)=>Math.round((new Date(b+'T00:00:00Z')-new Date(a+'T00:00:00Z'))/864e5);
const C=['#58a6ff','#8b5cf6','#f0883e','#3fb950','#f85149','#d29922'];
const EDG=[0,0.5,1,1.5,2,2.5,3,4,5,6,7,8,10,12,15,20,25,30,40,50,60,90,120];
const DM=[{id:'wp',label:'Waiting picking'},{id:'pk',label:'Picking'},{id:'wd',label:'Waiting driver'},{id:'wdod',label:'Waiting delivery'},{id:'oda',label:'Delivery (perjalanan)'}];
const TDEF={miss:5,pool:70,p2f:25,opd:60,acc:99.9,canc:3};
let T=Object.assign({},TDEF); try{ Object.assign(T, JSON.parse(localStorage.getItem('astro_targets')||'{}')); }catch(e){}
const D={dh:[],hh:[],psz:[],kec:[],dur:[],pk:[],geo:[],pf:[],dates:[],hubs:[],rowsByDay:{},updated:null};
const F={hubs:new Set(),start:null,end:null};
let tab=(location.hash||'#summary').slice(1);
const $=id=>document.getElementById(id);

// ---------- loading ----------
function parseDay(txt){
  const L=txt.split('\n'); let sec=null, date=null, hubs=[], pickers=[];
  for(const line of L){
    if(!line) continue;
    if(line[0]==='#'){ const sp=line.indexOf(' '); sec=(sp<0?line:line.slice(0,sp)).slice(1);
      if(sec==='DATE') date=line.slice(6).trim(); if(sec==='ROWS') D.rowsByDay[date]=+line.slice(6); continue; }
    const a=line.split(',');
    switch(sec){
      case 'HUBS': hubs.push(line); break;
      case 'DH': { const n=a.map(Number); D.dh.push({date,hub:hubs[n[0]],all:n[1],paid:n[2],canc:n[3],comp:n[4],pool:n[5],npools:n[6],p2f:n[7],np2f:n[8],p2fP:n[9],np2fP:n[10],p2fN:n[11],np2fN:n[12],miss:n[13],ext:n[14],sku:n[15],qty:n[16],gmv:n[17],pick:n[18],npick:n[19],wpick:n[20],nwpick:n[21],dist:n[22],ndist:n[23]}); break; }
      case 'HH': D.hh.push({date,hub:hubs[+a[0]],hour:+a[1],paid:+a[2],comp:+a[3],pool:+a[4]}); break;
      case 'POOLSZ': D.psz.push({date,hub:hubs[+a[0]],s1:+a[1],s2:+a[2],s3:+a[3],s4:+a[4]}); break;
      case 'KEC': D.kec.push({date,hub:hubs[+a[0]],key:a[1],comp:+a[2],pool:+a[3],miss:+a[4],p2f:+a[5],np2f:+a[6]}); break;
      case 'DUR': D.dur.push({date,hub:hubs[+a[0]],k:+a[1],m:a[2],n:+a[3],s:+a[4],b:a[5].split(' ').map(Number)}); break;
      case 'PICKERS': pickers.push({hub:hubs[+a[0]],name:a.slice(1).join(',').trim()}); break;
      case 'PK': { const p=pickers[+a[0]]; let h=+a[6], c=0; while(h){ c+=h&1; h>>>=1; } D.pk.push({date,hub:p.hub,picker:p.name,n:+a[1],sku:+a[2],qty:+a[3],pick:+a[4],npick:+a[5],hrs:c,miss:+a[7]}); break; }
      case 'GEO': D.geo.push({date,hub:hubs[+a[0]],lat:+a[1],lon:+a[2],n:+a[3],pool:+a[4],miss:+a[5]}); break;
    }
  }
  return date;
}
function parsePartial(txt){
  const byCode={}; D.hubs.forEach(h=>{ byCode[h.split(' - ')[0]]=h; });
  const map={};
  D.pf.forEach(r=>{ map[r.date+'|'+r.order+'|'+r.pid]=r; });
  txt.split('\n').forEach(line=>{ const a=line.split('\t'); if(a.length<13) return;
    const q=+a[10]||0, f=+a[11]||0, gv=+a[12]||0; const note=(a[13]||'').trim();
    map[a[0]+'|'+a[1]+'|'+a[5]]={date:a[0],order:a[1],type:a[2],kitchen:+a[3]||0,hub:byCode[a[4]]||a[4],pid:a[5],product:a[6],cat:a[7],pickerId:a[8],picker:(a[9]||'').trim(),qty:q,ful:f,short:Math.max(q-f,0),gv,vshort:q?Math.round(gv*Math.max(q-f,0)/q):0,note:(note&&note!=='0')?note:''}; });
  D.pf=Object.values(map);
}
async function load(){
  const bust='?t='+Date.now();
  const man=await fetch('data/manifest.json'+bust).then(r=>{ if(!r.ok) throw new Error('manifest '+r.status); return r.json(); });
  D.updated=man.updated;
  const days=(man.days||[]).slice().sort();
  const texts=await Promise.all(days.map(d=>fetch('data/days/'+d+'.txt'+bust).then(r=>r.ok?r.text():'')));
  texts.forEach(t=>{ if(t) { const d=parseDay(t); if(d) D.dates.push(d); } });
  D.dates=[...new Set(D.dates)].sort();
  D.hubs=[...new Set(D.dh.map(r=>r.hub))].sort();
  for(const f of (man.partial||[]).slice().sort()){ const t=await fetch('data/partial/'+f+bust).then(r=>r.ok?r.text():''); if(t) parsePartial(t); }
  D.pf=D.pf.filter(r=>D.hubs.includes(r.hub));
}

// ---------- filters ----------
const okH=h=>!F.hubs.size||F.hubs.has(h);
const inR=(d,s=F.start,e=F.end)=>d>=s&&d<=e;
const sel=(arr,s,e)=>arr.filter(r=>okH(r.hub)&&inR(r.date,s,e));
function prevRange(){ const L=dayDiff(F.start,F.end)+1; return [addDays(F.start,-L), addDays(F.start,-1), L]; }
function initFilters(){
  const last=D.dates[D.dates.length-1], first=D.dates[0];
  ['f-start','f-end'].forEach(id=>{ $(id).min=first; $(id).max=last; });
  let saved={}; try{ saved=JSON.parse(sessionStorage.getItem('astro_f')||'{}'); }catch(e){}
  F.start=saved.start&&saved.start>=first&&saved.start<=last?saved.start:addDays(last,-6)<first?first:addDays(last,-6);
  F.end=saved.end&&saved.end>=first&&saved.end<=last?saved.end:last;
  (saved.hubs||[]).filter(h=>D.hubs.includes(h)).forEach(h=>F.hubs.add(h));
  $('f-start').value=F.start; $('f-end').value=F.end;
  $('f-start').onchange=e=>{ if(!e.target.value) return; F.start=e.target.value; if(F.start>F.end) F.end=F.start; changed(); };
  $('f-end').onchange=e=>{ if(!e.target.value) return; F.end=e.target.value; if(F.end<F.start) F.start=F.end; changed(); };
  document.querySelectorAll('#quick button').forEach(b=>b.onclick=()=>{ const q=b.dataset.q; if(q==='all'){ F.start=first; F.end=last; } else if(q==='1'){ const y=D.dates.length>1?D.dates[D.dates.length-2]:last; F.start=F.end=y; } else { F.end=last; F.start=addDays(last,-(+q-1)); if(F.start<first) F.start=first; } changed(); });
  const pop=$('ms-hub-pop');
  $('ms-hub-btn').onclick=()=>{ pop.hidden=!pop.hidden; if(!pop.hidden) drawHubList(); };
  $('ms-close').onclick=()=>{ pop.hidden=true; };
  $('ms-all').onclick=()=>{ F.hubs.clear(); drawHubList(); changed(); };
  $('ms-none').onclick=()=>{ F.hubs=new Set(['__none__']); drawHubList(); changed(); };
  $('ms-hub-q').oninput=drawHubList;
  document.addEventListener('click',e=>{ if(!$('ms-hub').contains(e.target)) pop.hidden=true; if(!$('target-pop').contains(e.target)&&e.target.id!=='btn-target') $('target-pop').hidden=true; });
  // targets
  document.querySelectorAll('[data-t]').forEach(inp=>{ inp.value=T[inp.dataset.t]; inp.onchange=()=>{ T[inp.dataset.t]=+inp.value; try{ localStorage.setItem('astro_targets',JSON.stringify(T)); }catch(e){} render(); }; });
  $('btn-target').onclick=()=>{ $('target-pop').hidden=!$('target-pop').hidden; };
  $('t-close').onclick=()=>{ $('target-pop').hidden=true; };
  $('t-reset').onclick=()=>{ T=Object.assign({},TDEF); try{ localStorage.removeItem('astro_targets'); }catch(e){} document.querySelectorAll('[data-t]').forEach(i=>i.value=T[i.dataset.t]); render(); };
  document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{ tab=b.dataset.tab; history.replaceState(null,'','#'+tab); render(); });
  ['hubday-m','pk-sort','dur-m','map-m','map-base'].forEach(id=>$(id).onchange=render);
  $('pk-q').oninput=()=>renderPicker(true);
  $('dur-m').innerHTML=DM.map(m=>`<option value="${m.id}">${m.label}</option>`).join('');
}
function drawHubList(){
  const q=$('ms-hub-q').value.toLowerCase(); const el=$('ms-hub-list'); el.replaceChildren();
  D.hubs.forEach(h=>{ if(q&&!h.toLowerCase().includes(q)) return; const lab=document.createElement('label'); const cb=document.createElement('input'); cb.type='checkbox';
    cb.checked=!F.hubs.size||F.hubs.has(h); cb.onchange=()=>{ let cur=F.hubs.size&&!F.hubs.has('__none__')?new Set(F.hubs):(F.hubs.has('__none__')?new Set():new Set(D.hubs));
      if(cb.checked) cur.add(h); else cur.delete(h); F.hubs=cur.size===D.hubs.length?new Set():(cur.size?cur:new Set(['__none__'])); changed(); };
    lab.append(cb,document.createTextNode(h)); el.appendChild(lab); });
}
function changed(){ $('f-start').value=F.start; $('f-end').value=F.end; try{ sessionStorage.setItem('astro_f',JSON.stringify({start:F.start,end:F.end,hubs:[...F.hubs]})); }catch(e){} render(); }

// ---------- metrics ----------
function hubAgg(s,e){
  const by={}; const g=h=>by[h]=by[h]||{hub:h,dates:new Set(),comp:0,paid:0,canc:0,pool:0,npools:0,p2f:0,np2f:0,p2fP:0,np2fP:0,p2fN:0,np2fN:0,miss:0,ext:0,sku:0,qty:0,gmv:0,pick:0,npick:0,dist:0,ndist:0,pkd:0,pko:0,pkhrs:0,pkset:new Set(),pfo:new Set(),pfl:0,pfs:0,pfv:0,s1:0,s2:0,s3:0,s4:0};
  sel(D.dh,s,e).forEach(r=>{ const a=g(r.hub); a.dates.add(r.date); ['comp','paid','canc','pool','npools','p2f','np2f','p2fP','np2fP','p2fN','np2fN','miss','ext','sku','qty','gmv','pick','npick','dist','ndist'].forEach(k=>a[k]+=r[k]); });
  sel(D.pk,s,e).forEach(r=>{ const a=g(r.hub); a.pkd++; a.pko+=r.n; a.pkhrs+=r.hrs; a.pkset.add(r.picker); });
  sel(D.pf,s,e).forEach(r=>{ const a=g(r.hub); a.pfo.add(r.order); a.pfl++; a.pfs+=r.short; a.pfv+=r.vshort; });
  sel(D.psz,s,e).forEach(r=>{ const a=g(r.hub); a.s1+=r.s1; a.s2+=r.s2; a.s3+=r.s3; a.s4+=r.s4; });
  return Object.values(by).map(metrics);
}
function metrics(a){
  const nd=a.dates.size||1;
  return Object.assign(a,{days:a.dates.size,perDay:a.comp/nd,poolPct:pct(a.pool,a.comp),opp:div(a.pool,a.npools),p2fAvg:div(a.p2f,a.np2f),p2fPool:div(a.p2fP,a.np2fP),p2fNon:div(a.p2fN,a.np2fN),
    missPct:pct(a.miss,a.comp),extPct:pct(a.ext,a.comp),cancPct:pct(a.canc,a.paid),aov:div(a.gmv,a.comp),skuPer:div(a.sku,a.comp),qtyPer:div(a.qty,a.comp),distAvg:div(a.dist,a.ndist),pickAvg:div(a.pick,a.npick),
    pickers:a.pkset.size,actPerDay:a.pkd/nd,opd:div(a.pko,a.pkd),oph:div(a.pko,a.pkhrs),pfOrders:a.pfo.size,pfPct:pct(a.pfo.size,a.comp),acc:a.comp?100*(1-a.pfo.size/a.comp):null,qacc:(a.qty+a.pfs)?100*a.qty/(a.qty+a.pfs):null});
}
function total(rows){
  const t={hub:'Total',dates:new Set(),pkset:new Set(),pfo:new Set()}; const keys=['comp','paid','canc','pool','npools','p2f','np2f','p2fP','np2fP','p2fN','np2fN','miss','ext','sku','qty','gmv','pick','npick','dist','ndist','pkd','pko','pkhrs','pfl','pfs','pfv','s1','s2','s3','s4'];
  keys.forEach(k=>t[k]=0); rows.forEach(r=>{ keys.forEach(k=>t[k]+=r[k]||0); r.dates.forEach(d=>t.dates.add(d)); r.pkset.forEach(p=>t.pkset.add(r.hub+'|'+p)); r.pfo.forEach(o=>t.pfo.add(o)); });
  const m=metrics(t); m.actPerDay=t.pkd/(t.dates.size||1); return m;
}
function daily(arrDates){
  const by={}; D.dh.filter(r=>okH(r.hub)).forEach(r=>{ const e=by[r.date]=by[r.date]||{date:r.date,comp:0,pool:0,npools:0,miss:0,p2f:0,np2f:0,gmv:0,qty:0,paid:0,canc:0,pfo:new Set(),pfs:0,pfv:0};
    ['comp','pool','npools','miss','p2f','np2f','gmv','qty','paid','canc'].forEach(k=>e[k]+=r[k]); });
  D.pf.filter(r=>okH(r.hub)&&by[r.date]).forEach(r=>{ const e=by[r.date]; e.pfo.add(r.order); e.pfs+=r.short; e.pfv+=r.vshort; });
  return Object.values(by).sort((a,b)=>a.date<b.date?-1:1).map(e=>Object.assign(e,{poolPct:pct(e.pool,e.comp),missPct:pct(e.miss,e.comp),p2fAvg:div(e.p2f,e.np2f),aov:div(e.gmv,e.comp),pf:e.pfo.size,acc:e.comp?100*(1-e.pfo.size/e.comp):null}));
}
const passes=m=>({miss:m.missPct!=null&&m.missPct<=T.miss,pool:m.poolPct!=null&&m.poolPct>=T.pool,p2f:m.p2fAvg!=null&&m.p2fAvg<=T.p2f,opd:m.opd!=null&&m.opd>=T.opd,acc:m.acc!=null&&m.acc>=T.acc,canc:m.cancPct!=null&&m.cancPct<=T.canc});

// ---------- ui helpers ----------
const tip=$('tip');
function showTip(ev,lines){ tip.replaceChildren(...lines.map(s=>{ const d=document.createElement('div'); d.textContent=s; return d; })); tip.hidden=false; let x=ev.clientX+14, y=ev.clientY+14; const w=tip.offsetWidth; if(x+w>innerWidth) x=ev.clientX-w-14; tip.style.left=x+'px'; tip.style.top=y+'px'; }
function hideTip(){ tip.hidden=true; }
function kpis(el, items){ el.innerHTML=''; items.forEach(it=>{ const d=document.createElement('div'); d.className='kpi'+(it.good===true?' good':it.good===false?' bad':''); d.innerHTML=`<div class="k"></div><div class="v"></div><div class="s"></div>`; d.children[0].textContent=it.k; d.children[1].textContent=it.v; d.children[2].innerHTML=it.s||''; el.appendChild(d); }); }
function delta(now,prev,{pp=false,inv=false,dec=1}={}){ if(now==null||prev==null||!isFinite(now)||!isFinite(prev)) return ''; const d=pp?now-prev:(prev?100*(now-prev)/prev:null); if(d==null) return ''; const up=d>0; const good=inv?!up:up; const s=(up?'▲ ':'▼ ')+(dec===2?NF2:NF1).format(Math.abs(d))+(pp?' pp':'%'); return `<span class="${Math.abs(d)<1e-9?'':good?'up':'down'}">${s}</span>`; }
function heatColor(v,lo,hi,bad){ if(v==null||!isFinite(v)||hi<=lo) return ''; const t=Math.max(0,Math.min(1,(v-lo)/(hi-lo))); const c=bad?'248,81,73':'88,166,255'; return `rgba(${c},${(0.08+0.62*t).toFixed(2)})`; }
function table(el, cols, rows, opt={}){
  const st=el._sort||opt.sort||null; let data=rows.slice();
  if(st){ const c=cols.find(c=>c.k===st.k); if(c){ const val=c.sv||(r=>r[c.k]); data.sort((a,b)=>{ const x=val(a), y=val(b); if(x==null) return 1; if(y==null) return -1; return (typeof x==='string'?x.localeCompare(y):x-y)*st.dir; }); } }
  const ext={}; cols.filter(c=>c.heat).forEach(c=>{ const v=data.map(r=>r[c.k]).filter(x=>x!=null&&isFinite(x)); ext[c.k]=[c.heatLo!=null?c.heatLo:d3.min(v),d3.max(v)]; });
  const t=document.createElement('table'); const hr=t.createTHead().insertRow();
  cols.forEach(c=>{ const th=document.createElement('th'); th.textContent=c.label+(st&&st.k===c.k?(st.dir>0?' ▲':' ▼'):''); if(c.l) th.className='l'; th.title='Urutkan';
    th.onclick=()=>{ el._sort={k:c.k,dir:st&&st.k===c.k?-st.dir:(c.l?1:-1)}; table(el,cols,rows,opt); }; hr.appendChild(th); });
  const tb=t.createTBody();
  if(!data.length){ const tr=tb.insertRow(); const td=tr.insertCell(); td.colSpan=cols.length; td.className='l'; td.textContent='Tidak ada data untuk filter ini.'; }
  const lim=opt.limit||2000;
  data.slice(0,lim).forEach(r=>{ const tr=tb.insertRow(); if(opt.bold&&opt.bold(r)) tr.style.fontWeight='600';
    cols.forEach(c=>{ const td=tr.insertCell(); if(c.l) td.className='l'; const v=r[c.k]; if(c.html) td.innerHTML=c.html(r); else td.textContent=c.f?c.f(v,r):(v==null?'—':v);
      if(c.heat&&v!=null){ const [lo,hi]=ext[c.k]; td.style.background=heatColor(v,lo,hi,c.heat==='bad'); } }); });
  if(data.length>lim){ const tr=tb.insertRow(); const td=tr.insertCell(); td.colSpan=cols.length; td.className='l muted'; td.textContent=`Menampilkan ${lim} dari ${data.length} baris.`; }
  el.replaceChildren(t);
}
function legend(el, items){ const d=document.createElement('div'); d.className='legend-row'; d.innerHTML=items.map(i=>`<span><i class="sw" style="background:${i.c}"></i>${i.t}</span>`).join(''); el.prepend(d); }
function barLine(el, rows, o){
  el.replaceChildren(); if(!rows.length){ el.textContent='Tidak ada data.'; return; }
  const W=el.clientWidth||800, H=o.h||250, m={t:10,r:56,b:26,l:56};
  const x=d3.scaleBand().domain(rows.map(r=>r.date)).range([m.l,W-m.r]).padding(0.25);
  const ymax=d3.max(rows,r=>o.bars.reduce((a,b)=>a+(r[b.k]||0),0))||1;
  const y=d3.scaleLinear().domain([0,ymax*1.08]).nice().range([H-m.b,m.t]);
  const lv=o.line?rows.map(r=>r[o.line.k]).filter(v=>v!=null&&isFinite(v)):[];
  const lo=d3.min(lv), hi=d3.max(lv); const pad=(hi-lo)*0.15||Math.abs(hi||1)*0.05;
  const y2=d3.scaleLinear().domain([o.line&&o.line.zero?0:lo-pad,hi+pad]).range([H-m.b,m.t]);
  const svg=d3.select(el).append('svg').attr('viewBox',`0 0 ${W} ${H}`).attr('height',H);
  svg.append('g').attr('class','grid').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W-m.l-m.r)).tickFormat('')).call(s=>s.select('.domain').remove());
  const step=Math.ceil(rows.length/(W/60));
  svg.append('g').attr('transform',`translate(0,${H-m.b})`).call(d3.axisBottom(x).tickValues(rows.map(r=>r.date).filter((_,i)=>i%step===0)).tickFormat(dl));
  svg.append('g').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(o.yf||(v=>NF0.format(v))));
  if(o.line) svg.append('g').attr('transform',`translate(${W-m.r},0)`).call(d3.axisRight(y2).ticks(5).tickFormat(o.line.f||(v=>NF1.format(v))));
  const op=r=>o.fade&&!inR(r.date)?0.3:1;
  let base=rows.map(()=>0);
  o.bars.forEach((b,bi)=>{ svg.append('g').selectAll('rect').data(rows).join('rect').attr('x',r=>x(r.date)).attr('width',x.bandwidth())
      .attr('y',(r,i)=>y(base[i]+(r[b.k]||0))).attr('height',(r,i)=>y(base[i])-y(base[i]+(r[b.k]||0))).attr('fill',b.c).attr('opacity',op);
    base=base.map((v,i)=>v+(rows[i][b.k]||0)); });
  if(o.line){ const pts=rows.filter(r=>r[o.line.k]!=null&&isFinite(r[o.line.k]));
    svg.append('path').datum(pts).attr('d',d3.line().x(r=>x(r.date)+x.bandwidth()/2).y(r=>y2(r[o.line.k]))).attr('fill','none').attr('stroke',o.line.c).attr('stroke-width',2);
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx',r=>x(r.date)+x.bandwidth()/2).attr('cy',r=>y2(r[o.line.k])).attr('r',3).attr('fill',o.line.c); }
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x',r=>x(r.date)-x.step()*x.paddingInner()/2).attr('width',x.step()).attr('y',m.t).attr('height',H-m.t-m.b).attr('fill','transparent')
    .on('pointermove',(ev,r)=>showTip(ev,o.tip(r))).on('pointerleave',hideTip).style('cursor',o.click?'pointer':'default').on('click',(ev,r)=>o.click&&o.click(r));
  legend(el,[...o.bars.map(b=>({c:b.c,t:b.label})),...(o.line?[{c:o.line.c,t:o.line.label+' (sumbu kanan)'}]:[])]);
}
function lines(el, rows, series, yf){
  el.replaceChildren(); if(!rows.length){ el.textContent='Tidak ada data.'; return; }
  const W=el.clientWidth||800, H=240, m={t:10,r:16,b:26,l:50};
  const x=d3.scalePoint().domain(rows.map(r=>r.date)).range([m.l,W-m.r]).padding(0.4);
  const vals=rows.flatMap(r=>series.map(s=>r[s.k])).filter(v=>v!=null&&isFinite(v));
  const y=d3.scaleLinear().domain([Math.min(0,d3.min(vals)),d3.max(vals)*1.1||1]).nice().range([H-m.b,m.t]);
  const svg=d3.select(el).append('svg').attr('viewBox',`0 0 ${W} ${H}`).attr('height',H);
  svg.append('g').attr('class','grid').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W-m.l-m.r)).tickFormat('')).call(s=>s.select('.domain').remove());
  svg.append('g').attr('transform',`translate(0,${H-m.b})`).call(d3.axisBottom(x).tickFormat(dl));
  svg.append('g').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(yf));
  series.forEach(s=>{ const pts=rows.filter(r=>r[s.k]!=null);
    svg.append('path').datum(pts).attr('d',d3.line().x(r=>x(r.date)).y(r=>y(r[s.k]))).attr('fill','none').attr('stroke',s.c).attr('stroke-width',2);
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx',r=>x(r.date)).attr('cy',r=>y(r[s.k])).attr('r',3).attr('fill',s.c)
      .on('pointermove',(ev,r)=>showTip(ev,[dl(r.date),...series.map(t=>t.label+': '+(r[t.k]==null?'—':f2(r[t.k])))])).on('pointerleave',hideTip); });
  legend(el,series.map(s=>({c:s.c,t:s.label})));
}

// ---------- tabs ----------
function renderSummary(){
  const rows=hubAgg(F.start,F.end), t=total(rows); const [ps,pe,L]=prevRange(); const p=total(hubAgg(ps,pe)); const hasP=p.comp>0;
  const cmp=(a,b,o)=>hasP?delta(a,b,o)+' vs '+L+' hari sebelumnya':'';
  kpis($('sum-kpis'),[
    {k:'Order selesai',v:fi(t.comp),s:fi(t.perDay)+'/hari · '+(hasP?delta(t.perDay,p.perDay)+' order/hari vs '+L+' hari sebelumnya':'')},
    {k:'Pooling',v:fp(t.poolPct),s:cmp(t.poolPct,p.poolPct,{pp:true}),good:t.poolPct>=T.pool},
    {k:'Bayar → selesai',v:f1(t.p2fAvg)+' mnt',s:cmp(t.p2fAvg,p.p2fAvg,{inv:true}),good:t.p2fAvg<=T.p2f},
    {k:'Missed SLA',v:fp(t.missPct),s:'Extreme '+fp(t.extPct)+' · '+cmp(t.missPct,p.missPct,{pp:true,inv:true}),good:t.missPct<=T.miss},
    {k:'Order batal',v:fp(t.cancPct),s:cmp(t.cancPct,p.cancPct,{pp:true,inv:true}),good:t.cancPct<=T.canc},
    {k:'AOV',v:frp(t.aov),s:cmp(t.aov,p.aov)},
    {k:'Order/picker/hari',v:f1(t.opd),s:fi(t.pickers)+' picker · '+cmp(t.opd,p.opd),good:t.opd>=T.opd},
    {k:'Akurasi fulfillment',v:fp2(t.acc),s:fi(t.pfOrders)+' order partial',good:t.acc>=T.acc}]);
  const dd=daily().map(r=>Object.assign(r,{non:r.comp-r.pool}));
  barLine($('sum-daily'),dd,{fade:true,bars:[{k:'pool',label:'Pooled',c:C[0]},{k:'non',label:'Tanpa pool',c:C[1]}],line:{k:'poolPct',label:'Pooling %',c:C[2],f:v=>NF0.format(v)+'%'},
    tip:r=>[dl(r.date),'Order selesai: '+fi(r.comp),'Pooled: '+fi(r.pool)+' ('+fp(r.poolPct)+')','Klik untuk pilih tanggal ini'],click:r=>{ F.start=F.end=r.date; changed(); }});
  barLine($('sum-sla'),dd,{fade:true,bars:[{k:'missPct',label:'Missed SLA %',c:C[4]}],yf:v=>NF1.format(v)+'%',line:{k:'p2fAvg',label:'Bayar → selesai (mnt)',c:C[0]},tip:r=>[dl(r.date),'Missed SLA: '+fp(r.missPct),'Bayar → selesai: '+f1(r.p2fAvg)+' mnt']});
  const al=rows.map(m=>{ const ps=passes(m); const miss=Object.entries(ps).filter(([,v])=>!v).map(([k])=>({miss:'Missed SLA',pool:'Pooling',p2f:'Bayar→selesai',opd:'Order/picker',acc:'Akurasi',canc:'Batal'})[k]); return Object.assign({},m,{fails:miss.length,failList:miss.join(', ')}); }).filter(r=>r.fails).sort((a,b)=>b.fails-a.fails||b.comp-a.comp);
  table($('sum-alert'),[{k:'hub',label:'Hub',l:1},{k:'fails',label:'Target meleset',f:fi},{k:'failList',label:'Yang meleset',l:1},{k:'comp',label:'Order',f:fi},{k:'missPct',label:'Missed %',f:f1},{k:'poolPct',label:'Pool %',f:f1},{k:'p2fAvg',label:'Bayar→selesai',f:f1},{k:'opd',label:'Order/picker/hari',f:f1},{k:'acc',label:'Akurasi %',f:f2}],al);
}
function renderWow(){
  const [ps,pe,L]=prevRange(); const cur=hubAgg(F.start,F.end), prev=hubAgg(ps,pe); const P={}; prev.forEach(r=>P[r.hub]=r);
  const tc=total(cur), tp=total(prev); const hasP=tp.comp>0;
  $('wow-note').textContent=`Periode terpilih ${dl(F.start)}–${dl(F.end)} (${L} hari) dibanding ${dl(ps)}–${dl(pe)}.`+(hasP?(tp.days<L?` Periode pembanding baru punya ${tp.days} hari data, jadi selisih jumlah order dan order partial tidak ditampilkan; metrik lain dibandingkan sebagai rata-rata.`:''):' Data periode pembanding belum tersedia, jadi kolom selisih kosong.');
  const rows=[Object.assign({},tc,{_p:tp}),...cur.map(r=>Object.assign({},r,{_p:P[r.hub]||{}}))];
  const dc=(k,o)=>({html:r=>(r[k]==null?'—':(o&&o.f||f1)(r[k]))+' '+(r._p&&r._p.comp&&(!(o&&o.count)||r._p.days>=L)?delta(r[k],r._p[k],o):''),sv:r=>r[k]});
  table($('wow-tbl'),[{k:'hub',label:'Hub',l:1},{k:'comp',label:'Order selesai',...dc('comp',{f:fi,count:true})},{k:'perDay',label:'Per hari',...dc('perDay',{f:fi})},{k:'poolPct',label:'Pooling %',...dc('poolPct',{pp:true})},
    {k:'missPct',label:'Missed SLA %',...dc('missPct',{pp:true,inv:true})},{k:'p2fAvg',label:'Bayar→selesai',...dc('p2fAvg',{inv:true})},{k:'aov',label:'AOV',...dc('aov',{f:frp})},{k:'opd',label:'Order/picker/hari',...dc('opd',{})},{k:'pfOrders',label:'Order partial',...dc('pfOrders',{f:fi,inv:true,count:true})}],
    rows,{bold:r=>r.hub==='Total'});
  // weekly
  const wk={}; const monday=d=>{ const x=new Date(d+'T00:00:00Z'); const w=(x.getUTCDay()+6)%7; x.setUTCDate(x.getUTCDate()-w); return x.toISOString().slice(0,10); };
  D.dates.forEach(d=>{ const k=monday(d); (wk[k]=wk[k]||[]).push(d); });
  const wrows=Object.entries(wk).sort().map(([k,ds])=>{ const t=total(hubAgg(ds[0],ds[ds.length-1])); return Object.assign(t,{week:dl(k)+' – '+dl(addDays(k,6)),nd:ds.length}); });
  wrows.forEach((r,i)=>{ r._p=i?wrows[i-1]:null; });
  const dw=(k,o)=>({html:r=>(r[k]==null?'—':(o&&o.f||f1)(r[k]))+' '+(r._p?delta(r[k],r._p[k],o):''),sv:r=>r[k]});
  table($('wow-week'),[{k:'week',label:'Minggu',l:1},{k:'nd',label:'Hari data',f:fi},{k:'perDay',label:'Order/hari',...dw('perDay',{f:fi})},{k:'poolPct',label:'Pooling %',...dw('poolPct',{pp:true})},{k:'missPct',label:'Missed SLA %',...dw('missPct',{pp:true,inv:true})},
    {k:'p2fAvg',label:'Bayar→selesai',...dw('p2fAvg',{inv:true})},{k:'aov',label:'AOV',...dw('aov',{f:frp})},{k:'opd',label:'Order/picker/hari',...dw('opd',{})},{k:'acc',label:'Akurasi %',...dw('acc',{pp:true,dec:2,f:f2})}],wrows);
}
function renderPerf(){
  const rows=hubAgg(F.start,F.end).map(m=>{ const p=passes(m); return Object.assign({},m,{_ps:p,score:Object.values(p).filter(Boolean).length}); });
  const pill=(k,f)=>({html:r=>`<span class="pill ${r._ps[k]?'ok':'bad'}">${f(r[{miss:'missPct',pool:'poolPct',p2f:'p2fAvg',opd:'opd',acc:'acc',canc:'cancPct'}[k]])}</span>`});
  table($('perf-tbl'),[{k:'hub',label:'Hub',l:1},{k:'score',label:'Skor (6)',f:fi},{k:'comp',label:'Order',f:fi},{k:'perDay',label:'Per hari',f:fi},
    {k:'missPct',label:'Missed SLA % ≤'+T.miss,...pill('miss',f2)},{k:'poolPct',label:'Pool % ≥'+T.pool,...pill('pool',f1)},{k:'p2fAvg',label:'Bayar→selesai ≤'+T.p2f,...pill('p2f',f1)},
    {k:'opd',label:'Order/picker/hari ≥'+T.opd,...pill('opd',f1)},{k:'acc',label:'Akurasi % ≥'+T.acc,...pill('acc',f2)},{k:'cancPct',label:'Batal % ≤'+T.canc,...pill('canc',f2)},
    {k:'aov',label:'AOV',f:frp},{k:'oph',label:'Order/jam aktif',f:f1}],rows,{sort:{k:'score',dir:-1}});
}
function renderSla(){
  const dd=daily().map(r=>Object.assign(r,{non:r.comp-r.pool}));
  barLine($('sla-daily'),dd,{fade:true,bars:[{k:'pool',label:'Pooled',c:C[0]},{k:'non',label:'Tanpa pool',c:C[1]}],line:{k:'poolPct',label:'Pooling %',c:C[2],f:v=>NF0.format(v)+'%'},
    tip:r=>[dl(r.date),'Order selesai: '+fi(r.comp),'Pooled: '+fi(r.pool)+' ('+fp(r.poolPct)+')','Grup pool: '+fi(r.npools)],click:r=>{ F.start=F.end=r.date; changed(); }});
  // hour heatmap
  const hh={}; sel(D.hh,F.start,F.end).forEach(r=>{ const k=r.date; const e=hh[k]=hh[k]||{date:k}; e['h'+r.hour]=(e['h'+r.hour]||0)+r.paid; });
  const hrows=Object.values(hh).sort((a,b)=>a.date<b.date?-1:1); const mx=d3.max(hrows,r=>d3.max(d3.range(24),h=>r['h'+h]||0))||1;
  const ht=document.createElement('table'); const hr=ht.createTHead().insertRow(); hr.innerHTML='<th class="l">Tanggal</th>'+d3.range(24).map(h=>`<th>${String(h).padStart(2,'0')}</th>`).join('');
  const tb=ht.createTBody(); hrows.forEach(r=>{ const tr=tb.insertRow(); tr.insertCell().outerHTML=`<td class="l">${dl(r.date)}</td>`; d3.range(24).forEach(h=>{ const v=r['h'+h]||0; const td=tr.insertCell(); td.textContent=v?fi(v):''; td.style.background=heatColor(v,0,mx); }); });
  $('sla-hour').replaceChildren(ht);
  // hub x day
  const m=$('hubday-m').value; const byH={}; const ds=D.dates.filter(d=>inR(d));
  sel(D.dh,F.start,F.end).forEach(r=>{ const v=m==='comp'?r.comp:m==='pool'?pct(r.pool,r.comp):m==='miss'?pct(r.miss,r.comp):div(r.p2f,r.np2f); (byH[r.hub]=byH[r.hub]||{hub:r.hub,tot:0})[r.date]=v; byH[r.hub].tot+=r.comp; });
  const fm=m==='comp'?fi:f1; const cols=[{k:'hub',label:'Hub',l:1},...ds.map(d=>({k:d,label:dl(d),f:fm,heat:m==='miss'||m==='p2f'?'bad':true}))];
  table($('sla-hubday'),cols,Object.values(byH).sort((a,b)=>b.tot-a.tot),{});
  // hub table
  const rows=hubAgg(F.start,F.end);
  table($('sla-hub'),[{k:'hub',label:'Hub',l:1},{k:'comp',label:'Order selesai',f:fi},{k:'perDay',label:'Per hari',f:fi},{k:'poolPct',label:'Pooling %',f:f1,heat:true},{k:'opp',label:'Order/pool',f:f2},{k:'s2',label:'Pool isi 2',f:fi},{k:'s3',label:'Pool isi 3',f:fi},{k:'s4',label:'Pool isi 4+',f:fi},
    {k:'p2fPool',label:'Bayar→selesai pooled',f:f1},{k:'p2fNon',label:'Non-pool',f:f1},{k:'missPct',label:'Missed SLA %',f:f1,heat:'bad'},{k:'cancPct',label:'Batal %',f:f1},{k:'distAvg',label:'Jarak (m)',f:fi}],rows,{sort:{k:'comp',dir:-1}});
  // kecamatan
  const kb={}; sel(D.kec,F.start,F.end).forEach(r=>{ const e=kb[r.key]=kb[r.key]||{key:r.key,comp:0,pool:0,miss:0,p2f:0,np2f:0,hubs:{}}; e.comp+=r.comp; e.pool+=r.pool; e.miss+=r.miss; e.p2f+=r.p2f; e.np2f+=r.np2f; e.hubs[r.hub]=(e.hubs[r.hub]||0)+r.comp; });
  const kr=Object.values(kb).filter(e=>e.comp>=50&&e.key!=='Kota Jakarta Barat|Kec. Grogol petamburan').map(e=>{ const [kota,kec]=e.key.split('|'); return {kota,kec:kec.replace(/^Kec(amatan|\.)\s{0,3}/i,''),hub:Object.entries(e.hubs).sort((a,b)=>b[1]-a[1])[0][0],comp:e.comp,poolPct:pct(e.pool,e.comp),missPct:pct(e.miss,e.comp),p2f:div(e.p2f,e.np2f)}; });
  table($('sla-kec'),[{k:'kec',label:'Kecamatan',l:1},{k:'kota',label:'Kota/Kab.',l:1},{k:'hub',label:'Hub utama',l:1},{k:'comp',label:'Order selesai',f:fi},{k:'poolPct',label:'Pooling %',f:f1,heat:true},{k:'missPct',label:'Missed SLA %',f:f1,heat:'bad'},{k:'p2f',label:'Bayar→selesai',f:f1}],kr,{sort:{k:'comp',dir:-1}});
}
function renderPicker(onlyTable){
  const rows=hubAgg(F.start,F.end); const t=total(rows);
  if(!onlyTable){
    kpis($('pk-kpis'),[{k:'Picker aktif per hari',v:f1(t.actPerDay),s:fi(t.pickers)+' picker berbeda'},{k:'Order per picker per hari',v:f1(t.opd),good:t.opd>=T.opd},{k:'SKU per picker per hari',v:f1(div(t.sku,t.pkd))},{k:'Waktu picking per order',v:f2(t.pickAvg)+' mnt'},{k:'Order per jam aktif',v:f1(t.oph)}]);
    table($('pk-hub'),[{k:'hub',label:'Hub',l:1},{k:'pickers',label:'Picker',f:fi},{k:'actPerDay',label:'Aktif/hari',f:f1},{k:'pko',label:'Order dipick',f:fi},{k:'opd',label:'Order/picker/hari',f:f1,heat:true},{k:'pickAvg',label:'Pick/order (mnt)',f:f2,heat:'bad'},{k:'oph',label:'Order/jam aktif',f:f1},{k:'missPct',label:'Missed SLA %',f:f1}],rows,{sort:{k:'opd',dir:-1}});
  }
  const ds=D.dates.filter(d=>inR(d)); const q=$('pk-q').value.trim().toLowerCase(); const by={};
  sel(D.pk,F.start,F.end).forEach(r=>{ const k=r.picker+'|'+r.hub; const e=by[k]=by[k]||{picker:r.picker,hub:r.hub.split(' - ')[0],tot:0,days:0,sku:0,pick:0,npick:0,hrs:0,miss:0}; e[r.date]=(e[r.date]||0)+r.n; e.tot+=r.n; e.days++; e.sku+=r.sku; e.pick+=r.pick; e.npick+=r.npick; e.hrs+=r.hrs; e.miss+=r.miss; });
  let pr=Object.values(by).filter(e=>!q||e.picker.toLowerCase().includes(q)).map(e=>Object.assign(e,{opd:div(e.tot,e.days),pickAvg:div(e.pick,e.npick),oph:div(e.tot,e.hrs),missPct:pct(e.miss,e.tot)}));
  const srt=$('pk-sort').value; const coll=new Intl.Collator('id',{sensitivity:'base'});
  pr.sort(srt==='orders'?(a,b)=>b.tot-a.tot:srt==='az'?(a,b)=>coll.compare(a.picker,b.picker):(a,b)=>coll.compare(b.picker,a.picker));
  const el=$('pk-tbl'); el._sort=null;
  table(el,[{k:'picker',label:'Picker',l:1},{k:'hub',label:'Hub',l:1},...ds.map(d=>({k:d,label:dl(d),f:v=>v?fi(v):'·',heat:true,heatLo:0})),{k:'tot',label:'Total',f:fi},{k:'days',label:'Hari aktif',f:fi},{k:'opd',label:'Order/hari',f:f1},{k:'pickAvg',label:'Pick/order',f:f2},{k:'oph',label:'Order/jam',f:f1},{k:'missPct',label:'Missed %',f:f1}],pr,{limit:1500});
}
function durAgg(rows){ const a={}; DM.forEach(m=>a[m.id]={i:{n:0,s:0,b:new Array(23).fill(0)},e:{n:0,s:0,b:new Array(23).fill(0)}});
  rows.forEach(r=>{ const x=a[r.m]; if(!x) return; const tg=[x.i]; if(r.k===0) tg.push(x.e); tg.forEach(t=>{ t.n+=r.n; t.s+=r.s; r.b.forEach((v,j)=>t.b[j]+=v); }); }); return a; }
function q(b,p){ const n=b.reduce((a,x)=>a+x,0); if(!n) return null; const tg=p*n; let c=0; for(let i=0;i<b.length;i++){ if(c+b[i]>=tg){ const lo=EDG[i], hi=i+1<EDG.length?EDG[i+1]:EDG[i]; return lo+(hi-lo)*(b[i]?(tg-c)/b[i]:0); } c+=b[i]; } return EDG[EDG.length-1]; }
function renderDur(){
  const a=durAgg(sel(D.dur,F.start,F.end));
  const kr=DM.map(m=>{ const x=a[m.id]; const ia=div(x.i.s,x.i.n), ea=div(x.e.s,x.e.n); return {metric:m.label,ia,im:q(x.i.b,.5),i9:q(x.i.b,.9),ea,em:q(x.e.b,.5),e9:q(x.e.b,.9),diff:ia!=null&&ea!=null?ia-ea:null}; });
  table($('dur-kpi'),[{k:'metric',label:'Tahap',l:1},{k:'ia',label:'Include · rata-rata',f:f2},{k:'im',label:'Include · median',f:f2},{k:'i9',label:'Include · TP90',f:f2},{k:'ea',label:'Exclude · rata-rata',f:f2},{k:'em',label:'Exclude · median',f:f2},{k:'e9',label:'Exclude · TP90',f:f2},
    {k:'diff',label:'Selisih rata-rata',html:r=>r.diff==null?'—':`<span class="${r.diff>0?'down':'up'}">${r.diff>0?'+':''}${f2(r.diff)}</span>`}],kr);
  const mid=$('dur-m').value||'wp'; const by={}; D.dur.filter(r=>okH(r.hub)&&r.m===mid).forEach(r=>{ const e=by[r.date]=by[r.date]||{date:r.date,in:0,is:0,en:0,es:0}; e.in+=r.n; e.is+=r.s; if(r.k===0){ e.en+=r.n; e.es+=r.s; } });
  lines($('dur-daily'),Object.values(by).sort((x,y)=>x.date<y.date?-1:1).map(e=>({date:e.date,incl:div(e.is,e.in),excl:div(e.es,e.en)})),[{k:'incl',label:'Include kitchen',c:C[0]},{k:'excl',label:'Exclude kitchen',c:C[1]}],v=>NF1.format(v));
  const hb={}; sel(D.dur,F.start,F.end).forEach(r=>{ (hb[r.hub]=hb[r.hub]||[]).push(r); });
  const hr=Object.entries(hb).map(([h,rs])=>{ const x=durAgg(rs); const o={hub:h,orders:x.wp.i.n}; DM.forEach(m=>{ o[m.id+'_i']=div(x[m.id].i.s,x[m.id].i.n); o[m.id+'_e']=div(x[m.id].e.s,x[m.id].e.n); }); return o; });
  table($('dur-hub'),[{k:'hub',label:'Hub',l:1},{k:'orders',label:'Order',f:fi},...DM.flatMap(m=>[{k:m.id+'_i',label:m.label+' In',f:f2,heat:'bad'},{k:m.id+'_e',label:m.label+' Ex',f:f2,heat:'bad'}])],hr,{sort:{k:'orders',dir:-1}});
}
function renderAov(){
  const rows=hubAgg(F.start,F.end), t=total(rows); const [ps,pe,L]=prevRange(); const P={}; hubAgg(ps,pe).forEach(r=>P[r.hub]=r); const tp=total(Object.values(P));
  kpis($('aov-kpis'),[{k:'AOV',v:frp(t.aov),s:tp.comp?delta(t.aov,tp.aov)+' vs '+L+' hari sebelumnya':''},{k:'GMV',v:'Rp'+NF1.format(t.gmv/1e9)+' M',s:'order selesai'},{k:'SKU per order',v:f2(t.skuPer)},{k:'Qty per order',v:f2(t.qtyPer)}]);
  barLine($('aov-daily'),daily().map(r=>Object.assign(r,{gmvJ:r.gmv/1e6})),{fade:true,bars:[{k:'gmvJ',label:'GMV (juta Rp)',c:C[1]}],line:{k:'aov',label:'AOV (Rp)',c:C[2],f:v=>NF0.format(v/1000)+'rb'},tip:r=>[dl(r.date),'GMV: Rp'+NF1.format(r.gmv/1e6)+' jt','AOV: '+frp(r.aov),'Order: '+fi(r.comp)]});
  table($('aov-hub'),[{k:'hub',label:'Hub',l:1},{k:'comp',label:'Order',f:fi},{k:'gmv',label:'GMV (Rp)',f:fi},{k:'aov',label:'AOV',html:r=>frp(r.aov)+' '+(P[r.hub]?delta(r.aov,P[r.hub].aov):''),sv:r=>r.aov},{k:'skuPer',label:'SKU/order',f:f2},{k:'qtyPer',label:'Qty/order',f:f2},{k:'poolPct',label:'Pooling %',f:f1}],rows,{sort:{k:'aov',dir:-1}});
}
function renderPartial(){
  const rows=hubAgg(F.start,F.end), t=total(rows); const pl=sel(D.pf,F.start,F.end);
  kpis($('pf-kpis'),[{k:'Order partial',v:fi(t.pfOrders),s:fp2(t.pfPct)+' dari order selesai'},{k:'Akurasi fulfillment (order)',v:fp2(t.acc),good:t.acc>=T.acc},{k:'Akurasi fulfillment (qty)',v:fp2(t.qacc)},{k:'Qty tidak terpenuhi',v:fi(t.pfs),s:fi(t.pfl)+' baris produk'},{k:'Nilai tidak terpenuhi',v:frp(t.pfv),s:fi(new Set(pl.map(r=>r.hub+'|'+r.picker)).size)+' picker terlibat'}]);
  barLine($('pf-daily'),daily(),{fade:true,bars:[{k:'pf',label:'Order partial',c:C[4]}],line:{k:'acc',label:'Akurasi order %',c:C[3],f:v=>NF2.format(v)+'%'},tip:r=>[dl(r.date),'Order partial: '+fi(r.pf)+' dari '+fi(r.comp),'Qty kurang: '+fi(r.pfs),'Nilai: '+frp(r.pfv),'Akurasi: '+fp2(r.acc)]});
  table($('pf-hub'),[{k:'hub',label:'Hub',l:1},{k:'comp',label:'Order selesai',f:fi},{k:'pfOrders',label:'Order partial',f:fi},{k:'pfl',label:'Baris produk',f:fi},{k:'pfs',label:'Qty kurang',f:fi},{k:'pfv',label:'Nilai kurang (Rp)',f:fi},{k:'pf10k',label:'Per 10 rb order',f:f1,heat:'bad'},{k:'acc',label:'Akurasi order %',f:f2},{k:'qacc',label:'Akurasi qty %',f:f2}],
    rows.map(r=>Object.assign(r,{pf10k:r.comp?1e4*r.pfOrders/r.comp:null})),{sort:{k:'pfOrders',dir:-1}});
  const picked={}; sel(D.pk,F.start,F.end).forEach(r=>{ const k=r.hub+'|'+r.picker.toLowerCase(); picked[k]=(picked[k]||0)+r.n; });
  const pb={}; pl.forEach(r=>{ const k=r.hub+'|'+r.picker.toLowerCase(); const e=pb[k]=pb[k]||{picker:r.picker,hub:r.hub.split(' - ')[0],o:new Set(),lines:0,short:0,val:0,days:new Set(),notes:{}}; e.o.add(r.order); e.lines++; e.short+=r.short; e.val+=r.vshort; e.days.add(r.date); const n=r.note||'Tanpa catatan'; e.notes[n]=(e.notes[n]||0)+1; e.picked=picked[k]||null; });
  table($('pf-pk'),[{k:'picker',label:'Picker',l:1},{k:'hub',label:'Hub',l:1},{k:'orders',label:'Order partial',f:fi},{k:'lines',label:'Baris produk',f:fi},{k:'short',label:'Qty kurang',f:fi},{k:'val',label:'Nilai kurang (Rp)',f:fi},{k:'nd',label:'Hari ada partial',f:fi},{k:'picked',label:'Order dipick',f:fi},{k:'rate',label:'% partial',f:f2,heat:'bad'},{k:'note',label:'Catatan terbanyak',l:1}],
    Object.values(pb).map(e=>Object.assign(e,{orders:e.o.size,nd:e.days.size,rate:e.picked?100*e.o.size/e.picked:null,note:Object.entries(e.notes).sort((a,b)=>b[1]-a[1])[0][0]})),{sort:{k:'orders',dir:-1}});
  table($('pf-line'),[{k:'date',label:'Tanggal',l:1,f:dl},{k:'order',label:'Order ID',l:1},{k:'hc',label:'Hub',l:1},{k:'picker',label:'Picker',l:1},{k:'product',label:'Produk',l:1},{k:'cat',label:'Jenis',l:1},{k:'qty',label:'Qty',f:fi},{k:'ful',label:'Terpenuhi',f:fi},{k:'vshort',label:'Nilai kurang (Rp)',f:fi},{k:'type',label:'Tipe order',l:1},{k:'note',label:'Catatan',l:1}],
    pl.map(r=>Object.assign({},r,{hc:r.hub.split(' - ')[0]})),{sort:{k:'date',dir:-1}});
}
let MAP=null, MLAYER=null, MBASE={}, MCUR=null, MFIT='';
function renderMap(){
  if(!window.L){ $('map').textContent='Peta gagal dimuat.'; return; }
  if(!MAP){ MAP=L.map('map',{preferCanvas:true}).setView([-6.3,106.85],11);
    MBASE.sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Esri World Imagery'});
    MBASE.street=L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{maxZoom:19,attribution:'© OpenStreetMap, © CARTO'}); }
  const base=$('map-base').value; if(MCUR!==base){ Object.values(MBASE).forEach(l=>MAP.removeLayer(l)); MBASE[base].addTo(MAP); MCUR=base; }
  setTimeout(()=>MAP.invalidateSize(),50);
  const m=$('map-m').value; const g={};
  sel(D.geo,F.start,F.end).forEach(r=>{ const k=r.lat+'|'+r.lon; const e=g[k]=g[k]||{lat:r.lat,lon:r.lon,n:0,pool:0,miss:0,hubs:{}}; e.n+=r.n; e.pool+=r.pool; e.miss+=r.miss; e.hubs[r.hub]=(e.hubs[r.hub]||0)+r.n; });
  let cells=Object.values(g); if(m!=='n') cells=cells.filter(c=>c.n>=5);
  const val=c=>m==='n'?c.n:m==='pool'?100*c.pool/c.n:100*c.miss/c.n;
  const vs=cells.map(val).sort((a,b)=>a-b); const lo=vs[Math.floor(vs.length*0.02)]||0, hi=vs[Math.floor(vs.length*0.98)]||1;
  const scale=m==='n'?d3.scaleSequentialLog(d3.interpolateYlOrRd).domain([Math.max(1,lo),Math.max(2,hi)]):m==='pool'?d3.scaleSequential(d3.interpolateViridis).domain([lo,hi]):d3.scaleSequential(d3.interpolateReds).domain([lo,hi]);
  if(MLAYER) MAP.removeLayer(MLAYER); MLAYER=L.layerGroup();
  const s=0.005; cells.forEach(c=>{ const la=c.lat*s, lo2=c.lon*s; const v=val(c); const top=Object.entries(c.hubs).sort((a,b)=>b[1]-a[1]);
    L.rectangle([[la-s/2,lo2-s/2],[la+s/2,lo2+s/2]],{stroke:false,fillColor:scale(Math.max(v,m==='n'?1:v)),fillOpacity:0.62})
      .bindPopup(`<b>${fi(c.n)} order selesai</b><br>Pooling ${fp(100*c.pool/c.n)} · Missed SLA ${fp(100*c.miss/c.n)}<br>${top.slice(0,3).map(([h,n])=>h+': '+fi(n)).join('<br>')}`).addTo(MLAYER); });
  MLAYER.addTo(MAP);
  const fitKey=[...F.hubs].join(',');
  if(cells.length&&MFIT!==fitKey){ const lats=cells.map(c=>c.lat*s), lons=cells.map(c=>c.lon*s); MAP.fitBounds([[d3.quantile(lats.sort((a,b)=>a-b),0.01),d3.quantile(lons.sort((a,b)=>a-b),0.01)],[d3.quantile(lats,0.99),d3.quantile(lons,0.99)]]); MFIT=fitKey; }
  $('map-legend').textContent=`${fi(cells.length)} kotak · ${fi(d3.sum(cells,c=>c.n))} order · skala warna ${m==='n'?'jumlah order (log)':m==='pool'?'pooling %':'missed SLA %'} dari ${m==='n'?fi(lo):f1(lo)} sampai ${m==='n'?fi(hi):f1(hi)}`+(m!=='n'?' (kotak dengan ≥5 order)':'');
}
const R={summary:renderSummary,wow:renderWow,perf:renderPerf,sla:renderSla,picker:()=>renderPicker(false),dur:renderDur,aov:renderAov,partial:renderPartial,map:renderMap};
function render(){
  if(!R[tab]) tab='summary';
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  document.querySelectorAll('.tab').forEach(s=>s.classList.toggle('on',s.id==='t-'+tab));
  const nh=F.hubs.has('__none__')?0:F.hubs.size; $('ms-hub-btn').textContent=F.hubs.has('__none__')?'Tidak ada hub dipilih':!nh?`Semua hub (${D.hubs.length})`:nh===1?[...F.hubs][0]:nh+' hub dipilih';
  try{ R[tab](); }catch(e){ console.error(e); $('status').textContent='Error: '+e.message; }
}
let rt=null; addEventListener('resize',()=>{ clearTimeout(rt); rt=setTimeout(render,200); });
load().then(()=>{
  if(!D.dates.length) throw new Error('belum ada data');
  const last=D.dates[D.dates.length-1];
  $('sub').textContent=`${D.hubs.length} hub · data ${dl(D.dates[0])}–${dl(last)} ${last.slice(0,4)} · sumber Data Studio "DA-OPS - Rev. SLA Details"`;
  $('status').textContent=D.updated?'Diperbarui '+new Date(D.updated).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):'';
  $('foot').textContent=`${NF0.format(d3.sum(D.dh,r=>r.all))} order (19 hub) dari ${D.dates.length} hari`;
  initFilters(); render();
}).catch(e=>{ $('sub').textContent='Data gagal dimuat: '+e.message; });
})();
