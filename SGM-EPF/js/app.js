/* SGM-EPF | app.js */

let eqs  = JSON.parse(localStorage.getItem('epf_eqs')  || '[]');
let mans = JSON.parse(localStorage.getItem('epf_mans') || '[]');
let hist = JSON.parse(localStorage.getItem('epf_hist') || '[]');
let editIdx = -1, _filtroHist = 'todos', _remocaoCallback = null;
const PER_PAGE = 8;
let eqPage = 1, manPage = 1;
let chartEstados = null, chartTipos = null;

function persist() {
  localStorage.setItem('epf_eqs',  JSON.stringify(eqs));
  localStorage.setItem('epf_mans', JSON.stringify(mans));
  localStorage.setItem('epf_hist', JSON.stringify(hist));
}
function agora() {
  return new Date().toLocaleString('pt-PT',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
}
function addHist(e) { hist.unshift({...e, timestamp:agora()}); persist(); }

// Relógio
function tickClock() {
  const el = document.getElementById('header-clock');
  if(el) el.textContent = new Date().toLocaleString('pt-PT',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
}
tickClock(); setInterval(tickClock, 30000);

// Navegação
function showPage(id, btn) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('nav button').forEach(b=>b.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  if(btn) btn.classList.add('active');
  hideAlert();
  if(id==='dashboard')    { renderDash(); renderCharts(); }
  if(id==='equipamentos') renderEqs();
  if(id==='manutencoes')  { renderMans(); renderEqSel(); }
  if(id==='historico')    renderHist();
}

// Alertas
function showAlert(msg, type='success') {
  const el = document.getElementById('alert');
  el.innerHTML = (type==='success'?'✅ ':'⚠️ ') + msg;
  el.className = 'alert alert-'+type+' show';
  clearTimeout(el._t);
  el._t = setTimeout(()=>el.classList.remove('show'), 4000);
}
function hideAlert() { document.getElementById('alert').classList.remove('show'); }

// Modal
document.getElementById('btn-cancelar-modal').addEventListener('click', closeModal);
document.getElementById('btn-confirmar-modal').addEventListener('click', function() {
  const ta = document.getElementById('modal-motivo');
  const motivo = ta.value.trim();
  if(!motivo) { ta.classList.add('error'); ta.focus(); return; }
  ta.classList.remove('error');
  const cb = _remocaoCallback;
  closeModal();
  if(cb) cb(motivo);
});
function showModalRemocao(title, msg, callback) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-msg').textContent = msg;
  const ta = document.getElementById('modal-motivo');
  ta.value=''; ta.classList.remove('error');
  _remocaoCallback = callback;
  document.getElementById('modal-overlay').classList.add('open');
  setTimeout(()=>ta.focus(), 150);
}
function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  _remocaoCallback = null;
}

// Badges
function badgeEstado(e) {
  if(e==='Aberto')      return '<span class="badge b-aberto">Aberto</span>';
  if(e==='Em execução') return '<span class="badge b-exec">Em execução</span>';
  return '<span class="badge b-done">Concluído</span>';
}
function badgeTipo(t) {
  return t==='Preventiva'?'<span class="badge b-prev">Preventiva</span>':'<span class="badge b-cor">Corretiva</span>';
}
function badgeAcao(a) {
  const m={'Criado':'b-criado','Editado':'b-editado','Avançado':'b-avancado','Removido':'b-removido'};
  return `<span class="badge ${m[a]||'b-eq'}">${a}</span>`;
}
function prio(p) {
  if(p==='Alta')  return '<span class="prio-alta">🔴 Alta</span>';
  if(p==='Média') return '<span class="prio-media">🟡 Média</span>';
  return '<span class="prio-baixa">🟢 Baixa</span>';
}

// Dashboard
function renderDash() {
  document.getElementById('m-eq').textContent   = eqs.length;
  document.getElementById('m-pend').textContent = mans.filter(m=>m.estado!=='Concluído').length;
  document.getElementById('m-done').textContent = mans.filter(m=>m.estado==='Concluído').length;
  document.getElementById('m-hist').textContent = hist.length;
  const tb = document.getElementById('dash-table');
  if(!mans.length){ tb.innerHTML='<tr><td colspan="6"><div class="empty-state"><div class="empty-icon">📋</div><p>Sem manutenções registadas</p></div></td></tr>'; return; }
  tb.innerHTML = [...mans].reverse().slice(0,6).map(m=>`
    <tr>
      <td>${m.eqNome}</td><td>${badgeTipo(m.tipo)}</td>
      <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${m.desc}</td>
      <td>${m.resp?`<span class="resp-tag">👤 ${m.resp}</span>`:'<span style="color:#94a3b8">—</span>'}</td>
      <td>${badgeEstado(m.estado)}</td>
      <td style="white-space:nowrap;color:#64748b">${m.data}</td>
    </tr>`).join('');
}
function renderCharts() {
  const aberto=mans.filter(m=>m.estado==='Aberto').length;
  const exec=mans.filter(m=>m.estado==='Em execução').length;
  const done=mans.filter(m=>m.estado==='Concluído').length;
  const prev=mans.filter(m=>m.tipo==='Preventiva').length;
  const cor=mans.filter(m=>m.tipo==='Corretiva').length;
  const opts={responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{font:{size:12},padding:12}}}};
  if(chartEstados) chartEstados.destroy();
  chartEstados = new Chart(document.getElementById('chart-estados'),{type:'doughnut',data:{labels:['Aberto','Em execução','Concluído'],datasets:[{data:[aberto,exec,done],backgroundColor:['#fef08a','#93c5fd','#86efac'],borderWidth:0}]},options:{...opts,cutout:'65%'}});
  if(chartTipos) chartTipos.destroy();
  chartTipos = new Chart(document.getElementById('chart-tipos'),{type:'bar',data:{labels:['Preventiva','Corretiva'],datasets:[{data:[prev,cor],backgroundColor:['#93c5fd','#f9a8d4'],borderRadius:8,borderWidth:0}]},options:{...opts,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{stepSize:1},grid:{color:'#f1f5f9'}},x:{grid:{display:false}}}}});
}

// Equipamentos
function gerarCodigo() {
  const n = hist.filter(h=>h.tipo==='equipamento'&&h.acao==='Criado').length + 1;
  return 'EQ-' + String(n).padStart(4,'0');
}
function getEqsFiltrados() {
  const q=(document.getElementById('eq-search')?.value||'').toLowerCase();
  if(!q) return eqs;
  return eqs.filter(e=>e.cod.toLowerCase().includes(q)||e.nome.toLowerCase().includes(q)||(e.loc||'').toLowerCase().includes(q)||(e.modelo||'').toLowerCase().includes(q));
}
function renderEqs() {
  const lista=getEqsFiltrados(), total=lista.length;
  const pages=Math.max(1,Math.ceil(total/PER_PAGE));
  if(eqPage>pages) eqPage=pages;
  const slice=lista.slice((eqPage-1)*PER_PAGE, eqPage*PER_PAGE);
  const tb=document.getElementById('eq-table');
  if(!slice.length){ tb.innerHTML='<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">🖥️</div><p>Nenhum equipamento encontrado</p></div></td></tr>'; }
  else { tb.innerHTML=slice.map(e=>{ const i=eqs.indexOf(e); return `<tr><td><span class="hist-cod">${e.cod}</span></td><td><strong>${e.nome}</strong></td><td style="color:#64748b">${e.modelo||'—'}</td><td>${e.loc||'—'}</td><td style="color:#64748b;font-family:monospace;font-size:12px">${e.serie||'—'}</td><td><span class="badge b-eq">${e.est}</span></td><td><div class="td-actions"><button class="btn btn-sm" onclick="editEq(${i})">✏️ Editar</button><button class="btn btn-sm btn-danger" onclick="removeEq(${i})">🗑️ Remover</button></div></td></tr>`; }).join(''); }
  renderPagination('eq-pagination',eqPage,pages,p=>{eqPage=p;renderEqs();});
  document.getElementById('eq-info').textContent=total?`A mostrar ${slice.length} de ${total} equipamento(s)`:'';
}
function saveEq() {
  const nome=document.getElementById('eq-nome').value.trim();
  const modelo=document.getElementById('eq-modelo').value.trim();
  const loc=document.getElementById('eq-loc').value.trim();
  const est=document.getElementById('eq-est').value;
  const serie=document.getElementById('eq-serie').value.trim();
  if(!nome){ showAlert('Preenche o nome do equipamento.','error'); return; }
  if(editIdx>=0) {
    const ant={...eqs[editIdx]};
    eqs[editIdx]={cod:ant.cod,nome,modelo,loc,est,serie};
    addHist({tipo:'equipamento',acao:'Editado',cod:ant.cod,nome,detalhe:`Nome: ${ant.nome}→${nome} | Local: ${ant.loc}→${loc} | Estado: ${ant.est}→${est}`});
    showAlert(`Equipamento ${ant.cod} atualizado com sucesso!`);
    editIdx=-1;
    document.getElementById('code-banner').classList.remove('show');
  } else {
    const cod=gerarCodigo();
    eqs.push({cod,nome,modelo,loc,est,serie});
    addHist({tipo:'equipamento',acao:'Criado',cod,nome,detalhe:`Local: ${loc} | Estado: ${est} | Modelo: ${modelo||'—'}`});
    document.getElementById('code-badge-val').textContent=cod;
    const banner=document.getElementById('code-banner');
    banner.classList.remove('hide');
    banner.classList.add('show');
    clearTimeout(banner._t);
    banner._t=setTimeout(()=>{
      banner.classList.add('hide');
      setTimeout(()=>banner.classList.remove('show','hide'),500);
    },4000);
    showAlert(`Equipamento registado! Código atribuído: ${cod}`);
  }
  persist(); clearEqForm(); renderEqs();
  renderEqSel(); // ← CORREÇÃO: atualiza o select de manutenções imediatamente
}
function editEq(i) {
  const e=eqs[i];
  document.getElementById('eq-nome').value=e.nome;
  document.getElementById('eq-modelo').value=e.modelo||'';
  document.getElementById('eq-loc').value=e.loc||'';
  document.getElementById('eq-est').value=e.est;
  document.getElementById('eq-serie').value=e.serie||'';
  document.getElementById('code-banner').classList.remove('show');
  document.getElementById('eq-form-title').innerHTML=`<span>✏️</span> Editar equipamento <span class="hist-cod">${e.cod}</span>`;
  document.getElementById('eq-cancel').style.display='';
  editIdx=i;
  window.scrollTo({top:0,behavior:'smooth'});
}
function removeEq(i) {
  const eq=eqs[i];
  showModalRemocao(`Remover equipamento ${eq.cod}`,`Estás prestes a remover "${eq.nome}" (${eq.cod}). Esta ação não pode ser desfeita.`,motivo=>{
    eqs.splice(i,1);
    addHist({tipo:'equipamento',acao:'Removido',cod:eq.cod,nome:eq.nome,detalhe:`Local: ${eq.loc||'—'} | Estado: ${eq.est}`,motivo});
    persist(); renderEqs(); renderEqSel();
    showAlert(`Equipamento ${eq.cod} removido.`);
  });
}
function clearEqForm() {
  ['eq-nome','eq-modelo','eq-loc','eq-serie'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('eq-est').value='Operacional';
  document.getElementById('eq-form-title').innerHTML='<span>➕</span> Registar novo equipamento';
  document.getElementById('eq-cancel').style.display='none';
  editIdx=-1;
}

// Manutenções
function renderEqSel() {
  const sel=document.getElementById('m-eq-sel');
  if(!sel) return;
  sel.innerHTML='<option value="">— Selecionar equipamento —</option>'+
    eqs.map((e,i)=>`<option value="${i}">${e.cod} – ${e.nome}</option>`).join('');
}
function getMansFiltrados() {
  const q=(document.getElementById('man-search')?.value||'').toLowerCase();
  const fe=document.getElementById('man-filter-estado')?.value||'';
  const ft=document.getElementById('man-filter-tipo')?.value||'';
  return mans.filter(m=>{
    const mq=!q||m.eqNome.toLowerCase().includes(q)||m.desc.toLowerCase().includes(q)||(m.resp||'').toLowerCase().includes(q);
    return mq&&(!fe||m.estado===fe)&&(!ft||m.tipo===ft);
  });
}
function toggleDesc(i) {
  const c=document.getElementById('dc-'+i);
  const s=document.getElementById('ds-'+i);
  const b=document.getElementById('db-'+i);
  const open=c.classList.toggle('open');
  s.style.display=open?'none':'block';
  b.textContent=open?'▲ ver menos':'▼ ver mais';
}
function renderMans() {
  const lista=getMansFiltrados(), total=lista.length;
  const pages=Math.max(1,Math.ceil(total/PER_PAGE));
  if(manPage>pages) manPage=pages;
  const slice=lista.slice((manPage-1)*PER_PAGE, manPage*PER_PAGE);
  const tb=document.getElementById('man-table');
  if(!slice.length){tb.innerHTML='<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">🔧</div><p>Nenhuma manutenção encontrada</p></div></td></tr>';}
  else{tb.innerHTML=slice.map(m=>{
    const i=mans.indexOf(m);
    const longa=m.desc.length>60;
    const curta=longa?m.desc.substring(0,60)+'…':m.desc;
    const descCell=longa
      ?`<td class="desc-cell"><span id="ds-${i}" class="desc-curta">${curta}</span><div id="dc-${i}" class="desc-completa">${m.desc}</div><button id="db-${i}" class="desc-toggle" onclick="toggleDesc(${i})">▼ ver mais</button></td>`
      :`<td class="desc-cell"><span class="desc-curta">${m.desc}</span></td>`;
    return `<tr><td>${m.eqNome}</td><td>${badgeTipo(m.tipo)}</td>${descCell}<td>${m.resp?`<span class="resp-tag">👤 ${m.resp}</span>`:'<span style="color:#94a3b8">—</span>'}</td><td>${prio(m.prio||'Média')}</td><td>${badgeEstado(m.estado)}</td><td style="white-space:nowrap;color:#64748b">${m.data}</td><td><div class="td-actions">${m.estado!=='Concluído'?`<button class="btn btn-sm btn-success" onclick="avancarEstado(${i})">▶ Avançar</button>`:'<span style="color:#16a34a;font-size:12px;font-weight:600">✅ Feito</span>'}<button class="btn btn-sm btn-danger" onclick="removeMan(${i})">🗑️</button></div></td></tr>`;
  }).join('');}
  renderPagination('man-pagination',manPage,pages,p=>{manPage=p;renderMans();});
  document.getElementById('man-info').textContent=total?`A mostrar ${slice.length} de ${total} manutenção(ões)`:'';
}
function saveMan() {
  const idx=document.getElementById('m-eq-sel').value;
  const tipo=document.getElementById('m-tipo').value;
  const desc=document.getElementById('m-desc').value.trim();
  const resp=document.getElementById('m-resp').value.trim();
  const prioridade=document.getElementById('m-prio').value;
  if(idx===''){showAlert('Seleciona um equipamento.','error');return;}
  if(!desc){showAlert('Adiciona uma descrição do problema.','error');return;}
  const eq=eqs[idx];
  const data=new Date().toLocaleDateString('pt-PT');
  mans.push({eqNome:`${eq.cod} – ${eq.nome}`,eqCod:eq.cod,tipo,desc,resp,prio:prioridade,estado:'Aberto',data});
  addHist({tipo:'manutencao',acao:'Criado',cod:eq.cod,nome:`${eq.cod} – ${eq.nome}`,detalhe:`Tipo: ${tipo} | Prioridade: ${prioridade} | Responsável: ${resp||'—'} | ${desc}`});
  persist();
  document.getElementById('m-desc').value='';
  document.getElementById('m-eq-sel').value='';
  document.getElementById('m-resp').value='';
  renderMans();
  showAlert('Pedido de manutenção criado com sucesso!');
}
function avancarEstado(i) {
  const m=mans[i], ant=m.estado;
  if(m.estado==='Aberto') m.estado='Em execução';
  else if(m.estado==='Em execução') m.estado='Concluído';
  addHist({tipo:'manutencao',acao:'Avançado',cod:m.eqCod||'',nome:m.eqNome,detalhe:`Estado: ${ant} → ${m.estado} | Tipo: ${m.tipo}`});
  persist(); renderMans();
  showAlert(`Estado atualizado: ${ant} → ${m.estado}`);
}
function removeMan(i) {
  const m=mans[i];
  showModalRemocao('Eliminar manutenção',`Estás prestes a eliminar a manutenção de "${m.eqNome}" (${m.tipo} – ${m.estado}).`,motivo=>{
    mans.splice(i,1);
    addHist({tipo:'manutencao',acao:'Removido',cod:m.eqCod||'',nome:m.eqNome,detalhe:`Tipo: ${m.tipo} | Estado: ${m.estado} | ${m.desc}`,motivo});
    persist(); renderMans();
    showAlert('Manutenção eliminada e registada no histórico.');
  });
}

// Paginação
function renderPagination(id, current, total, onChange) {
  const el=document.getElementById(id);
  if(total<=1){el.innerHTML='';return;}
  let html=`<button ${current===1?'disabled':''} onclick="(${onChange})(${current-1})">‹</button>`;
  for(let p=1;p<=total;p++) html+=`<button class="${p===current?'active':''}" onclick="(${onChange})(${p})">${p}</button>`;
  html+=`<button ${current===total?'disabled':''} onclick="(${onChange})(${current+1})">›</button>`;
  el.innerHTML=html;
}

// Histórico
function filtrarHist(f, btn) {
  _filtroHist=f;
  document.querySelectorAll('.hist-filters button').forEach(b=>b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  renderHist();
}
function renderHist() {
  const q=(document.getElementById('hist-search')?.value||'').toLowerCase();
  let entries=hist;
  if(_filtroHist==='equipamento') entries=hist.filter(h=>h.tipo==='equipamento');
  else if(_filtroHist==='manutencao') entries=hist.filter(h=>h.tipo==='manutencao');
  else if(['Removido','Criado','Editado','Avançado'].includes(_filtroHist)) entries=hist.filter(h=>h.acao===_filtroHist);
  if(q) entries=entries.filter(h=>(h.nome||'').toLowerCase().includes(q)||(h.cod||'').toLowerCase().includes(q)||(h.detalhe||'').toLowerCase().includes(q)||(h.motivo||'').toLowerCase().includes(q));
  const lista=document.getElementById('hist-lista');
  if(!entries.length){lista.innerHTML='<div class="empty-state"><div class="empty-icon">📋</div><p>Sem registos para este filtro</p></div>';return;}
  lista.innerHTML=entries.map(h=>`
    <div class="hist-entry ${h.acao==='Removido'?'h-removed':''} ${h.acao==='Editado'?'h-edited':''}">
      <div class="hist-header">
        <span>${h.tipo==='equipamento'?'🖥️':'🔧'}</span>
        ${h.cod?`<span class="hist-cod">${h.cod}</span>`:''}
        ${badgeAcao(h.acao)}
        <span class="badge b-eq">${h.tipo==='equipamento'?'Equipamento':'Manutenção'}</span>
        <span class="hist-time">🕐 ${h.timestamp}</span>
      </div>
      <div class="hist-nome">${h.nome}</div>
      <div class="hist-detalhe">${h.detalhe}</div>
      ${h.acao==='Removido'&&h.motivo?`<div class="hist-motivo"><strong>📝 Motivo da remoção</strong>${h.motivo}</div>`:''}
    </div>`).join('');
}
function limparHistorico() { hist=[]; persist(); renderHist(); renderDash(); showAlert('Histórico limpo.'); }
function exportarHistorico() {
  if(!hist.length){showAlert('Histórico vazio.','error');return;}
  let txt='HISTÓRICO DE AUDITORIA – SGM EPF\n'+'='.repeat(50)+'\n'+`Exportado em: ${agora()}\nTotal: ${hist.length}\n`+'='.repeat(50)+'\n\n';
  hist.forEach((h,i)=>{txt+=`[${i+1}] ${h.timestamp}\nTipo: ${h.tipo==='equipamento'?'Equipamento':'Manutenção'} | Ação: ${h.acao}\n${h.cod?`Código: ${h.cod}\n`:''}Nome: ${h.nome}\nDetalhe: ${h.detalhe}\n${h.motivo?`Motivo: ${h.motivo}\n`:''}`+'-'.repeat(40)+'\n';});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([txt],{type:'text/plain;charset=utf-8'}));
  a.download=`historico_sgm_epf_${new Date().toLocaleDateString('pt-PT').replace(/\//g,'-')}.txt`;
  a.click();
  showAlert('Histórico exportado!');
}

// Inicializar
document.getElementById('code-banner').classList.remove('show');
renderDash();
setTimeout(renderCharts, 100);