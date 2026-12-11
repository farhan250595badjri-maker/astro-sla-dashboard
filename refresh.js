// Auto refresh: checks data/manifest.json on a timer and reloads the page when new data was uploaded.
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const on=$('auto-on'), sel=$('auto-int'), btn=$('btn-refresh'), info=$('auto-next');
  if(!on) return;
  let st={}; try{ st=JSON.parse(localStorage.getItem('astro_auto')||'{}'); }catch(e){}
  on.checked=!!st.on; if(st.min) sel.value=String(st.min);
  let known=null, next=0;
  const save=()=>{ try{ localStorage.setItem('astro_auto',JSON.stringify({on:on.checked,min:+sel.value})); }catch(e){} };
  const hhmm=t=>new Date(t).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
  function plan(){ next=Date.now()+(+sel.value)*60000; show(); }
  function show(msg){ info.textContent = msg || (on.checked ? 'cek berikutnya '+hhmm(next) : ''); }
  async function manifest(){ const r=await fetch('data/manifest.json?t='+Date.now(),{cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }
  async function check(force){
    show('memeriksa data…');
    try{
      const m=await manifest();
      if(known===null) known=m;
      if(force || m.updated!==known.updated || (m.days||[]).length!==(known.days||[]).length){
        // keep the chosen filters; if the range ended on the last day, move it to the new last day
        try{ const f=JSON.parse(sessionStorage.getItem('astro_f')||'{}'); const oldLast=(known.days||[]).slice().sort().pop(), newLast=(m.days||[]).slice().sort().pop();
          if(f.end && f.end===oldLast && newLast && newLast!==oldLast){ f.end=newLast; sessionStorage.setItem('astro_f',JSON.stringify(f)); } }catch(e){}
        location.reload(); return;
      }
      plan(); show('tidak ada data baru · cek berikutnya '+hhmm(next));
    }catch(e){ plan(); show('gagal memeriksa ('+e.message+') · coba lagi '+hhmm(next)); }
  }
  on.onchange=()=>{ save(); if(on.checked){ plan(); } show(); };
  sel.onchange=()=>{ save(); if(on.checked) plan(); };
  btn.onclick=()=>check(true);
  manifest().then(m=>{ known=m; }).catch(()=>{});
  if(on.checked) plan(); show();
  setInterval(()=>{ if(on.checked && next && Date.now()>=next) check(false); }, 20000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden && on.checked && next && Date.now()>=next) check(false); });
})();
