(function(){
  const slides=[...document.querySelectorAll('.slide')];
  const dots=document.getElementById('dots'), cont=document.getElementById('cont'), prog=document.getElementById('prog');
  const ant=document.getElementById('ant'), prox=document.getElementById('prox');
  let i=0;
  const ini=parseInt((location.hash||'').replace('#s',''),10);
  if(ini>=1&&ini<=slides.length) i=ini-1;

  slides.forEach((s,k)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Ir para o slide '+(k+1));b.onclick=()=>go(k);dots.appendChild(b)});

  function go(n){
    if(n<0||n>=slides.length) return;
    slides.forEach((s,k)=>{s.classList.toggle('active',k===n);s.classList.toggle('prev',k<n);s.setAttribute('aria-hidden',k===n?'false':'true')});
    [...dots.children].forEach((d,k)=>d.setAttribute('aria-current',k===n?'true':'false'));
    i=n;cont.textContent=(n+1)+' / '+slides.length;prog.style.width=((n+1)/slides.length*100)+'%';
    ant.disabled=n===0;prox.disabled=n===slides.length-1;
    slides[n].scrollTop=0;
    if(slides[n].querySelector('.demo')) t0=performance.now();
  }
  ant.onclick=()=>go(i-1);prox.onclick=()=>go(i+1);
  document.addEventListener('keydown',e=>{
    if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();go(i+1)}
    if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(i-1)}
    if(e.key==='Home')go(0); if(e.key==='End')go(slides.length-1);
  });
  let x0=null,y0=null;
  document.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
  document.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3) go(dx<0?i+1:i-1);x0=null},{passive:true});

  // destaca o passo em sincronia com a animação de 10s
  const passos=[...document.querySelectorAll('#passos li')];
  const reduz=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t0=performance.now();
  function tick(t){
    const p=((t-t0)%10000)/100;
    passos.forEach(li=>li.classList.toggle('on',!reduz&&p>=+li.dataset.ini&&p<+li.dataset.fim));
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // QR decorativo
  const qr=document.getElementById('qr');
  const m=["11111110101","10000010010","10111010111","10111010001","10111010110","10000010011","11111110101","00000000110","11011011010","01100101101","11010110011"];
  m.join('').split('').forEach(c=>{const s=document.createElement('span');if(c==='0')s.className='o';qr.appendChild(s)});

  go(i);
})();(function(){var c=window.APROXIMA||{},p=document.getElementById('pedir');
 if(p&&c.pagamentoUrl)p.href=c.pagamentoUrl;})();
