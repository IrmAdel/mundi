/* Atlas do Mundo — mapa editável com salvamento no GitHub */
const TIPOS = { cidade: '🏰', vilarejo: '🏘️', local: '📍' };
const NOMES = { cidade: 'Cidade', vilarejo: 'Vilarejo', local: 'Local', territorio: 'Território', fronteira: 'Fronteira' };
const COR = { cidade: '#a8392e', vilarejo: '#c9a24b', local: '#4a8b7a', territorio: '#6a5acd', fronteira: '#a8392e' };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let dados = { mapa: { titulo: 'Meu Mundo', imagem: '', largura: 2000, altura: 1200 }, itens: [] };
let cfg = JSON.parse(localStorage.getItem('atlas_cfg') || '{}');
let editar = false, ferr = null, pts = [], selId = null, previa = {}, fundo;
preencherCfg();

const map = L.map('mapa', { crs: L.CRS.Simple, minZoom: -3, maxZoom: 3, zoomSnap: .25, attributionControl: false });
const grupo = L.layerGroup().addTo(map), temp = L.layerGroup().addTo(map);
const src = p => previa[p] || p;

/* ---------- Mapa ---------- */
function fundoMapa() {
  const { largura: w, altura: h, imagem } = dados.mapa, b = [[0, 0], [h, w]];
  if (fundo) fundo.remove();
  fundo = imagem
    ? L.imageOverlay(src(imagem), b)
    : L.rectangle(b, { color: '#5a4630', weight: 3, fillColor: '#d9c7a0', fillOpacity: 1, interactive: false });
  fundo.addTo(map).bringToBack();
  if (!imagem) { for (let x = 200; x < w; x += 200) L.polyline([[0, x], [h, x]], { color: '#8a7350', weight: 1, opacity: .35, interactive: false }).addTo(map);
    for (let y = 200; y < h; y += 200) L.polyline([[y, 0], [y, w]], { color: '#8a7350', weight: 1, opacity: .35, interactive: false }).addTo(map); }
  map.setMaxBounds([[-h / 2, -w / 2], [h * 1.5, w * 1.5]]);
  map.fitBounds(b);
}

function render() {
  grupo.clearLayers();
  dados.itens.forEach(i => {
    let l;
    if (i.tipo in TIPOS) {
      l = L.marker(i.coords, {
        draggable: editar,
        icon: L.divIcon({ className: 'pino', html: TIPOS[i.tipo], iconSize: [28, 28], iconAnchor: [14, 14] })
      }).on('dragend', e => { const p = e.target.getLatLng(); i.coords = [Math.round(p.lat), Math.round(p.lng)]; });
    } else if (i.tipo === 'territorio') {
      l = L.polygon(i.coords, { color: i.cor, weight: 2, fillOpacity: .25 });
    } else {
      l = L.polyline(i.coords, { color: i.cor, weight: 3, dashArray: '8 6' });
    }
    l.bindTooltip(esc(i.nome), { permanent: i.tipo in TIPOS, direction: 'right', offset: [12, 0], className: 'rot' })
      .on('click', ev => { if (ferr) return; L.DomEvent.stopPropagation(ev); selId = i.id; painel(); })
      .addTo(grupo);
  });
}

/* ---------- Ferramentas de edição ---------- */
function barra() {
  const tools = Object.keys(TIPOS).concat('territorio', 'fronteira');
  $('#barra').innerHTML =
    `<span class="grupo">${tools.map(t => `<button class="${ferr === t ? 'on' : ''}" onclick="ferramenta('${t}')">${TIPOS[t] || (t === 'territorio' ? '⬠' : '┅')} ${NOMES[t]}</button>`).join('')}</span>` +
    (pts.length ? `<span class="grupo"><button class="ok" onclick="concluir()">✔ Concluir</button><button onclick="cancelar()">✖ Cancelar</button></span>` : '') +
    `<span class="grupo"><button onclick="alternar()">${editar ? '👁 Modo leitura' : '✏️ Modo edição'}</button><button onclick="fundoDialogo()">🗺 Fundo</button><button onclick="baixar()">⬇ JSON</button><button class="ok" onclick="salvar()">☁ Salvar no GitHub</button></span>`;
  $('#mapa').classList.toggle('desenhando', !!ferr);
}
function alternar() { editar = !editar; ferr = null; cancelar(); render(); painel(); barra(); }
const DICAS = { cidade: 'Clique no mapa para colocar a cidade.', vilarejo: 'Clique no mapa para colocar o vilarejo.', local: 'Clique no mapa para marcar o local.', territorio: 'Clique para marcar os cantos do território (mínimo 3) e depois em ✔ Concluir.', fronteira: 'Clique para marcar os pontos da fronteira (mínimo 2) e depois em ✔ Concluir.' };
function ferramenta(t) {
  ferr = ferr === t ? null : t; pts = []; temp.clearLayers();
  if (ferr && !editar) { editar = true; render(); }
  barra(); selId = null; painel();
  if (ferr) $('#painel').innerHTML = `<h2>${NOMES[ferr]}</h2><p>${DICAS[ferr]}</p>`;
}
function cancelar() { pts = []; temp.clearLayers(); barra(); }
function preview() {
  temp.clearLayers();
  pts.forEach(p => L.circleMarker(p, { radius: 4, color: '#fff' }).addTo(temp));
  L.polyline(pts, { color: '#fff', dashArray: '4' }).addTo(temp);
}
function concluir() {
  if (pts.length < (ferr === 'territorio' ? 3 : 2)) return alert('Marque mais pontos no mapa.');
  const it = { id: 'i' + Date.now(), tipo: ferr, nome: 'Novo ' + NOMES[ferr].toLowerCase(), descricao: '', imagens: [], cor: COR[ferr], coords: pts };
  dados.itens.push(it); selId = it.id; ferr = null; pts = []; temp.clearLayers();
  render(); painel(); barra();
}
map.on('click', e => {
  if (!editar || !ferr) return;
  const c = [Math.round(e.latlng.lat), Math.round(e.latlng.lng)];
  if (TIPOS[ferr]) {
    const it = { id: 'i' + Date.now(), tipo: ferr, nome: 'Novo ' + NOMES[ferr].toLowerCase(), descricao: '', imagens: [], cor: COR[ferr], coords: c };
    dados.itens.push(it); selId = it.id; ferr = null; render(); painel(); barra();
  } else { pts.push(c); preview(); barra(); }
});

/* ---------- Painel lateral ---------- */
function painel() {
  const i = dados.itens.find(x => x.id === selId), p = $('#painel');
  if (!i) { p.innerHTML = `<p class="dica">${editar ? 'Escolha uma ferramenta acima e clique no mapa, ou clique em um item para editá-lo.' : 'Clique em um item do mapa.'}</p>`; return; }
  const imgs = i.imagens || [];
  if (!editar) {
    p.innerHTML = `<h2>${esc(i.nome)}</h2><small>${NOMES[i.tipo]}</small><div class="desc">${esc(i.descricao).replace(/\n/g, '<br>')}</div>` +
      imgs.map(m => `<img src="${esc(src(m))}" alt="">`).join('');
    return;
  }
  p.innerHTML = `
    <label>Nome<input value="${esc(i.nome)}" oninput="campo('nome',this.value)"></label>
    <label>Cor<input type="color" value="${i.cor || '#888888'}" oninput="campo('cor',this.value)"></label>
    ${i.tipo in TIPOS ? `<label>Tipo<select onchange="campo('tipo',this.value)">${Object.keys(TIPOS).map(t => `<option value="${t}" ${t === i.tipo ? 'selected' : ''}>${NOMES[t]}</option>`).join('')}</select></label>` : ''}
    <label>Descrição<textarea rows="8" oninput="campo('descricao',this.value)">${esc(i.descricao)}</textarea></label>
    <div class="imgs">${imgs.map((m, n) => `<div><img src="${esc(src(m))}" alt=""><button onclick="tirarImg(${n})">✖</button></div>`).join('')}</div>
    <div class="linha"><input id="url" placeholder="URL ou caminho da imagem"><button onclick="addImg($('#url').value)">+</button></div>
    <button onclick="$('#arq').click()">📤 Enviar imagem ao GitHub</button>
    <input id="arq" type="file" accept="image/*" hidden onchange="enviar(this.files[0]).then(p => p && addImg(p))">
    <button class="perigo" onclick="apagar()">🗑 Apagar item</button>`;
}
const atual = () => dados.itens.find(x => x.id === selId);
function campo(k, v) { atual()[k] = v; if (k !== 'descricao') render(); }
function addImg(u) { u = (u || '').trim(); if (!u) return; (atual().imagens ||= []).push(u); painel(); }
function tirarImg(n) { atual().imagens.splice(n, 1); painel(); }
function apagar() {
  if (!confirm('Apagar "' + atual().nome + '"?')) return;
  dados.itens = dados.itens.filter(x => x.id !== selId); selId = null; render(); painel();
}

/* ---------- GitHub ---------- */
const enc = s => { const b = new TextEncoder().encode(s); let t = ''; b.forEach(x => t += String.fromCharCode(x)); return btoa(t); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
const api = p => `https://api.github.com/repos/${cfg.repo}/contents/${p}`;
const hdr = () => ({ Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json' });
const pronto = () => cfg.token && cfg.repo;

async function ghGet(path) {
  const r = await fetch(`${api(path)}?ref=${cfg.branch || 'main'}`, { headers: hdr() });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('GitHub respondeu ' + r.status);
  return r.json();
}
async function ghPut(path, b64, msg) {
  const a = await ghGet(path);
  const r = await fetch(api(path), { method: 'PUT', headers: hdr(), body: JSON.stringify({ message: msg, content: b64, branch: cfg.branch || 'main', sha: a?.sha }) });
  if (!r.ok) throw new Error((await r.json()).message);
}
async function salvar() {
  if (!pronto()) return alert('Configure o repositório e o token em ⚙ GitHub.');
  try { await ghPut(cfg.arquivo || 'data/mapa.json', enc(JSON.stringify(dados, null, 2)), 'Atualiza o mapa'); alert('Salvo no GitHub.'); }
  catch (e) { alert('Não foi possível salvar: ' + e.message); }
}
async function enviar(f) {
  if (!f) return;
  if (!pronto()) return alert('Configure o repositório e o token em ⚙ GitHub.');
  const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
  const path = 'assets/img/' + Date.now() + '-' + f.name.replace(/[^\w.-]/g, '_');
  try { await ghPut(path, url.split(',')[1], 'Imagem: ' + f.name); previa[path] = url; return path; }
  catch (e) { alert('Erro ao enviar: ' + e.message); }
}
function baixar() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
  a.download = 'mapa.json'; a.click();
}

/* ---------- Fundo do mapa ---------- */
function definirFundo(path) {
  const im = new Image();
  im.onload = () => { Object.assign(dados.mapa, { imagem: path, largura: im.naturalWidth, altura: im.naturalHeight }); fundoMapa(); render(); };
  im.onerror = () => alert('Não consegui abrir essa imagem.');
  im.src = src(path);
}
function fundoDialogo() {
  const v = prompt('Caminho ou URL da imagem do mapa.\nDeixe vazio para enviar um arquivo ao GitHub.\nEscreva "-" para voltar ao fundo liso.');
  if (v === null) return;
  if (v === '-') { dados.mapa.imagem = ''; return fundoMapa(); }
  if (v.trim()) return definirFundo(v.trim());
  $('#arqFundo').click();
}
$('#arqFundo').onchange = async e => { const p = await enviar(e.target.files[0]); if (p) definirFundo(p); };

/* ---------- Configuração ---------- */
function preencherCfg() {
  $('#c_repo').value = cfg.repo || ''; $('#c_branch').value = cfg.branch || 'main';
  $('#c_arq').value = cfg.arquivo || 'data/mapa.json'; $('#c_token').value = cfg.token || '';
}
function salvarCfg() {
  cfg = { repo: $('#c_repo').value.trim(), branch: $('#c_branch').value.trim() || 'main', arquivo: $('#c_arq').value.trim() || 'data/mapa.json', token: $('#c_token').value.trim() };
  localStorage.setItem('atlas_cfg', JSON.stringify(cfg));
  carregar();
}

/* ---------- Início ---------- */
async function carregar() {
  try {
    if (pronto()) { const f = await ghGet(cfg.arquivo || 'data/mapa.json'); if (f) dados = JSON.parse(dec(f.content)); }
    else dados = await (await fetch('data/mapa.json?' + Date.now())).json();
  } catch (e) { console.warn('Usando dados padrão:', e); if (window.DADOS_PADRAO) dados = window.DADOS_PADRAO; }
  $('#titulo').textContent = dados.mapa.titulo;
  document.title = dados.mapa.titulo;
  fundoMapa(); render(); barra(); painel();
}
carregar();
