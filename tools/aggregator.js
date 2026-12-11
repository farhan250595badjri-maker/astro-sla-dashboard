// Injected into the Data Studio report tab (built-in browser) with page.evaluate(<this file's text>).
// Captures each CSV export as a Blob, aggregates it per day, packs one day into gzip frames.
(function(){
  if (window.SPP) return;
  const EDGES=[0.5,1,1.5,2,2.5,3,4,5,6,7,8,10,12,15,20,25,30,40,50,60,90,120];
  const MET={wp:'payment_to_picking',pk:'picking_to_packing',wpk:'waiting_packer',pwd:'packing_to_waiting_driver',wd:'waiting_driver',wdod:'waiting_driver_to_on_delivery',itd:'in_transit_to_delivery',oda:'on_delivery_to_arrived',atc:'arrived_to_completed'};
  const MON={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Sept:'09',Oct:'10',Nov:'11',Dec:'12'};
  const iso=s=>{ const m=/^(\d+) (\w+) (\d{4})$/.exec(s||''); return m?m[3]+'-'+MON[m[2]]+'-'+String(m[1]).padStart(2,'0'):null; };
  const S=window.SPP={blobs:[], days:{}, status:{}};
  const o=URL.createObjectURL; URL.createObjectURL=function(b){ const u=o.call(URL,b); try{ if(b instanceof Blob && b.size>100000) S.blobs.push(b); }catch(e){} return u; };
  S.process=async function(blob){
    const A={dh:{},dhh:{},kec:{},pk:{},poolsz:{},dur:{},hh:{},kec2:{},geo:{},rows:0,date:null}; const pools={};
    const reader=blob.stream().getReader(); const dec=new TextDecoder();
    let header=null, idx={}, field='', row=[], inQ=false;
    const inc=(o,k,f,v=1)=>{ let r=o[k]; if(!r){r=o[k]={};} r[f]=(r[f]||0)+v; return r;};
    const add=(r,f,v)=>{ r[f]=(r[f]||0)+v; };
    const num=s=>{ if(s===undefined||s==='-'||s==='') return null; const n=+s; return isNaN(n)?null:n; };
    const hourOf=s=>{ const m=/, (\d\d):/.exec(s||''); return m?+m[1]:null; };
    const kecOf=a=>{ if(!a||a==='-') return null; const p=a.split(', '); for(let i=p.length-1;i>0;i--){ if(/^(Kota|Kabupaten|Kab\.|Kab) /.test(p[i])) return p[i].replace(/^Kabupaten /,'Kab. ')+'|'+p[i-1]; } return null; };
    function handle(r){
      if(!header){ header=r; r.forEach((h,i)=>idx[h]=i); return; }
      const g=h=>r[idx[h]]; const date=iso(g('Date')), hub=g('Location Name'), os=g('Order Status');
      if(!date) return; A.date=A.date||date; A.rows++;
      const ss=g('SLA Status'), es=g('Extreme SLA Status'), ps=g('Pool Status');
      const k=date+'|'+hub; const d=inc(A.dh,k,'all');
      if(os==='Payment Expired'){ add(d,'exp',1); return; }
      add(d,'paid',1); if(/cancel/i.test(os)) add(d,'canc',1);
      const hr=hourOf(g('Payment Time')); const hh=inc(A.dhh,date+'|'+hr,'paid'); const hh2=inc(A.hh,hub+'|'+hr,'paid');
      if(os!=='Completed') return;
      const pooled=ps==='POOL'; add(d,'comp',1); add(hh,'comp',1); add(hh2,'comp',1);
      if(pooled){ add(d,'pool',1); add(hh,'pool',1); add(hh2,'pool',1); const pn=g('pool_number'); if(pn&&pn!=='-'){ const pk=k+'|'+pn; pools[pk]=(pools[pk]||0)+1; } }
      const p2f=num(g('payment_to_fulfill')); const missed=ss==='Missed SLA', ext=es==='Extreme SLA';
      if(p2f!==null){ add(d,'p2f',p2f); add(d,'np2f',1); if(pooled){add(d,'p2fP',p2f); add(d,'np2fP',1);} else {add(d,'p2fN',p2f); add(d,'np2fN',1);} }
      if(missed) add(d,'miss',1); if(ext) add(d,'ext',1);
      const sku=num(g('jumlah_sku'))||0, qty=num(g('quantity_fulfilled'))||0, gmv=num(g('GMV, IDR'))||0;
      add(d,'sku',sku); add(d,'qty',qty); add(d,'gmv',gmv);
      const pick=num(g('picking_to_packing')), wp=num(g('payment_to_picking')), dist=num(g('Hub to Customer Distance, Meter'));
      if(pick!==null){ add(d,'pick',pick); add(d,'npick',1); } if(wp!==null){ add(d,'wpick',wp); add(d,'nwpick',1); } if(dist!==null){ add(d,'dist',dist); add(d,'ndist',1); }
      const kit=g('Is Astro Kitchen')==='true'?1:0;
      for(const m in MET){ const v=num(g(MET[m])); if(v===null||v<0) continue; const key=k+'|'+kit+'|'+m; let e=A.dur[key]; if(!e){ e=A.dur[key]={n:0,s:0,b:new Array(EDGES.length+1).fill(0)}; } e.n++; e.s+=v; let bi=0; while(bi<EDGES.length&&v>=EDGES[bi]) bi++; e.b[bi]++; }
      const kc=kecOf(g('Customer Address'));
      if(kc){ const e=inc(A.kec,kc,'comp'); if(pooled) add(e,'pool',1); if(missed) add(e,'miss',1); if(p2f!==null){add(e,'p2f',p2f); add(e,'np2f',1);} e.hubs=e.hubs||{}; e.hubs[hub]=(e.hubs[hub]||0)+1; }
      if(kc){ const e2=inc(A.kec2,hub+'|'+kc,'comp'); if(pooled) add(e2,'pool',1); if(missed) add(e2,'miss',1); if(p2f!==null){add(e2,'p2f',p2f); add(e2,'np2f',1);} }
      const la=num(g('Customer Latitude')), lo=num(g('Customer Longitude'));
      if(la!==null&&lo!==null&&la<0&&la>-9&&lo>104&&lo<110){ const ge=inc(A.geo,hub+'|'+Math.round(la/0.005)+'|'+Math.round(lo/0.005),'n'); if(pooled) add(ge,'pool',1); if(missed) add(ge,'miss',1); }
      const pn=g('picker_name');
      if(pn&&pn!=='-'){ const e=inc(A.pk,hub+'|'+pn,'n'); add(e,'sku',sku); add(e,'qty',qty); if(pick!==null){add(e,'pick',pick); add(e,'npick',1);} const ph=hourOf(g('Picking Time')); if(ph!==null) e.hrs=(e.hrs||0)|(1<<ph); if(missed) add(e,'miss',1); }
    }
    while(true){ const {done,value}=await reader.read(); const s=done?'':dec.decode(value,{stream:true});
      for(let i=0,L=s.length;i<L;i++){ const c=s.charCodeAt(i);
        if(inQ){ if(c===34){ if(s.charCodeAt(i+1)===34){ field+='"'; i++; } else inQ=false; } else field+=s[i]; }
        else if(c===34) inQ=true; else if(c===44){ row.push(field); field=''; } else if(c===13){} else if(c===10){ row.push(field); field=''; handle(row); row=[]; } else field+=s[i]; }
      if(done){ if(field||row.length){ row.push(field); handle(row);} break; } }
    for(const pk in pools){ const n=pools[pk]; const p=pk.split('|'); const e=A.poolsz[p[1]]=A.poolsz[p[1]]||{}; const b=n>=4?'4':String(n); e[b]=(e[b]||0)+1; const dk=p[0]+'|'+p[1]; A.dh[dk].npools=(A.dh[dk].npools||0)+1; }
    S.days[A.date]=A; return {date:A.date, rows:A.rows};
  };
  // Pack one processed day as text (same sections as base file, dates as ISO), gzip it, prepare frames.
  S.pack=async function(date){
    const A=S.days[date]; const hubs=[...new Set(Object.keys(A.dh).map(k=>k.split('|')[1]))].sort(); const hi=h=>hubs.indexOf(h);
    let s='#DATE '+date+'\n#ROWS '+A.rows+'\n#HUBS\n'+hubs.join('\n')+'\n#DH d,h,all,paid,canc,comp,pool,npools,p2f,np2f,p2fP,np2fP,p2fN,np2fN,miss,ext,sku,qty,gmv,pick,npick,wpick,nwpick,dist,ndist\n';
    for(const k in A.dh){ const [d,h]=k.split('|'); const r=A.dh[k]; s+=[d,hi(h),...['all','paid','canc','comp','pool','npools'].map(f=>r[f]||0),...['p2f','np2f','p2fP','np2fP','p2fN','np2fN'].map(f=>Math.round((r[f]||0)*10)/10),r.miss||0,r.ext||0,r.sku||0,r.qty||0,r.gmv||0,Math.round((r.pick||0)*10)/10,r.npick||0,Math.round((r.wpick||0)*10)/10,r.nwpick||0,r.dist||0,r.ndist||0].join(',')+'\n'; }
    s+='#DHH d,hour,paid,comp,pool\n'; for(const k in A.dhh){ const [d,h]=k.split('|'); const r=A.dhh[k]; s+=[d,h,r.paid||0,r.comp||0,r.pool||0].join(',')+'\n'; }
    s+='#POOLSZ h,s1,s2,s3,s4p\n'; for(const h in A.poolsz){ const e=A.poolsz[h]; s+=[hi(h),e['1']||0,e['2']||0,e['3']||0,e['4']||0].join(',')+'\n'; }
    s+='#KEC kota|kec\tcomp\tpool\tmiss\tp2f\tnp2f\thubs\n'; for(const k in A.kec){ const e=A.kec[k]; s+=[k,e.comp||0,e.pool||0,e.miss||0,Math.round(e.p2f||0),e.np2f||0,Object.entries(e.hubs||{}).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([h,n])=>hi(h)+':'+n).join(';')].join('\t')+'\n'; }
    s+='#DUR d,h,k,m,n,s,bins\n'; for(const k in A.dur){ const [d,h,kk,m]=k.split('|'); const e=A.dur[k]; s+=[d,hi(h),kk,m,e.n,Math.round(e.s*100)/100,e.b.join(' ')].join(',')+'\n'; }
    const pl=[], pi={}, rows=[]; for(const k in A.pk){ const [h,p]=k.split('|'); const key=hi(h)+'|'+p; if(!(key in pi)){ pi[key]=pl.length; pl.push(hi(h)+'\t'+p); } const e=A.pk[k]; rows.push([pi[key],date,e.n||0,e.sku||0,e.qty||0,Math.round((e.pick||0)*10)/10,e.npick||0,e.hrs||0,e.miss||0].join(',')); }
    s+='#PICKERS h\tname\n'+pl.join('\n')+'\n#PK p,d,n,sku,qty,pick,npick,hrs,miss\n'+rows.join('\n')+'\n#END\n';
    const cs=new CompressionStream('gzip'); const w=cs.writable.getWriter(); w.write(new TextEncoder().encode(s)); w.close();
    S.gz=new Uint8Array(await new Response(cs.readable).arrayBuffer()); S.nfr=Math.ceil(S.gz.length/22000);
    let c=document.getElementById('__enc'); if(!c){ c=document.createElement('canvas'); c.id='__enc'; c.width=innerWidth; c.height=innerHeight; c.style.cssText='position:fixed;left:0;top:0;width:'+innerWidth+'px;height:'+innerHeight+'px;z-index:2147483647;background:#fff'; document.body.appendChild(c); }
    return {date, rows:A.rows, bytes:s.length, gz:S.gz.length, frames:S.nfr, W:innerWidth, H:innerHeight};
  };
  // Site file for the GitHub Pages dashboard: only the hubs in S.SITE_HUBS, ISO date, per-hub hours / kecamatan / map grid.
  S.SITE_HUBS=['BBK','BKJ','CAM','CGS','DST','GWB','JTG','JTI','KJT','KLN','LIM','MGR','MRG','MSB','PGD','PHW','SKR','SWG','TSY'];
  S.packSite=function(date){
    const A=S.days[date]; const ok=h=>S.SITE_HUBS.includes(String(h).split(' - ')[0]);
    const hubs=[...new Set(Object.keys(A.dh).map(k=>k.split('|')[1]))].filter(ok).sort(); const hi=h=>hubs.indexOf(h);
    const R=(x,n=10)=>Math.round((x||0)*n)/n; const L=[];
    L.push('#DATE '+date,'#ROWS '+A.rows,'#HUBS',...hubs,'#DH h,all,paid,canc,comp,pool,npools,p2f,np2f,p2fP,np2fP,p2fN,np2fN,miss,ext,sku,qty,gmv,pick,npick,wpick,nwpick,dist,ndist');
    for(const k in A.dh){ const h=k.split('|')[1]; if(!ok(h)) continue; const r=A.dh[k];
      L.push([hi(h),r.all||0,r.paid||0,r.canc||0,r.comp||0,r.pool||0,r.npools||0,R(r.p2f),r.np2f||0,R(r.p2fP),r.np2fP||0,R(r.p2fN),r.np2fN||0,r.miss||0,r.ext||0,r.sku||0,r.qty||0,r.gmv||0,R(r.pick),r.npick||0,R(r.wpick),r.nwpick||0,r.dist||0,r.ndist||0].join(',')); }
    L.push('#HH h,hour,paid,comp,pool'); for(const k in A.hh){ const [h,hr]=k.split('|'); if(!ok(h)||hr==='null') continue; const r=A.hh[k]; L.push([hi(h),hr,r.paid||0,r.comp||0,r.pool||0].join(',')); }
    L.push('#POOLSZ h,s1,s2,s3,s4p'); for(const h in A.poolsz){ if(!ok(h)) continue; const e=A.poolsz[h]; L.push([hi(h),e['1']||0,e['2']||0,e['3']||0,e['4']||0].join(',')); }
    L.push('#KEC h,key,comp,pool,miss,p2f,np2f'); for(const k in A.kec2){ const i=k.indexOf('|'); const h=k.slice(0,i); if(!ok(h)) continue; const e=A.kec2[k]; L.push([hi(h),k.slice(i+1).replace(/,/g,' '),e.comp||0,e.pool||0,e.miss||0,Math.round(e.p2f||0),e.np2f||0].join(',')); }
    L.push('#DUR h,k,m,n,s,bins'); for(const k in A.dur){ const [,h,kk,m]=k.split('|'); if(!ok(h)) continue; const e=A.dur[k]; L.push([hi(h),kk,m,e.n,Math.round(e.s*100)/100,e.b.join(' ')].join(',')); }
    const pl=[], pi={}, rows=[]; for(const k in A.pk){ const i=k.indexOf('|'); const h=k.slice(0,i), p=k.slice(i+1); if(!ok(h)) continue; const key=hi(h)+'|'+p; if(!(key in pi)){ pi[key]=pl.length; pl.push(hi(h)+','+p.replace(/,/g,' ')); } const e=A.pk[k]; rows.push([pi[key],e.n||0,e.sku||0,e.qty||0,R(e.pick),e.npick||0,e.hrs||0,e.miss||0].join(',')); }
    L.push('#PICKERS h,name',...pl,'#PK p,n,sku,qty,pick,npick,hrs,miss',...rows);
    L.push('#GEO h,lat,lon,n,pool,miss'); for(const k in A.geo){ const [h,la,lo]=k.split('|'); if(!ok(h)) continue; const e=A.geo[k]; L.push([hi(h),la,lo,e.n||0,e.pool||0,e.miss||0].join(',')); }
    L.push('#END'); return L.join('\n')+'\n';
  };
  // Draws frame fi: 2px black/white cells from (16,16), header [0xA7, fi, nfr, lenHi, lenLo, dayOfMonth].
  S.drawFrame=function(fi, dayNum){ const c=document.getElementById('__enc'); const g=c.getContext('2d'); const W=c.width,H=c.height; g.fillStyle='#fff'; g.fillRect(0,0,W,H); g.fillStyle='#000';
    const chunk=S.gz.subarray(fi*22000,(fi+1)*22000); const hdr=new Uint8Array([0xA7,fi,S.nfr,chunk.length>>8,chunk.length&255,dayNum]);
    const data=new Uint8Array(hdr.length+chunk.length); data.set(hdr); data.set(chunk,hdr.length); let bi=0; const nb=data.length*8;
    for(let y=16;y+2<=H-16;y+=2) for(let x=16;x+2<=W-16;x+=2){ if(bi>=nb) return; if((data[bi>>3]>>(7-(bi&7)))&1) g.fillRect(x,y,2,2); bi++; } };
  S.clear=function(){ document.getElementById('__enc')?.remove(); };
})();
