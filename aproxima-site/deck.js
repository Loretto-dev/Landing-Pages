(function(){
  const C=window.APROXIMA||{};
  const ls={get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
  const st=document.createElement('style');
  st.textContent='.fd{display:grid;gap:12px;width:min(26rem,100%)}.fd label{display:grid;gap:6px;font-weight:700;font-size:.88rem}.fd input{width:100%;background:#0F2342;border:1.5px solid var(--linha);color:var(--papel);border-radius:12px;padding:13px 14px;font:inherit;font-size:16px}.fd input:focus-visible{outline:3px solid var(--ambar);outline-offset:2px}.fd .er{color:#FF7A7A;font-size:.85rem;min-height:1.2em;margin:0}.passo{font-size:.78rem;letter-spacing:.16em;text-transform:uppercase;color:var(--ambar);font-weight:800}.codigo{font-family:var(--f-display);font-weight:800;font-size:clamp(1.6rem,5vw,2.4rem);color:var(--ambar);letter-spacing:.06em}.zapgrande{display:flex;align-items:center;justify-content:center;gap:12px;width:min(26rem,100%);padding:20px 24px;border-radius:18px;background:var(--zap);color:#062b14;font-weight:800;font-size:1.15rem;text-decoration:none}.msgtela{background:#005c4b;color:#e9edef;padding:14px 16px;border-radius:14px 14px 4px 14px;max-width:26rem;font-size:1rem}.centro .txt{align-items:center;text-align:center;margin-inline:auto}.centro p{margin-inline:auto}.semnav .barra{display:none}.lista4{display:grid;gap:10px;list-style:none;margin:0;padding:0;counter-reset:n}.lista4 li{display:grid;grid-template-columns:36px 1fr;gap:12px;align-items:center}.lista4 li:before{counter-increment:n;content:counter(n);width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--sinal);color:var(--noite);font-family:var(--f-display);font-weight:800}.lista4 b{display:block}.lista4 span{color:var(--nevoa);font-size:.92rem}.pix{display:grid;gap:12px;width:min(26rem,100%)}.pix[hidden],.fd[hidden]{display:none}.qrbox{background:#fff;border-radius:16px;padding:14px;width:min(240px,70vw);aspect-ratio:1}.qrbox svg{display:block;width:100%;height:100%}.cola{display:grid;gap:6px;font-weight:700;font-size:.88rem}.cola textarea{width:100%;background:#0F2342;border:1.5px solid var(--linha);color:var(--papel);border-radius:12px;padding:10px 12px;font:inherit;font-size:13px;resize:none;word-break:break-all}.espera{margin:0;color:var(--sinal);font-weight:700;font-size:.95rem}.espera:before{content:"";display:inline-block;width:.7em;height:.7em;border-radius:50%;background:currentColor;margin-right:.5em;animation:pisca 1.2s ease-in-out infinite}@keyframes pisca{50%{opacity:.25}}@media (prefers-reduced-motion:reduce){.espera:before{animation:none}}';
  document.head.appendChild(st);
  const sec=(label,inner,cls)=>{const s=document.createElement('section');s.className='slide solo '+(cls||'');s.setAttribute('aria-label',label);s.innerHTML='<div class="txt">'+inner+'</div>';return s};
  const barra=document.querySelector('.barra');
  const pedido=ls.get('aproxima-pedido')||{};
  const cod=()=>pedido.id?pedido.id.slice(0,8).toUpperCase():'';
  const zapUrl=txt=>'https://wa.me/'+(C.whatsapp||'5516991196610')+'?text='+encodeURIComponent(txt);
  const sE=sec('Como funciona o pedido','<div class="eyebrow in">Pedido automático</div><h2 class="in">Como funciona o seu pedido.</h2><ol class="lista4 in"><li><div><b>Você informa seus dados</b><span>Nome, WhatsApp e empresa, para gerar o número do pedido.</span></div></li><li><div><b>Paga com Pix</b><span>O QR Code aparece na hora. Quando o pagamento cai, o formulário abre sozinho.</span></div></li><li><div><b>Preenche o formulário</b><span>Logotipo, cores, links e serviços. Os arquivos sobem direto.</span></div></li><li><div><b>Fala com a nossa equipe</b><span>Você avisa pelo WhatsApp e recebe a prévia da arte e da página para aprovar.</span></div></li></ol><div class="cta in"><button class="btn" type="button" id="comecar">Começar meu pedido</button></div>');
  const s9=sec('Seus dados','<div class="passo in">Passo 1 de 4</div><h2 class="in">Primeiro, quem é você?</h2><p class="in">Com isso criamos o número do seu pedido.</p><form class="fd in" id="fd" novalidate><label>Nome<input id="fdNome" autocomplete="name" placeholder="Ex.: Ana Souza"></label><label>WhatsApp com DDD<input id="fdZap" type="tel" inputmode="tel" autocomplete="tel" placeholder="(16) 99999-9999"></label><label>Empresa<input id="fdEmp" autocomplete="organization" placeholder="Ex.: Souza Engenharia"></label><p class="er" id="fdEr" role="alert"></p><button class="btn" type="submit" id="fdBtn">Continuar para o pagamento</button></form>');
  const s10=sec('Pagamento','<div class="passo in">Passo 2 de 4</div><h2 class="in">Agora o pagamento, por Pix.</h2><p class="in">Seu pedido: <span class="codigo" id="cod10"></span></p><p class="in">R$ 149,90 por cartão, com arte, página de links e QR Code. Assim que o Pix cair, o formulário abre sozinho.</p><form class="fd in" id="fpg" novalidate><label>CPF ou CNPJ de quem vai pagar<input id="pgDoc" inputmode="numeric" autocomplete="off" placeholder="Somente números"></label><p class="er" id="pgEr" role="alert"></p><button class="btn" type="submit" id="pgBtn">Gerar Pix de R$ 149,90</button></form><div class="pix in" id="pix" hidden><div class="qrbox" id="pgQr" role="img" aria-label="QR Code Pix"></div><label class="cola">Pix copia e cola<textarea id="pgEmv" readonly rows="3"></textarea></label><button class="btn" type="button" id="pgCopiar">Copiar código Pix</button><p class="espera" id="pgSt" role="status" aria-live="polite">Aguardando o pagamento…</p></div><p class="in" style="font-size:.9rem;color:var(--ambar);margin:0" id="avPg"></p>');
  const s11=sec('Formulário do pedido','<div class="passo in">Passo 3 de 4</div><h2 class="in">Pagamento recebido. Agora o formulário.</h2><p class="in">Logotipo, cores, links, serviços e contatos. Leva poucos minutos e dá para enviar os arquivos direto pelo formulário.</p><div class="cta in"><a class="btn" id="irForm" href="/pedido">Preencher o formulário</a></div>');
  const s12=sec('Solicitar pelo WhatsApp','<h2 class="in">Você continuará sua solicitação pelo WhatsApp.</h2><p class="in">Nossa equipe atende você por lá: dados, pagamento e envio do material, tudo pela conversa. Esta é a mensagem que vai ser enviada:</p><div class="msgtela in">Olá! Quero solicitar meu cartão Aproxima.</div><a class="zapgrande in" id="zap12" target="_blank" rel="noopener" href="#">Abrir o WhatsApp</a>','centro');
  [sE,s9,s10,s11,s12].forEach(s=>barra.parentNode.insertBefore(s,barra));
  const q=new URLSearchParams(location.search);
  const mp=q.get('payment_id')||q.get('collection_id')||'';
  const mpSt=q.get('status')||q.get('collection_status')||'';
  function atualiza(){
    const c=cod();
    document.getElementById('cod10').textContent=c||'(preencha o passo 1)';
    document.getElementById('irForm').href='/pedido?'+(pedido.id?'p='+pedido.id+'&':'')+'pago=1'+(mp?'&mp='+encodeURIComponent(mp):'');
    document.getElementById('zap12').href=zapUrl('Olá! Quero solicitar meu cartão Aproxima.');
  }
  atualiza();
  document.getElementById('fd').addEventListener('submit',async e=>{
    e.preventDefault();
    const nome=fdNome.value.trim(),zap=fdZap.value.trim(),emp=fdEmp.value.trim(),er=document.getElementById('fdEr');
    if(!nome||zap.replace(/\D/g,'').length<10||!emp){er.textContent='Preencha nome, WhatsApp com DDD e empresa.';return}
    er.textContent='';const b=document.getElementById('fdBtn');b.disabled=true;b.textContent='Salvando…';
    const id=pedido.id||(crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c=='x'?r:(r&3|8)).toString(16)}));
    try{
      const r=await fetch(C.supabaseUrl+'/rest/v1/rpc/aproxima_salvar_pedido',{method:'POST',headers:{apikey:C.anonKey,Authorization:'Bearer '+C.anonKey,'Content-Type':'application/json'},body:JSON.stringify({p_id:id,p_dados:{nome:nome,whatsapp:zap,empresa:emp},p_arquivos:null,p_final:false})});
      if(!r.ok)throw 0;
      Object.assign(pedido,{id:id,nome:nome,whatsapp:zap,empresa:emp});ls.set('aproxima-pedido',pedido);atualiza();
      window.irSlide(10);
    }catch(x){er.textContent='Não foi possível salvar agora. Tente de novo ou chame a equipe no WhatsApp.'}
    b.disabled=false;b.textContent='Continuar para o pagamento';
  });
  if(pedido.nome){fdNome.value=pedido.nome;fdZap.value=pedido.whatsapp||'';fdEmp.value=pedido.empresa||''}
  document.getElementById('comecar').onclick=()=>window.irSlide(9);
  // Pagamento Pix pelo Cora (função aproxima-cora no Supabase)
  const fn=C.supabaseUrl+'/functions/v1/aproxima-cora';
  const chamar=b=>fetch(fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:C.anonKey,Authorization:'Bearer '+C.anonKey},body:JSON.stringify(b)}).then(r=>r.json().catch(()=>({erro:'falha'})));
  const avPg=document.getElementById('avPg'),pgEr=document.getElementById('pgEr'),pgBtn=document.getElementById('pgBtn');
  let espera=null;
  function pago(){if(espera){clearInterval(espera);espera=null}pedido.pago=true;ls.set('aproxima-pedido',pedido);atualiza();window.irSlide(11)}
  const qrPronto=new Promise(ok=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';sc.onload=ok;sc.onerror=ok;document.head.appendChild(sc)});
  async function mostraPix(emv){
    await qrPronto;
    if(window.qrcode){const q=qrcode(0,'M');q.addData(emv);q.make();
    document.getElementById('pgQr').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});}else document.getElementById('pgQr').hidden=true;
    document.getElementById('pgEmv').value=emv;
    document.getElementById('fpg').hidden=true;document.getElementById('pix').hidden=false;
    if(!espera)espera=setInterval(async()=>{if(document.hidden)return;const r=await chamar({acao:'status',id:pedido.id}).catch(()=>({}));if(r.pago)pago()},5000);
  }
  function semPix(){avPg.innerHTML='O Pix automático está sendo ativado. Para pedir agora, <a href="'+zapUrl('Olá! Quero pagar meu cartão Aproxima. Pedido: '+cod())+'" target="_blank" rel="noopener" style="color:inherit">fale com a equipe pelo WhatsApp</a>.'}
  document.getElementById('fpg').addEventListener('submit',async e=>{
    e.preventDefault();pgEr.textContent='';avPg.textContent='';
    if(!pedido.id){window.irSlide(9);return}
    const doc=pgDoc.value.replace(/\D/g,'');
    if(doc.length!==11&&doc.length!==14){pgEr.textContent='Digite o CPF (11 números) ou CNPJ (14 números).';return}
    pgBtn.disabled=true;pgBtn.textContent='Gerando Pix…';
    try{
      const r=await chamar({acao:'cobrar',id:pedido.id,documento:doc,nome:pedido.nome});
      if(r.pago)pago();
      else if(r.emv)mostraPix(r.emv);
      else if(r.erro==='documento_invalido')pgEr.textContent='Esse CPF ou CNPJ não é válido. Confira os números.';
      else if(r.erro==='nao_configurado')semPix();
      else pgEr.textContent='Não foi possível gerar o Pix agora. Tente de novo em instantes.';
    }catch(x){pgEr.textContent='Não foi possível gerar o Pix agora. Tente de novo em instantes.'}
    pgBtn.disabled=false;pgBtn.textContent='Gerar Pix de R$ 149,90';
  });
  document.getElementById('pgCopiar').addEventListener('click',async()=>{
    const t=document.getElementById('pgEmv'),b=document.getElementById('pgCopiar');
    try{await navigator.clipboard.writeText(t.value)}catch(x){t.select();document.execCommand('copy')}
    b.textContent='Código copiado';setTimeout(()=>b.textContent='Copiar código Pix',2500);
  });
  document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&espera){const r=await chamar({acao:'status',id:pedido.id}).catch(()=>({}));if(r.pago)pago()}});
  const pedir=document.getElementById('pedir'),jp=document.getElementById('japaguei');
  if(pedir){pedir.textContent='Continuar meu pedido por aqui';pedir.href='#';pedir.addEventListener('click',e=>{e.preventDefault();window.irSlide(8)})}
  if(jp){jp.textContent='Solicitar pelo WhatsApp';jp.href='#';jp.addEventListener('click',e=>{e.preventDefault();window.irSlide(12)})}
  // volta do pagamento: ?pago=1 ou parametros do Mercado Pago levam ao passo 3
  if((q.get('pago')==='1'||mp||mpSt==='approved'||pedido.pago)&&pedido.id){
    window.__voltaPagamento=true;
    if(mp){fetch(C.supabaseUrl+'/rest/v1/rpc/aproxima_salvar_pedido',{method:'POST',headers:{apikey:C.anonKey,Authorization:'Bearer '+C.anonKey,'Content-Type':'application/json'},body:JSON.stringify({p_id:pedido.id,p_dados:{pagamento:{payment_id:mp,status:mpSt||'informado'}},p_arquivos:null,p_final:false})}).catch(()=>{})}
  }
  const ps=[...document.querySelectorAll('.slide')].find(s=>s.getAttribute('aria-label')==='Próximo passo');
  if(ps){const p=[...ps.querySelectorAll('p')].find(x=>/Pagamento seguro/.test(x.textContent));if(p)p.textContent='São 4 passos rápidos: seus dados, pagamento, formulário e contato com a equipe.'}
})();
(function(){
  const slides=[...document.querySelectorAll('.slide')];
  const dots=document.getElementById('dots'), cont=document.getElementById('cont'), prog=document.getElementById('prog');
  const ant=document.getElementById('ant'), prox=document.getElementById('prox');
  let i=0;
  const ini=parseInt((location.hash||'').replace('#s',''),10);
  if(ini>=1&&ini<=8) i=ini-1;
  if(window.__voltaPagamento) i=11;

  slides.forEach((s,k)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Ir para o slide '+(k+1));b.onclick=()=>go(k);dots.appendChild(b)});

  function go(n){
    if(n<0||n>=slides.length) return;
    slides.forEach((s,k)=>{s.classList.toggle('active',k===n);s.classList.toggle('prev',k<n);s.setAttribute('aria-hidden',k===n?'false':'true')});
    [...dots.children].forEach((d,k)=>d.setAttribute('aria-current',k===n?'true':'false'));
    document.body.classList.toggle('semnav',n>=7);i=n;cont.textContent=(n+1)+' / '+slides.length;prog.style.width=((n+1)/slides.length*100)+'%';
    ant.disabled=n===0;prox.disabled=n===slides.length-1;
    slides[n].scrollTop=0;
    if(slides[n].querySelector('.demo')) t0=performance.now();
  }
  ant.onclick=()=>go(i-1);prox.onclick=()=>go(i+1);
  document.addEventListener('keydown',e=>{
    if(i>=7)return;
    if(e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
    if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();go(i+1)}
    if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(i-1)}
    if(e.key==='Home')go(0); if(e.key==='End')go(slides.length-1);
  });
  let x0=null,y0=null;
  document.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
  document.addEventListener('touchend',e=>{if(x0===null||i>=7)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;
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

  window.irSlide=go;
  go(i);
})();
