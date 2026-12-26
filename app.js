'use strict';

const $ = (s, raiz = document) => raiz.querySelector(s);
const E = {
  viagens: [], d: null, pagina: 'inicio', categorias: [], simples: [], tipos: [], config: {}, painel: [],
  irPara: null, segNota: 0, ultimoDia: null, ultimaCategoria: null, diaDiario: null, minis: {},
};

// Paletas sugeridas para os segmentos (escolhidas pelo usuário).
const PALETAS = [
  ['#606c38', '#283618', '#fefae0', '#dda15e', '#bc6c25'],
  ['#8ecae6', '#219ebc', '#023047', '#ffb703', '#fb8500'],
  ['#780000', '#c1121f', '#fdf0d5', '#003049', '#669bbc'],
  ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'],
  ['#c9cba3', '#ffe1a8', '#e26d5c', '#723d46', '#472d30'],
  ['#e0e1dd', '#778da9', '#415a77', '#1b263b', '#0d1b2a'],
];
// Texto legível sobre a cor do segmento: escuro em fundo claro, branco em fundo escuro.
function textoSobre(cor) {
  const m = /^#?([0-9a-f]{6})$/i.exec(cor || '');
  if (!m) return '#fff';
  const n = parseInt(m[1], 16), lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const l = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return l > 0.36 ? '#1f2328' : '#fff';
}
const CORES = PALETAS.flat();
const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const SEMANA_LONGA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const TABELA_DA_CATEGORIA = { Deslocamentos: 'deslocamentos', Hospedagem: 'hospedagens', Passeios: 'passeios' };
const COR_PLANEJADO = '#8a97a8';

// Ícones de traço único (24×24), na cor do texto.
const TRACOS = {
  'Alimentação': 'M5 3v5a2 2 0 0 0 4 0V3M7 3v18M17 21V3c-2 1.5-3 4-3 7v3h3',
  'Combustível': 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M6 7h6v4H6zM14 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3',
  'Compras': 'M5 8h14l-1 13H6L5 8zM9 8V6a3 3 0 0 1 6 0v2',
  'Deslocamentos': 'M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11M3 16v-3a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM6 17v2M18 17v2M7 14h.01M17 14h.01',
  'Hospedagem': 'M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6M7 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  'Lazer': 'M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 11h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M5 8a2.5 2.5 0 0 1 1.5-4.5A3 3 0 0 1 12 3a2.5 2.5 0 0 1 3 2.5A1.5 1.5 0 0 1 15 8M8.5 12v5M11.5 12v5',
  'Outros': 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 12h.01M12 12h.01M16 12h.01',
  'Passeios': 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  'Observações': 'M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4',
  'Total': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.5 9.5C14 8.6 13.1 8 12 8c-1.4 0-2.5.9-2.5 2s1.100 2 2.500 2 2.500.9 2.500 2-1.100 2-2.500 2c-1.100 0-2-.6-2.500-1.500M12 6v2M12 16v2',
};
const icone = nome => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TRACOS[nome]}"/></svg>`;

// O que pode aparecer na Página inicial (aba Configurações). O calendário é fixo.
const PAINEL = [
  { id: 'contagem', fase: 'plano', grupo: 'Cartões', nome: 'Contagem de dias até a viagem' },
  { id: 'estimado', fase: 'plano', grupo: 'Cartões', nome: 'Gasto estimado' },
  { id: 'hospedagem', fase: 'plano', grupo: 'Cartões', nome: 'Hospedagem reservada (noites)' },
  { id: 'desloc', fase: 'plano', grupo: 'Cartões', nome: 'Deslocamentos reservados' },
  { id: 'passeios', fase: 'plano', grupo: 'Cartões', nome: 'Passeios reservados' },
  { id: 'planejados', fase: 'plano', grupo: 'Cartões', nome: 'Dias planejados' },
  { id: 'calendario', fase: 'plano', grupo: 'Painéis', nome: 'Calendário', fixo: true },
  { id: 'segmentos', fase: 'plano', grupo: 'Painéis', nome: 'Lista de segmentos' },
  { id: 'eventos', fase: 'plano', grupo: 'Painéis', nome: 'Lista de eventos' },
  { id: 'efetivo', fase: 'viagem', grupo: 'Cartões', nome: 'Gasto efetivo' },
  { id: 'saldo', fase: 'viagem', grupo: 'Cartões', nome: 'Saldo (estimado − efetivo)' },
  { id: 'media', fase: 'viagem', grupo: 'Cartões', nome: 'Média por dia' },
  { id: 'proximo', fase: 'viagem', grupo: 'Cartões', nome: 'Próximo compromisso' },
  { id: 'diario', fase: 'viagem', grupo: 'Cartões', nome: 'Dias com diário' },
  { id: 'evolucao', fase: 'viagem', grupo: 'Gráficos e tabelas', nome: 'Gráfico: planejado × efetivo, dia a dia (acumulado ou por dia)' },
  { id: 'saldo_diario', fase: 'viagem', grupo: 'Gráficos e tabelas', nome: 'Tabela: saldo diário (ou por segmento)' },
  { id: 'comparativo', fase: 'viagem', grupo: 'Gráficos e tabelas', nome: 'Colunas: total planejado × total efetivo por categoria' },
  { id: 'categorias', fase: 'viagem', grupo: 'Gráficos e tabelas', nome: 'Barras: gastos por categoria' },
  { id: 'rosca', fase: 'viagem', grupo: 'Gráficos e tabelas', nome: 'Pizza: distribuição do gasto efetivo' },
  { id: 'segcat_grafico', fase: 'viagem', grupo: 'Gráficos e tabelas', nome: 'Colunas empilhadas: gasto por categoria em cada segmento' },
  { id: 'segcat_tabela', fase: 'viagem', grupo: 'Gráficos e tabelas', nome: 'Tabela: gasto por categoria em cada segmento' },
];
const FASES = [
  { id: 'plano', nome: 'Planejamento', sub: 'O que ajuda antes de sair de casa.' },
  { id: 'viagem', nome: 'Acompanhamento da viagem', sub: 'O que ajuda durante e depois da viagem.' },
];
const PAINEL_PADRAO = ['contagem', 'estimado', 'efetivo', 'hospedagem', 'desloc', 'passeios', 'proximo',
  'evolucao', 'comparativo', 'categorias', 'segmentos', 'eventos'];
const ativo = id => id === 'calendario' || E.painel.includes(id);

// ------------------------------------------------------------------ dados no aparelho
// Os dados ficam no próprio aparelho (IndexedDB) e são sincronizados com o Google Drive (sync.js).
const APARELHO = /iPad|Tablet/i.test(navigator.userAgent) || (/Android/i.test(navigator.userAgent) && !/Mobile/i.test(navigator.userAgent)) ? 'tablet'
  : /Android|iPhone|Mobile/i.test(navigator.userAgent) ? 'celular' : 'computador';
const TOQUE = matchMedia('(pointer: coarse)').matches;
let motor;
const pronto = (async () => {
  motor = new Motor(await Armazem.lerDoc(), {
    imagens: Armazem.imagens, local: Armazem.local, miniatura: d => miniaturaDe(d), baixarImagem: id => Sync.baixarImagem(id),
    gravado: async doc => { doc.alterado_por = APARELHO; await Armazem.gravarDoc(doc); avisarJanelas(); Sync.alterado(); },
  });
})();

// Outras janelas do TripRET abertas neste aparelho (aba do navegador, app instalado): quando uma grava,
// as outras recarregam os dados, para nenhuma trabalhar sobre uma cópia velha.
const canalDados = 'BroadcastChannel' in window ? new BroadcastChannel('tripret-dados') : null;
const avisarJanelas = () => canalDados?.postMessage('doc');
canalDados?.addEventListener('message', async () => {
  await pronto;
  motor.trocarDocumento(await Armazem.lerDoc());
  E.capas = {}; E.minis = {};
  recarregar().catch(falha);
});

async function api(metodo, ...args) {
  await pronto;
  return motor.chamar(metodo, ...args);
}

function configurar(chave, valor) {
  E.config[chave] = valor;
  api('salvar_config', chave, valor).catch(falha);
}

// ------------------------------------------------------------------ utilidades
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const dt = s => new Date(s + 'T00:00:00Z');
const iso = d => d.toISOString().slice(0, 10);
const mais = (s, n) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const dif = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const intervalo = (a, b) => { const r = []; for (let x = a; x <= b; x = mais(x, 1)) r.push(x); return r; };
const diaSemana = s => (dt(s).getUTCDay() + 6) % 7;            // 0 = segunda
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const curta = s => `${s.slice(8)}/${s.slice(5, 7)}`;
const longa = s => `${+s.slice(8)} ${MESES[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const soma = lista => lista.reduce((t, x) => t + (x.valor || 0), 0);
const moeda = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const moedaCurta = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
const numero = v => (v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) : '');
const css = nome => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();

function lerValor(texto) {
  let t = String(texto).replace(/[R$\s]/g, '');
  if (!t) return 0;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) throw new Error('Valor inválido: use números, como 1250,90.');
  return parseFloat(t);
}

let relogioAviso;
function avisar(msg, bom = false) {
  const a = $('#aviso');
  a.textContent = msg;
  a.className = bom ? 'bom' : '';
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => a.classList.add('oculto'), 6000);
}
const falha = e => avisar(e.message || String(e));

// ------------------------------------------------------------------ diálogos
function campoHtml(c, valores) {
  const v = valores[c.nome] ?? '';
  const lim = (c.min ? ` min="${c.min}"` : '') + (c.max ? ` max="${c.max}"` : '');
  let corpo;
  if (c.tipo === 'check') {
    return `<label class="campo meio check"><input type="checkbox" name="${c.nome}" ${v ? 'checked' : ''}><span>${c.rotulo}</span></label>`;
  } else if (c.tipo === 'select') {
    corpo = `<select name="${c.nome}">${c.opcoes.map(o => Array.isArray(o)
      ? `<option value="${esc(String(o[0]))}" ${String(o[0]) === String(v ?? '') ? 'selected' : ''}>${esc(o[1])}</option>`
      : `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  } else if (c.tipo === 'cor') {
    const bolinha = cor => `<label title="${cor}"><input type="radio" name="${c.nome}" value="${cor}" ${cor === v ? 'checked' : ''}><i style="background:${cor}"></i></label>`;
    const livre = v && !CORES.includes(v) ? v : '';
    corpo = `<div class="paletas"><small class="titulo-paletas">Paletas Sugeridas</small>${PALETAS.map(p => `<div class="paleta">
        <div class="cores">${p.map(bolinha).join('')}</div></div>`).join('')}
      <div class="paleta livre"><small>Outra cor</small><div class="cores">
        <label title="Cor escolhida por você"><input type="radio" name="${c.nome}" value="${livre || '#888888'}" class="radio-livre" ${livre ? 'checked' : ''}>
          <i style="background:${livre || 'conic-gradient(#e63946, #e36414, #b7791f, #40916c, #2a86b8, #7b3f8c, #e63946)'}"></i></label>
        <label class="escolher-cor"><input type="color" value="${livre || '#2f6fde'}" data-cor-livre>Escolher…</label></div></div></div>`;
  } else if (c.tipo === 'textarea') {
    corpo = `<textarea name="${c.nome}">${esc(v)}</textarea>`;
  } else if (c.tipo === 'valor') {
    corpo = `<input name="${c.nome}" inputmode="decimal" placeholder="0,00" value="${numero(v)}">`;
  } else {
    corpo = `<input type="${c.tipo || 'text'}" name="${c.nome}" value="${esc(v)}"${lim}${c.lista ? ` list="${c.lista}"` : ''}${c.obrigatorio ? ' required' : ''}>`;
  }
  return `<label class="campo ${c.meio ? 'meio' : ''}"><span>${c.rotulo}</span>${corpo}</label>`;
}

function formulario({ titulo, campos, valores = {}, salvar, excluir, aoMudar }) {
  const dlg = $('#modal');
  dlg.className = '';
  dlg.innerHTML = `<form><h3>${esc(titulo)}</h3>
    <div class="campos">${campos.map(c => campoHtml(c, valores)).join('')}</div>
    <p class="dica calculo"></p><p class="erro"></p>
    <div class="acoes">${excluir ? '<button type="button" class="perigo" data-acao="excluir">Excluir</button>' : ''}
      <span class="esp"></span><button type="button" data-acao="cancelar">Cancelar</button>
      <button class="primario">Salvar</button></div></form>`;
  const form = $('form', dlg);
  const concluir = async acao => {
    try {
      await acao();
      dlg.close();
      await recarregar();
    } catch (e) { $('.erro', dlg).textContent = e.message; }
  };
  form.onsubmit = ev => {
    ev.preventDefault();
    concluir(() => {
      const vals = {};
      for (const c of campos) {
        const el = form.elements[c.nome];
        vals[c.nome] = c.tipo === 'check' ? el.checked : c.tipo === 'valor' ? lerValor(el.value) : el.value;
      }
      return salvar(vals);
    });
  };
  form.onclick = ev => {
    const acao = ev.target.dataset.acao;
    if (acao === 'cancelar') dlg.close();
    if (acao === 'excluir') concluir(excluir);
  };
  if (aoMudar) {
    form.oninput = form.onchange = () => aoMudar(form);
    aoMudar(form);
  }
  dlg.showModal();
}

function confirmar(html, rotulo = 'Confirmar') {
  return new Promise(ok => {
    const dlg = $('#confirma');
    dlg.innerHTML = `${html}<div class="acoes"><span class="esp"></span>
      <button data-r="">Cancelar</button><button class="primario" data-r="1">${rotulo}</button></div>`;
    dlg.onclick = ev => { if ('r' in ev.target.dataset) { dlg.close(); ok(!!ev.target.dataset.r); } };
    dlg.oncancel = () => ok(false);
    dlg.showModal();
  });
}

// ------------------------------------------------------------------ formulários dos itens
const periodo = () => ({ min: E.d.viagem.inicio, max: E.d.viagem.fim });
const FORMS = {
  segmentos: {
    novo: 'Novo segmento', editar: 'Editar segmento',
    campos: () => [
      { nome: 'nome', rotulo: 'Lugar', obrigatorio: true },
      { nome: 'inicio', rotulo: 'De', tipo: 'date', meio: true, ...periodo() },
      { nome: 'fim', rotulo: 'Até', tipo: 'date', meio: true, ...periodo() },
      { nome: 'cor', rotulo: 'Cor', tipo: 'cor' }],
    padrao: () => ({
      inicio: E.d.viagem.inicio, fim: E.d.viagem.fim,
      cor: CORES.find(c => !E.d.segmentos.some(s => s.cor === c)) || CORES[0],
    }),
    // "Outra cor": o seletor do sistema alimenta a bolinha livre, que vira a escolhida.
    aoMudar: form => {
      const livre = $('[data-cor-livre]', form), radio = $('.radio-livre', form);
      if (!livre || livre.dataset.ligado) return;
      livre.dataset.ligado = '1';
      livre.addEventListener('input', () => {
        radio.value = livre.value;
        radio.nextElementSibling.style.background = livre.value;
        radio.checked = true;
      });
    },
  },
  eventos: {
    novo: 'Novo evento', editar: 'Editar evento',
    campos: () => [
      { nome: 'titulo', rotulo: 'Evento', obrigatorio: true },
      { nome: 'data', rotulo: 'Data', tipo: 'date' }],
    padrao: data => ({ data: data || E.d.viagem.inicio }),
  },
  deslocamentos: {
    novo: 'Novo deslocamento', editar: 'Editar deslocamento',
    campos: () => [
      { nome: 'meio', rotulo: 'Meio', lista: 'meios', obrigatorio: true, meio: true },
      { nome: 'data', rotulo: 'Dia', tipo: 'date', meio: true, ...periodo() },
      { nome: 'valor', rotulo: 'Gasto planejado (R$)', tipo: 'valor', meio: true },
      { nome: 'reservado', rotulo: 'Reservado / comprado', tipo: 'check' },
      { nome: 'antecipado', rotulo: 'Pago antes da viagem', tipo: 'check' },
      { nome: 'comentario', rotulo: 'Comentários', tipo: 'textarea' }],
    padrao: data => (data === ANTES ? { data: E.d.viagem.inicio, antecipado: 1 } : { data }),
    aoMudar: explicarAntecipado,
  },
  hospedagens: {
    novo: 'Nova hospedagem', editar: 'Editar hospedagem',
    campos: () => [
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: E.tipos, meio: true },
      { nome: 'nome', rotulo: 'Nome', meio: true },
      { nome: 'checkin', rotulo: 'Check-in', tipo: 'date', meio: true, ...periodo() },
      { nome: 'checkout', rotulo: 'Check-out', tipo: 'date', meio: true, ...periodo() },
      { nome: 'valor', rotulo: 'Gasto planejado da estadia (R$)', tipo: 'valor', meio: true },
      { nome: 'reservado', rotulo: 'Reservada', tipo: 'check' },
      { nome: 'antecipado', rotulo: 'Pago antes da viagem', tipo: 'check' },
      { nome: 'comentario', rotulo: 'Comentários', tipo: 'textarea' }],
    padrao: data => {
      const checkin = data === ANTES ? E.d.viagem.inicio : data;
      return { tipo: E.tipos[0], checkin, checkout: mais(checkin, 1), antecipado: data === ANTES };
    },
    aoMudar: explicarAntecipado,
  },
  passeios: {
    novo: 'Novo passeio', editar: 'Editar passeio',
    campos: () => [
      { nome: 'titulo', rotulo: 'Passeio', obrigatorio: true },
      { nome: 'data', rotulo: 'Dia', tipo: 'date', ...periodo() },
      { nome: 'hora_inicio', rotulo: 'Das', tipo: 'time', meio: true },
      { nome: 'hora_fim', rotulo: 'Até', tipo: 'time', meio: true },
      { nome: 'valor', rotulo: 'Gasto planejado (R$)', tipo: 'valor', meio: true },
      { nome: 'reservado', rotulo: 'Reservado / comprado', tipo: 'check' },
      { nome: 'antecipado', rotulo: 'Pago antes da viagem', tipo: 'check' },
      { nome: 'comentario', rotulo: 'Comentários', tipo: 'textarea' }],
    padrao: data => (data === ANTES ? { data: E.d.viagem.inicio, antecipado: 1 } : { data }),
    aoMudar: explicarAntecipado,
  },
  itens: {
    novo: 'Novo item', editar: 'Editar item',
    campos: item => [
      { nome: 'descricao', rotulo: 'Descrição', obrigatorio: true },
      { nome: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: E.simples, meio: true },
      { nome: 'data', rotulo: 'Dia', tipo: 'date', meio: true, ...periodo() },
      { nome: 'antes', rotulo: 'Gasto anterior à viagem', tipo: 'check' },
      // Só ao criar: repetir o mesmo item em vários dias (média diária de refeições, por exemplo).
      ...(item ? [] : [
        { nome: 'periodo', rotulo: 'Aplicar a um período', tipo: 'check' },
        { nome: 'ate', rotulo: 'Até o dia', tipo: 'date', meio: true, ...periodo() }]),
      { nome: 'km', rotulo: 'Distância do trecho (km)', tipo: 'valor', meio: true },
      { nome: 'valor', rotulo: 'Gasto planejado (R$)', tipo: 'valor', meio: true },
      { nome: 'comentario', rotulo: 'Comentários', tipo: 'textarea' }],
    padrao: (data, categoria) => ({ data: data === ANTES ? E.d.viagem.inicio : data, antes: data === ANTES, categoria, ate: E.d.viagem.fim }),
    ler: item => (item.data === ANTES ? { ...item, data: E.d.viagem.inicio, antes: 1 } : item),
    gravar: v => ({ ...v, data: v.antes ? ANTES : v.data }),
    aoMudar: form => {
      form.elements.data.closest('.campo').classList.toggle('oculto', form.elements.antes.checked);
      calcularCombustivel(form);
      calcularPeriodo(form);
    },
    salvarNovo: async v => {
      if (!v.periodo || v.antes || v.categoria !== 'Alimentação') return api('salvar', 'itens', E.d.viagem.id, FORMS.itens.gravar(v));
      const dias = diasDoPeriodo(v.data, v.ate);
      for (const data of dias) await api('salvar', 'itens', E.d.viagem.id, { ...v, data });
    },
  },
};

function explicarAntecipado(form) {
  $('.calculo', form.closest('dialog')).innerHTML = form.elements.antecipado.checked
    ? 'O valor conta no bloco <b>Antes</b>. No calendário e no planejamento, continua aparecendo na sua data.' : '';
}

const fatorMargem = () => 1 + (E.d.viagem.margem_combustivel || 0) / 100;
const custoKm = km => (km && E.d.viagem.consumo_kml ? Math.round(km / E.d.viagem.consumo_kml * E.d.viagem.preco_combustivel * fatorMargem() * 100) / 100 : 0);
const numeroBr = (v, casas = 2) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

/** Item de Combustível: com distância, o custo vem do consumo, do preço e da margem da viagem (aba Configurações). */
function calcularCombustivel(form) {
  const el = form.elements;
  const ehComb = el.categoria.value === 'Combustível';
  el.km.closest('.campo').classList.toggle('oculto', !ehComb);
  const dica = $('.calculo', form.closest('dialog'));
  let km = 0;
  try { km = ehComb ? lerValor(el.km.value) : 0; } catch { km = 0; }
  el.valor.readOnly = km > 0;
  el.valor.classList.toggle('calculado', km > 0);
  const { consumo_kml: consumo, preco_combustivel: preco } = E.d.viagem;
  if (!ehComb) dica.innerHTML = '';
  else if (!consumo || !preco) {
    dica.innerHTML = 'Para calcular pelo km, informe o consumo e o preço do combustível em <b>Configurações</b>.';
  } else {
    const margem = E.d.viagem.margem_combustivel || 0;
    dica.innerHTML = `Carro desta viagem: ${numeroBr(consumo, 1)} km/l · ${moeda(preco)}/l${margem ? ` · margem de ${numeroBr(margem, margem % 1 ? 1 : 0)}%` : ''}`
      + (km ? ` → ${numeroBr(km / consumo, 1)} l${margem ? ' + margem' : ''} = <b>${moeda(custoKm(km))}</b>` : '');
  }
  if (km > 0) el.valor.value = numero(custoKm(km));
}

const CATEGORIAS_COM_PERIODO = ['Alimentação'];

function diasDoPeriodo(de, ate) {
  if (!de || !ate) throw new Error('Informe o primeiro e o último dia do período.');
  if (ate < de) throw new Error('O último dia do período não pode ser antes do primeiro.');
  const { inicio, fim } = E.d.viagem;
  if (de < inicio || ate > fim) throw new Error('O período precisa estar dentro das datas da viagem.');
  return intervalo(de, ate);
}

/** Novo Item de Alimentação: opção de lançar o mesmo item em cada dia de um período. */
function calcularPeriodo(form) {
  const el = form.elements;
  if (!el.periodo) return;
  const pode = CATEGORIAS_COM_PERIODO.includes(el.categoria.value) && !el.antes.checked;
  el.periodo.closest('.campo').classList.toggle('oculto', !pode);
  const ligado = pode && el.periodo.checked;
  el.ate.closest('.campo').classList.toggle('oculto', !ligado);
  $('.campo:has([name="data"]) > span', form).textContent = ligado ? 'Do dia' : 'Dia';
  if (!ligado) return;
  const dica = $('.calculo', form.closest('dialog'));
  try {
    const n = diasDoPeriodo(el.data.value, el.ate.value).length;
    let valor = 0;
    try { valor = lerValor(el.valor.value); } catch { valor = 0; }
    dica.innerHTML = `Será lançado em <b>${plural(n, 'dia', 'dias')}</b>, um item por dia`
      + (valor ? ` · ${moeda(valor)} por dia = <b>${moeda(valor * n)}</b> no total` : '') + '.';
  } catch (e) { dica.textContent = e.message; }
}

function editarItem(tabela, id, data, extra) {
  const def = FORMS[tabela];
  const item = id ? E.d[tabela].find(x => x.id === +id) : null;
  formulario({
    titulo: item ? def.editar : def.novo + (extra ? ` de ${extra}` : ''),
    campos: def.campos(item),
    valores: item ? (def.ler?.(item) || item) : def.padrao(data, extra),
    salvar: v => (!item && def.salvarNovo ? def.salvarNovo(v) : api('salvar', tabela, E.d.viagem.id, { ...(def.gravar?.(v) || v), id: item?.id })),
    excluir: item && (() => api('excluir', tabela, item.id)),
    aoMudar: def.aoMudar,
  });
}

// ------------------------------------------------------------------ viagens
function novaViagem() {
  formulario({
    titulo: 'Nova viagem',
    campos: [
      { nome: 'nome', rotulo: 'Nome da viagem', obrigatorio: true },
      { nome: 'inicio', rotulo: 'Início', tipo: 'date', meio: true, obrigatorio: true },
      { nome: 'fim', rotulo: 'Término', tipo: 'date', meio: true, obrigatorio: true }],
    salvar: async v => {
      const { id } = await api('criar_viagem', v.nome, v.inicio, v.fim);
      E.d = { viagem: { id } };
      E.pagina = 'inicio';
    },
  });
}

function renomearViagem() {
  formulario({
    titulo: 'Renomear viagem',
    campos: [{ nome: 'nome', rotulo: 'Nome da viagem', obrigatorio: true }],
    valores: E.d.viagem,
    salvar: v => api('renomear_viagem', E.d.viagem.id, v.nome),
  });
}

async function excluirViagem() {
  const v = E.d.viagem;
  if (!await confirmar(`<h3>Excluir “${esc(v.nome)}”?</h3>
    <p>Todo o planejamento, os gastos efetivos e o diário (com as fotos) desta viagem serão apagados. Não é possível desfazer.</p>`, 'Excluir viagem')) return;
  await api('excluir_viagem', v.id);
  E.d = null;
  await recarregar();
}

function alterarDatas() {
  const v = E.d.viagem;
  formulario({
    titulo: 'Datas da viagem',
    campos: [
      { nome: 'inicio', rotulo: 'Início', tipo: 'date', meio: true, obrigatorio: true },
      { nome: 'fim', rotulo: 'Término', tipo: 'date', meio: true, obrigatorio: true }],
    valores: v,
    salvar: async d => {
      const imp = await api('impacto_datas', v.id, d.inicio, d.fim);
      if (imp.ha_impacto && !await confirmar(textoImpacto(imp, d), 'Alterar datas')) throw new Error('Alteração cancelada.');
      await api('alterar_datas', v.id, d.inicio, d.fim);
    },
  });
}

function textoImpacto(imp, d) {
  const apagar = [], encurtar = [];
  const a = imp.apagar;
  if (a.deslocamentos) apagar.push(plural(a.deslocamentos, 'deslocamento', 'deslocamentos'));
  if (a.passeios) apagar.push(plural(a.passeios, 'passeio', 'passeios'));
  if (a.itens) apagar.push(plural(a.itens, 'item planejado', 'itens planejados'));
  if (a.observacoes) apagar.push(`observações de ${plural(a.observacoes, 'dia', 'dias')}`);
  imp.apagar_hospedagens.forEach(h => apagar.push(`hospedagem “${esc(h.nome)}”`));
  imp.apagar_segmentos.forEach(s => apagar.push(`segmento “${esc(s.nome)}”`));
  imp.encurtar_hospedagens.forEach(h => encurtar.push(`hospedagem “${esc(h.nome)}” → ${curta(h.checkin)} a ${curta(h.checkout)}`));
  imp.encurtar_segmentos.forEach(s => encurtar.push(`segmento “${esc(s.nome)}” → ${curta(s.inicio)} a ${curta(s.fim)}`));
  const lista = (t, itens) => (itens.length ? `<p><b>${t}</b></p><ul>${itens.map(i => `<li>${i}</li>`).join('')}</ul>` : '');
  return `<h3>Mudar para ${curta(d.inicio)} a ${curta(d.fim)}?</h3>
    <p>Há planejamento fora do novo período.</p>
    ${lista('Será apagado:', apagar)}${lista('Será encurtado:', encurtar)}
    <p class="sub">Gastos efetivos, eventos e diário não são alterados. A nota de um segmento apagado vai para a nota Geral.</p>`;
}

// ------------------------------------------------------------------ cálculos
/** {dia: {categoria: valor}}; a Hospedagem é repartida igualmente pelas noites da estadia.
 *  O que é pago antes da viagem fica na chave ANTES. */
function planejadoPorDia() {
  const mapa = {};
  const somar = (dia, cat, valor) => {
    if (!valor) return;
    mapa[dia] ??= {};
    mapa[dia][cat] = (mapa[dia][cat] || 0) + valor;
  };
  E.d.deslocamentos.forEach(x => somar(x.antecipado ? ANTES : x.data, 'Deslocamentos', x.valor));
  E.d.passeios.forEach(x => somar(x.antecipado ? ANTES : x.data, 'Passeios', x.valor));
  E.d.itens.forEach(x => somar(x.data, x.categoria, x.valor));
  E.d.hospedagens.forEach(x => {
    if (x.antecipado) { somar(ANTES, 'Hospedagem', x.valor); return; }
    const noites = intervalo(x.checkin, mais(x.checkout, -1));
    noites.forEach(n => somar(n, 'Hospedagem', x.valor / noites.length));
  });
  return mapa;
}

function porCategoria() {
  const plano = planejadoPorDia();
  return E.categorias.map(cat => ({
    cat,
    planejado: Object.values(plano).reduce((t, p) => t + (p[cat] || 0), 0),
    efetivo: soma(E.d.custos.filter(c => c.categoria === cat)),
  }));
}

/** As categorias da maior para a menor em gasto planejado (empate: maior gasto efetivo). */
const porPlanejado = () => porCategoria().sort((a, b) => b.planejado - a.planejado || b.efetivo - a.efetivo);

/**
 * Divide o valor de um dia entre os segmentos dele: num dia de transição, metade para cada um
 * (com mais segmentos no mesmo dia, partes iguais). A Hospedagem não se divide: vai para o segmento
 * de chegada, onde se dorme naquela noite. Devolve [[chave, parte]…].
 */
function ratear(dia, valor, categoria) {
  const v = E.d.viagem;
  if (dia === ANTES || dia < v.inicio) return [['antes', valor]];
  if (dia > v.fim) return [['depois', valor]];
  let segs = E.d.segmentos.filter(s => s.inicio <= dia && dia <= s.fim);
  if (categoria === 'Hospedagem' && segs.some(s => s.fim > dia)) segs = segs.filter(s => s.fim > dia);
  return segs.length ? segs.map(s => [s.id, valor / segs.length]) : [['nenhum', valor]];
}

/** Linhas por segmento, na ordem da viagem: {nome, cor, quando, planejado, efetivo, cats: {categoria: efetivo}}. */
function porSegmento() {
  const nova = (nome, cor = '', quando = '') => ({ nome, cor, quando, planejado: 0, efetivo: 0, cats: {} });
  const mapa = new Map([['antes', nova('Antes da viagem')],
    ...E.d.segmentos.map(s => [s.id, nova(s.nome, s.cor, `${curta(s.inicio)} a ${curta(s.fim)}`)]),
    ['nenhum', nova('Sem segmento')], ['depois', nova('Depois da viagem')]]);
  for (const [dia, cats] of Object.entries(planejadoPorDia()))
    for (const [cat, valor] of Object.entries(cats))
      for (const [k, parte] of ratear(dia, valor, cat)) mapa.get(k).planejado += parte;
  for (const c of E.d.custos)
    for (const [k, parte] of ratear(c.data, c.valor, c.categoria)) {
      const l = mapa.get(k);
      l.efetivo += parte;
      l.cats[c.categoria] = (l.cats[c.categoria] || 0) + parte;
    }
  return [...mapa.entries()].filter(([k, l]) => typeof k === 'number' || l.planejado || l.efetivo).map(([, l]) => l);
}

/** Pontos do gráfico de evolução, com "Antes" e "Depois" quando há gasto fora do período. */
function serieEvolucao() {
  const v = E.d.viagem, plano = planejadoPorDia(), efetivo = {};
  for (const c of E.d.custos) {
    const chave = c.data < v.inicio ? 'Antes' : c.data > v.fim ? 'Depois' : c.data;
    efetivo[chave] = (efetivo[chave] || 0) + c.valor;
  }
  const pontos = intervalo(v.inicio, v.fim).map(d => ({
    dia: d, rotulo: curta(d), p: Object.values(plano[d] || {}).reduce((a, b) => a + b, 0), e: efetivo[d] || 0,
  }));
  const pAntes = Object.values(plano[ANTES] || {}).reduce((a, b) => a + b, 0);
  if (pAntes || efetivo.Antes) pontos.unshift({ rotulo: 'Antes', p: pAntes, e: efetivo.Antes || 0 });
  if (efetivo.Depois) pontos.push({ rotulo: 'Depois', p: 0, e: efetivo.Depois });
  return pontos;
}

function resumo() {
  const { viagem: v, hospedagens, deslocamentos, passeios, itens, custos, eventos, diario, fotos } = E.d;
  const h = hoje();
  const todos = intervalo(v.inicio, v.fim);
  const noites = todos.slice(0, -1);
  const cobre = n => hospedagens.some(x => x.reservado && x.checkin <= n && n < x.checkout);
  const temPlano = d => deslocamentos.some(x => x.data === d) || passeios.some(x => x.data === d)
    || itens.some(x => x.data === d) || hospedagens.some(x => x.checkin <= d && d < x.checkout);
  const proximos = [
    ...passeios.map(x => ({ data: x.data, hora: x.hora_inicio, nome: x.titulo })),
    ...deslocamentos.map(x => ({ data: x.data, hora: '', nome: `Deslocamento: ${x.meio}` })),
    ...hospedagens.map(x => ({ data: x.checkin, hora: '', nome: `Check-in: ${x.nome || x.tipo}` })),
    ...eventos.map(x => ({ data: x.data, hora: '', nome: x.titulo })),
  ].filter(x => x.data >= h).sort((a, b) => (a.data + (a.hora || '99')).localeCompare(b.data + (b.hora || '99')));
  return {
    dias: todos.length, noites: noites.length, noitesReservadas: noites.filter(cobre).length,
    planejado: soma(deslocamentos) + soma(hospedagens) + soma(passeios) + soma(itens),
    efetivo: soma(custos),
    deslocReservados: deslocamentos.filter(x => x.reservado).length,
    passeiosReservados: passeios.filter(x => x.reservado).length,
    diasPlanejados: todos.filter(temPlano).length,
    diasDiario: todos.filter(d => diario[d] || fotos.some(f => f.data === d)).length,
    proximo: proximos[0],
  };
}

// ------------------------------------------------------------------ gráficos
let graficos = [];
function limparGraficos() { graficos.forEach(g => g.dispose()); graficos = []; }
function grafico(el, opcao) {
  if (!el || !window.echarts) return null;
  const g = echarts.init(el);
  const eixo = { axisLine: { lineStyle: { color: css('--borda') } }, axisLabel: { color: css('--suave') }, splitLine: { lineStyle: { color: css('--borda') } } };
  const mesclar = e => (e ? { ...eixo, ...e, axisLabel: { ...eixo.axisLabel, ...e.axisLabel } } : e);
  g.setOption({
    textStyle: { fontFamily: 'Segoe UI, system-ui, sans-serif', color: css('--texto') },
    animationDuration: 300,
    legend: { textStyle: { color: css('--suave') }, bottom: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 12 },
    ...opcao, xAxis: mesclar(opcao.xAxis), yAxis: mesclar(opcao.yAxis),
    tooltip: { trigger: opcao.series[0].type === 'pie' ? 'item' : 'axis', valueFormatter: moeda, confine: true,
      backgroundColor: css('--cartao'), borderColor: css('--borda'), textStyle: { color: css('--texto') }, ...opcao.tooltip },
  });
  graficos.push(g);
  return g;
}

/** Espaço para uma legenda que quebra em várias linhas, no pé do gráfico. */
const alturaLegenda = (n, largura) => Math.ceil(n / Math.max(1, Math.floor(largura / 112))) * 22 + 6;

/** Saldo em centavos exatos (sem "-0,00") e a classe de cor dele. */
const saldoDe = (p, e) => Math.round((p - e) * 100) / 100 || 0;
const classeSaldo = v => (v < 0 ? 'neg' : v > 0 ? 'pos' : '');
let relogioJanela;
addEventListener('resize', () => {
  graficos.forEach(g => g.resize());
  clearTimeout(relogioJanela);      // a largura dos dias mudou: os nomes dos segmentos podem caber (ou não)
  relogioJanela = setTimeout(() => { if (E.d && E.pagina === 'inicio' && !$('dialog[open]')) desenhar(); }, 250);
});

/**
 * Faixas dos segmentos no eixo dos dias, em unidades de dia (o dia i ocupa de i a i+1).
 * Como no Calendário, num dia de transição cada segmento fica com metade; os que se sobrepõem descem uma linha.
 */
function faixasDoEixo(pontos) {
  const segs = E.d.segmentos, pos = new Map(pontos.map((x, i) => [x.dia, i]));
  const transicao = d => {
    const doDia = segs.filter(s => s.inicio <= d && d <= s.fim);
    const sai = doDia.find(s => s.fim === d && s.inicio < d), entra = doDia.find(s => s.inicio === d && s.fim > d);
    return doDia.length === 2 && sai && entra;
  };
  const linhas = [];                               // fim da última faixa de cada linha
  return segs.filter(s => pos.has(s.inicio) && pos.has(s.fim)).map(s => ({
    s, de: pos.get(s.inicio) + (s.fim > s.inicio && transicao(s.inicio) ? .5 : 0),
    ate: pos.get(s.fim) + (s.fim > s.inicio && transicao(s.fim) ? .5 : 1),
  })).sort((a, b) => a.de - b.de).map(f => {
    let linha = linhas.findIndex(fim => fim <= f.de);
    if (linha < 0) linha = linhas.length;
    linhas[linha] = f.ate;
    return { ...f, linha };
  });
}

function graficoEvolucao(el) {
  if (!el) return;
  const pontos = serieEvolucao();
  const acumulado = E.config.evolucao !== 'diario';
  let p = 0, e = 0;
  const serieP = pontos.map(x => +(acumulado ? (p += x.p) : x.p).toFixed(2));
  // No acumulado, a linha do efetivo para no dia de hoje: os dias futuros ainda não aconteceram.
  const h = curta(hoje()), iHoje = hoje() <= E.d.viagem.fim ? pontos.findIndex(x => x.rotulo === h) : -1;
  const serieE = pontos.map((x, i) => (acumulado && iHoje >= 0 && i > iHoje ? null : +(acumulado ? (e += x.e) : x.e).toFixed(2)));
  const tipo = acumulado ? { type: 'line', symbolSize: 6, lineStyle: { width: 3 } } : { type: 'bar', barMaxWidth: 18, itemStyle: { borderRadius: [3, 3, 0, 0] } };
  const faixas = E.config.evolucao_segmentos === '1' ? faixasDoEixo(pontos) : [];
  const espaco = faixas.length ? (Math.max(...faixas.map(f => f.linha)) + 1) * 20 + 6 : 0;
  if (espaco) el.style.height = `${280 + espaco}px`;

  const linhaDica = (cor, nome, valor, classe = '') => `<div class="dica-linha"><i style="background:${cor}"></i>${nome}<b class="${classe}">${valor}</b></div>`;
  const g = grafico(el, {
    grid: { left: 8, right: 14, top: 14, bottom: 34 + espaco, containLabel: true },
    xAxis: { type: 'category', data: pontos.map(x => x.rotulo), boundaryGap: !acumulado || !!faixas.length },
    yAxis: { type: 'value', axisLabel: { formatter: moedaCurta } },
    tooltip: {
      formatter: itens => {
        const i = itens[0].dataIndex, x = pontos[i], efet = serieE[i], saldo = saldoDe(serieP[i], efet || 0);
        const segs = x.dia ? E.d.segmentos.filter(q => q.inicio <= x.dia && x.dia <= q.fim).map(q => esc(q.nome)).join(' → ') : '';
        return `<div class="dica-graf"><strong>${x.dia ? `${SEMANA[diaSemana(x.dia)]}, ${x.rotulo}` : `${x.rotulo} da viagem`}</strong>${segs ? `<small>${segs}</small>` : ''}
          ${linhaDica(COR_PLANEJADO, 'Planejado', moeda(serieP[i]))}
          ${linhaDica(css('--cor'), 'Efetivo', efet === null ? '—' : moeda(efet))}
          ${efet === null ? '' : linhaDica('transparent', 'Saldo', moeda(saldo), classeSaldo(saldo))}</div>`;
      },
    },
    series: [
      { name: 'Planejado', data: serieP, color: COR_PLANEJADO, ...tipo },
      { name: 'Efetivo', data: serieE, color: css('--cor'), ...tipo },
    ],
  });
  if (g && faixas.length) desenharFaixas(el, g, faixas, pontos.length, espaco);
}

/** Barra dos segmentos logo abaixo das datas, alinhada com os dias do gráfico. */
function desenharFaixas(el, g, faixas, n, espaco) {
  const centro = i => g.convertToPixel({ xAxisIndex: 0 }, i);
  const c0 = centro(0), passo = n > 1 ? centro(1) - c0 : 2 * (el.clientWidth - 14 - c0);
  const barra = document.createElement('div');
  barra.className = 'faixas-eixo';
  barra.style.cssText = `top:${el.clientHeight - 34 - espaco + 4}px;height:${espaco}px`;
  barra.innerHTML = faixas.map(f => `<span class="faixa ini fim" title="${esc(f.s.nome)}" style="left:${c0 + (f.de - .5) * passo + 1}px;
    width:${(f.ate - f.de) * passo - 2}px;top:${f.linha * 20}px;background:${f.s.cor};color:${textoSobre(f.s.cor)}">${esc(f.s.nome)}</span>`).join('');
  el.parentElement.appendChild(barra);
  // Se algum nome não couber na faixa, a legenda completa aparece embaixo do gráfico.
  if ([...barra.children].some(x => x.scrollWidth > x.clientWidth))
    el.parentElement.insertAdjacentHTML('afterend', `<p class="legenda-segs">${faixas.map(f =>
      `<span><i style="background:${f.s.cor}"></i>${esc(f.s.nome)}</span>`).join('')}</p>`);
}

function graficoColunas(el) {
  const linhas = porCategoria();
  grafico(el, {
    grid: { left: 8, right: 14, top: 30, bottom: 6, containLabel: true },
    legend: { show: false },
    xAxis: { type: 'category', data: linhas.map(l => l.cat), axisLabel: { interval: 0 } },
    yAxis: { type: 'value', axisLabel: { formatter: moedaCurta } },
    series: [{
      name: 'Gasto efetivo', type: 'bar', data: linhas.map(l => +l.efetivo.toFixed(2)), color: css('--cor'),
      barMaxWidth: 64, itemStyle: { borderRadius: [5, 5, 0, 0] },
      label: { show: true, position: 'top', color: css('--texto'), fontWeight: 600, formatter: x => moeda(x.value) },
    }],
  });
}

/** Colunas lado a lado por categoria: total planejado (cinza) × total efetivo (cor do app). */
function graficoComparativo(el) {
  const linhas = porPlanejado().filter(l => l.planejado || l.efetivo);
  const largura = el?.clientWidth || 0;
  const estreito = largura < 560;
  // Os valores em cima das colunas só aparecem quando cabem (cerca de 100 px por categoria).
  const rotulo = { show: largura / Math.max(1, linhas.length) >= 100, position: 'top', fontSize: 11, color: css('--suave'), formatter: x => (x.value ? moedaCurta(x.value) : '') };
  const coluna = { type: 'bar', barMaxWidth: 34, barGap: '12%', itemStyle: { borderRadius: [4, 4, 0, 0] }, label: rotulo };
  grafico(el, {
    grid: { left: 8, right: 14, top: 26, bottom: 34, containLabel: true },
    xAxis: { type: 'category', data: linhas.map(l => l.cat), axisLabel: { interval: 0, rotate: estreito ? 35 : 0, fontSize: estreito ? 10.5 : 12 } },
    yAxis: { type: 'value', axisLabel: { formatter: moedaCurta } },
    series: [
      { name: 'Planejado', data: linhas.map(l => +l.planejado.toFixed(2)), color: COR_PLANEJADO, ...coluna },
      { name: 'Efetivo', data: linhas.map(l => +l.efetivo.toFixed(2)), color: css('--cor'), ...coluna, label: { ...rotulo, color: css('--texto'), fontWeight: 600 } },
    ],
  });
}

// Cada categoria tem sempre a mesma cor, em qualquer gráfico.
const CORES_CATEGORIA = {
  'Hospedagem': '#0f8a7a', 'Passeios': '#2f7de1', 'Deslocamentos': '#e0663a', 'Combustível': '#d9a514',
  'Alimentação': '#b05ad6', 'Lazer': '#d6457a', 'Compras': '#3aa7c9', 'Outros': '#7a8794',
};
const legendaCategorias = () => ({ textStyle: { color: css('--suave') }, bottom: 0, icon: 'circle', itemWidth: 9, itemHeight: 9, itemGap: 8 });

function graficoRosca(el) {
  if (!el) return;
  const dados = porCategoria().filter(l => l.efetivo > 0)
    .map(l => ({ name: l.cat, value: +l.efetivo.toFixed(2), itemStyle: { color: CORES_CATEGORIA[l.cat] } }));
  // A pizza e os seus rótulos ocupam os 250 px de cima; a legenda fica abaixo deles, sem encostar.
  el.style.height = `${250 + 14 + alturaLegenda(dados.length, el.clientWidth)}px`;
  grafico(el, {
    legend: legendaCategorias(),
    series: [{
      type: 'pie', radius: [58, 88], center: ['50%', 124], data: dados,
      itemStyle: { borderColor: css('--cartao'), borderWidth: 2 },
      label: { color: css('--texto'), overflow: 'none', formatter: x => `${numeroBr(x.percent, 1)}%` }, labelLine: { length: 8, length2: 6 },
    }],
  });
}

/** Uma coluna por segmento, empilhando o que foi gasto em cada categoria. */
function graficoSegmentoCategoria(el) {
  if (!el) return;
  const linhas = porSegmento().filter(l => l.efetivo);
  const cats = E.categorias.filter(c => linhas.some(l => l.cats[c]));
  const estreito = el.clientWidth / Math.max(1, linhas.length) < 90;
  const legenda = alturaLegenda(cats.length, el.clientWidth);
  el.style.height = `${270 + legenda}px`;
  grafico(el, {
    grid: { left: 8, right: 14, top: 14, bottom: legenda + 10, containLabel: true },
    legend: legendaCategorias(),
    xAxis: { type: 'category', data: linhas.map(l => l.nome), axisLabel: { interval: 0, rotate: estreito ? 35 : 0, width: 110, overflow: 'truncate' } },
    yAxis: { type: 'value', axisLabel: { formatter: moedaCurta } },
    tooltip: {
      axisPointer: { type: 'shadow' },
      formatter: itens => {
        const l = linhas[itens[0].dataIndex];
        return `<div class="dica-graf"><strong>${esc(l.nome)}</strong>${l.quando ? `<small>${l.quando}</small>` : ''}
          ${cats.filter(c => l.cats[c]).sort((a, b) => l.cats[b] - l.cats[a]).map(c =>
            `<div class="dica-linha"><i style="background:${CORES_CATEGORIA[c]}"></i>${c}<b>${moeda(l.cats[c])}</b></div>`).join('')}
          <div class="dica-linha total"><i></i>Total<b>${moeda(l.efetivo)}</b></div></div>`;
      },
    },
    series: cats.map(c => ({ name: c, type: 'bar', stack: 'gasto', barMaxWidth: 56, color: CORES_CATEGORIA[c],
      data: linhas.map(l => +(l.cats[c] || 0).toFixed(2)) })),
  });
}

const LEGENDA_TRANSICAO = 'Em dias de transição, cada segmento fica com metade dos gastos; a hospedagem vai inteira para o segmento de chegada.';
const bolaSeg = l => (l.cor ? `<i class="bola" style="background:${l.cor}"></i>` : '');
const reais = v => `<span class="rs">R$ </span>${numeroBr(v)}`;

/** Segmentos nas linhas e categorias nas colunas; quanto maior o gasto, mais forte o fundo da célula. */
function tabelaSegmentoCategoria() {
  const linhas = porSegmento().filter(l => l.efetivo || l.cor);
  const cats = E.categorias.filter(c => linhas.some(l => l.cats[c]));
  const max = Math.max(1, ...linhas.flatMap(l => Object.values(l.cats)));
  const total = c => linhas.reduce((t, l) => t + (l.cats[c] || 0), 0);
  return `<div class="tab-rolar"><table class="tab-dados tab-cats"><thead><tr><th>Segmento</th><th class="n">Total</th>${cats.map(c => `<th class="n">${c}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map(l => `<tr><td class="nome">${bolaSeg(l)}${esc(l.nome)}</td><td class="n forte">${numeroBr(l.efetivo)}</td>${cats.map(c => (l.cats[c]
      ? `<td class="n" style="background:color-mix(in srgb, var(--cor) ${Math.round(6 + 34 * l.cats[c] / max)}%, transparent)">${numeroBr(l.cats[c])}</td>`
      : '<td class="n vazio">–</td>')).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><td class="nome">Total</td><td class="n">${numeroBr(soma(E.d.custos))}</td>${cats.map(c => `<td class="n">${numeroBr(total(c))}</td>`).join('')}</tr></tfoot></table></div>
    <p class="legenda">Gasto efetivo, em reais. ${LEGENDA_TRANSICAO}</p>`;
}

/** Planejado, efetivo e saldo de cada dia da viagem, ou somados por segmento. */
function tabelaSaldo() {
  const agrupar = E.config.saldo_agrupar === '1' && E.d.segmentos.length > 0;
  const h = hoje(), segs = d => E.d.segmentos.filter(s => s.inicio <= d && d <= s.fim);
  const linhas = agrupar
    ? porSegmento().map(l => ({ data: l.quando || '—', seg: bolaSeg(l) + esc(l.nome), p: l.planejado, e: l.efetivo }))
    : serieEvolucao().map(x => ({
      data: x.dia ? `${x.rotulo} <small>${SEMANA[diaSemana(x.dia)].toLowerCase()}</small>` : x.rotulo,
      seg: (x.dia && segs(x.dia).map(s => `<span class="um-seg">${bolaSeg(s)}${esc(s.nome)}</span>`).join('')) || '—',
      p: x.p, e: x.e, futuro: x.dia > h, hoje: x.dia === h }));
  const celula = (p, e) => { const v = saldoDe(p, e); return `<td class="n saldo ${classeSaldo(v)}">${v < 0 ? '−' : ''}${reais(Math.abs(v))}</td>`; };
  const tp = linhas.reduce((t, l) => t + l.p, 0), te = linhas.reduce((t, l) => t + l.e, 0);
  return `<div class="tab-rolar"><table class="tab-dados tab-saldo"><thead><tr><th>Data</th><th>Segmento</th><th class="n">Gasto planejado</th><th class="n">Gasto efetivo</th><th class="n">Saldo</th></tr></thead>
    <tbody>${linhas.map(l => `<tr class="${l.futuro ? 'futuro' : ''} ${l.hoje ? 'e-hoje' : ''}"><td class="data">${l.data}</td><td class="nome">${l.seg}</td>
      <td class="n">${reais(l.p)}</td><td class="n">${reais(l.e)}</td>${celula(l.p, l.e)}</tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="2">Total</td><td class="n">${reais(tp)}</td><td class="n">${reais(te)}</td>${celula(tp, te)}</tr></tfoot></table></div>
    ${agrupar ? `<p class="legenda">${LEGENDA_TRANSICAO}</p>` : ''}`;
}

// ------------------------------------------------------------------ página inicial
function cartaoContagem(v) {
  const h = hoje(), total = dif(v.inicio, v.fim) + 1;
  if (h < v.inicio) {
    const n = dif(h, v.inicio);
    return `<small>Contagem</small><b>${plural(n, 'dia', 'dias')}</b><span>até o início da viagem</span>`;
  }
  if (h <= v.fim) return `<small>Em andamento</small><b>Dia ${dif(v.inicio, h) + 1} de ${total}</b><span>boa viagem!</span>`;
  return `<small>Concluída</small><b>${plural(dif(v.fim, h), 'dia', 'dias')}</b><span>desde o término</span>`;
}

function calendario() {
  const { viagem: v, segmentos, eventos, passeios } = E.d;
  const h = hoje();
  let ini = mais(v.inicio, -7), fim = mais(v.fim, 7);
  ini = mais(ini, -diaSemana(ini));
  fim = mais(fim, 6 - diaSemana(fim));
  const celulas = intervalo(ini, fim).map((d, i) => {
    const naViagem = d >= v.inicio && d <= v.fim;
    const limite = d === v.inicio || d === v.fim;
    const classes = ['dia', naViagem ? 'viagem' : 'fora', limite ? 'limite' : '', d === h ? 'hoje' : ''].join(' ');
    const mes = (i === 0 || d.endsWith('-01')) ? `<em>${MESES[+d.slice(5, 7) - 1]}</em>` : '';
    const marco = v.inicio === v.fim && limite ? 'Início e término' : d === v.inicio ? 'Início' : d === v.fim ? 'Término' : '';
    const faixa = (s, extra = '') => {
      const rotulo = (d === s.inicio || diaSemana(d) === 0) ? esc(s.nome) : '&nbsp;';
      return `<button class="faixa ${extra} ${d === s.inicio ? 'ini' : ''} ${d === s.fim ? 'fim' : ''}" style="background:${s.cor};color:${textoSobre(s.cor)}"
        data-editar="segmentos:${s.id}" data-seg="${s.id}" data-dia="${d}" title="${esc(s.nome)}">${rotulo}</button>`;
    };
    const doDia = segmentos.filter(s => s.inicio <= d && d <= s.fim);
    // Dia de transição: o segmento que termina ocupa a metade esquerda e o que começa, a direita.
    const sai = doDia.find(s => s.fim === d && s.inicio < d), entra = doDia.find(s => s.inicio === d && s.fim > d);
    const faixas = doDia.length === 2 && sai && entra
      ? `<div class="meias">${faixa(sai, 'meia')}${faixa(entra, 'meia')}</div>`
      : doDia.map(s => faixa(s)).join('');
    const marcas = eventos.filter(e => e.data === d).map(e =>
      `<button class="etiqueta" data-editar="eventos:${e.id}" title="${esc(e.titulo)}">${esc(e.titulo)}</button>`).join('');
    return `<div class="${classes}" ${naViagem ? `data-ir="${d}" title="Abrir o planejamento deste dia"` : ''}>
      <div class="num"><span>${+d.slice(8)}</span>${mes}${marco ? `<i class="marco">${marco}</i>` : ''}</div>
      ${faixas}${marcas}${passeios.filter(x => x.data === d).map(x =>
        `<button class="ponto" data-editar="passeios:${x.id}" title="${esc(x.titulo)}">${esc(x.titulo)}</button>`).join('')}
      <button class="mais" data-novo="eventos:${d}" title="Adicionar evento neste dia">+</button></div>`;
  }).join('');
  return `<div class="cal">${SEMANA.map(s => `<div class="sem">${s}</div>`).join('')}${celulas}</div>`;
}

/** Na metade de um dia de transição, o nome que não cabe passa para o dia seguinte do segmento. */
function ajustarRotulos() {
  for (const f of document.querySelectorAll('#pag-inicio .faixa.meia.ini')) {
    if (f.scrollWidth <= f.clientWidth) continue;
    const prox = $(`#pag-inicio .faixa[data-seg="${f.dataset.seg}"][data-dia="${mais(f.dataset.dia, 1)}"]`);
    if (prox) { prox.textContent = f.textContent; f.innerHTML = '&nbsp;'; }
  }
}

function barrasPorCategoria() {
  const linhas = porPlanejado();
  const max = Math.max(1, ...linhas.map(l => Math.max(l.efetivo, l.planejado)));
  return linhas.map(l => `<div class="cat">
      <span class="rot">${icone(l.cat)}${l.cat}</span>
      <div class="trilho"><i style="width:${l.efetivo / max * 100}%"></i>
        ${l.planejado ? `<u style="left:calc(${l.planejado / max * 100}% - 1px)"></u>` : ''}</div>
      <span class="v">${moeda(l.efetivo)}</span>
      <small>planejado: ${moeda(l.planejado)}</small>
    </div>`).join('') + '<p class="legenda">Barra: gasto efetivo · Traço: gasto planejado</p>';
}

function paginaInicio() {
  const { viagem: v, segmentos, eventos, deslocamentos, passeios } = E.d;
  const r = resumo();
  const pct = r.planejado ? Math.round(r.efetivo / r.planejado * 100) : null;
  const saldo = r.planejado - r.efetivo;
  const prox = r.proximo;
  const fracao = (titulo, x, y, sub) => `<div class="cartao"><small>${titulo}</small><b>${x}/${y}</b><span>${sub}</span>
    <div class="barra"><i style="width:${y ? x / y * 100 : 0}%"></i></div></div>`;
  const cartoes = {
    contagem: () => `<div class="cartao">${cartaoContagem(v)}</div>`,
    estimado: () => `<div class="cartao"><small>Gasto estimado</small><b>${moeda(r.planejado)}</b><span>soma do planejamento</span></div>`,
    efetivo: () => `<div class="cartao"><small>Gasto efetivo</small><b>${moeda(r.efetivo)}</b>
      <span>${pct === null ? 'sem estimativa para comparar' : `${pct}% do estimado`}</span>
      ${pct === null ? '' : `<div class="barra"><i style="width:${Math.min(pct, 100)}%"></i></div>`}</div>`,
    saldo: () => `<div class="cartao"><small>Saldo</small><b class="${saldo < 0 ? 'neg' : ''}">${moeda(Math.abs(saldo))}</b>
      <span>${saldo < 0 ? 'acima do estimado' : 'ainda dentro do estimado'}</span></div>`,
    media: () => `<div class="cartao"><small>Média por dia</small><b>${moeda(r.efetivo / r.dias)}</b>
      <span>efetivo · planejado ${moeda(r.planejado / r.dias)}</span></div>`,
    hospedagem: () => fracao('Hospedagem reservada', r.noitesReservadas, r.noites, 'noites'),
    desloc: () => fracao('Deslocamentos reservados', r.deslocReservados, deslocamentos.length, 'deslocamentos'),
    passeios: () => fracao('Passeios reservados', r.passeiosReservados, passeios.length, 'passeios'),
    planejados: () => fracao('Dias planejados', r.diasPlanejados, r.dias, 'dias com algo planejado'),
    diario: () => fracao('Diário', r.diasDiario, r.dias, 'dias com relato ou foto'),
    proximo: () => `<div class="cartao"><small>Próximo compromisso</small>
      ${prox ? `<b class="texto">${esc(prox.nome)}</b><span>${SEMANA[diaSemana(prox.data)]}, ${curta(prox.data)}${prox.hora ? ' às ' + prox.hora : ''}</span>`
             : '<b class="texto">—</b><span>nada agendado daqui para frente</span>'}</div>`,
  };
  const acumulado = E.config.evolucao !== 'diario';
  const paineis = {
    evolucao: () => `<div class="cartao"><header><h2>Planejado × efetivo, dia a dia</h2>
        <div class="segmentado"><button data-evolucao="acumulado" class="${acumulado ? 'ativo' : ''}">Acumulado</button>
          <button data-evolucao="diario" class="${acumulado ? '' : 'ativo'}">Por dia</button></div></header>
      ${segmentos.length ? `<label class="opcao opcao-graf"><input type="checkbox" id="evol-segmentos" ${E.config.evolucao_segmentos === '1' ? 'checked' : ''}><span>Mostrar segmentos</span></label>` : ''}
      <div class="graf-caixa"><div class="graf" id="graf-evolucao"></div></div></div>`,
    segmentos: () => `<div class="cartao"><header><h2>Segmentos</h2><button class="mini" data-novo="segmentos:">+</button></header>
      ${segmentos.length ? `<ul class="lista">${segmentos.map(s => `<li><button data-editar="segmentos:${s.id}">
        <span class="bola" style="background:${s.cor}"></span><span class="nome">${esc(s.nome)}</span>
        <span class="quando">${curta(s.inicio)} a ${curta(s.fim)}</span></button></li>`).join('')}</ul>`
        : '<p class="nada">Divida a viagem por lugar, ex.: Paraty, Ilha Grande.</p>'}</div>`,
    categorias: () => `<div class="cartao"><header><h2>Gastos por categoria</h2></header>${barrasPorCategoria()}</div>`,
    comparativo: () => `<div class="cartao"><header><h2>Planejado × efetivo por categoria</h2></header>
      ${r.planejado || r.efetivo ? '<div class="graf" id="graf-comparativo"></div>' : '<p class="nada">Ainda não há gastos planejados nem efetivos.</p>'}</div>`,
    saldo_diario: () => `<div class="cartao"><header><h2>Saldo diário</h2>
        ${segmentos.length ? `<button class="mini ${E.config.saldo_agrupar === '1' ? 'primario' : ''}" data-acao="saldo-agrupar" aria-pressed="${E.config.saldo_agrupar === '1'}">Agrupar por segmento</button>` : ''}</header>
      ${tabelaSaldo()}</div>`,
    segcat_grafico: () => `<div class="cartao"><header><h2>Gasto por categoria em cada segmento</h2></header>
      ${r.efetivo ? '<div class="graf" id="graf-segcat"></div>' : '<p class="nada">Ainda não há gastos efetivos lançados.</p>'}</div>`,
    segcat_tabela: () => `<div class="cartao"><header><h2>Categorias × segmentos</h2></header>
      ${r.efetivo ? tabelaSegmentoCategoria() : '<p class="nada">Ainda não há gastos efetivos lançados.</p>'}</div>`,
    rosca: () => `<div class="cartao"><header><h2>Distribuição do gasto efetivo</h2></header>
      ${r.efetivo ? '<div class="graf rosca" id="graf-rosca"></div>' : '<p class="nada">Ainda não há gastos efetivos lançados.</p>'}</div>`,
    eventos: () => `<div class="cartao"><header><h2>Eventos</h2><button class="mini" data-novo="eventos:">+</button></header>
      ${eventos.length ? `<ul class="lista">${eventos.map(e => `<li><button data-editar="eventos:${e.id}">
        <span class="nome">${esc(e.titulo)}</span><span class="quando">${SEMANA[diaSemana(e.data)]}, ${curta(e.data)}</span></button></li>`).join('')}</ul>`
        : '<p class="nada">Marque férias, chegada de parentes, previsão do tempo…</p>'}</div>`,
  };
  const montar = (mapa, ids) => ids.filter(ativo).map(id => mapa[id]()).join('');
  const lado = montar(paineis, ['segmentos', 'categorias', 'rosca', 'eventos']);
  $('#pag-inicio').innerHTML = `
    <div class="capa" style="${estiloCapa(v)}">
      <div class="capa-texto"><small>${textoContagem(v)}</small><h1>${esc(v.nome)}</h1>
        <p>${longa(v.inicio)} a ${longa(v.fim)} · ${plural(r.dias, 'dia', 'dias')}, ${plural(r.noites, 'noite', 'noites')}</p></div>
      <div class="capa-acoes">
        <button data-acao="capa" title="Escolher ou ajustar a foto de capa">🖼 ${v.tem_capa ? 'Capa' : 'Adicionar capa'}</button>
        <button data-acao="datas">Alterar datas</button>
        <button data-novo="segmentos:">+ Segmento</button>
        <button class="primario" data-novo="eventos:">+ Evento</button>
      </div>
    </div>
    ${avisoRevisar()}
    <div class="resumo">${montar(cartoes, Object.keys(cartoes))}</div>
    <div class="duas ${lado ? '' : 'so'}">
      <div class="coluna"><div class="cartao">${calendario()}</div>${montar(paineis, ['evolucao', 'saldo_diario', 'comparativo', 'segcat_grafico', 'segcat_tabela'])}</div>
      ${lado ? `<div class="coluna">${lado}</div>` : ''}
    </div>`;
  ajustarRotulos();
  graficoEvolucao($('#graf-evolucao'));
  graficoComparativo($('#graf-comparativo'));
  graficoSegmentoCategoria($('#graf-segcat'));
  graficoRosca($('#graf-rosca'));
}

// ------------------------------------------------------------------ planejamento
const selo = x => `<span class="selo ${x.reservado ? 'ok' : ''}">${x.reservado ? '✓ Reservado' : 'A reservar'}</span>`;
const seloAntecipado = x => (x.antecipado ? ' <span class="selo antes">Pago antes</span>' : '');
const preco = x => (x.valor ? `<span class="preco">${moeda(x.valor)}</span>` : '');
const nota = x => (x.comentario ? `<p>${esc(x.comentario)}</p>` : '');

/** Um dia da viagem ou, com d = ANTES, o bloco dos gastos anteriores a ela. */
function blocoDia(d, i, plano) {
  const antes = d === ANTES;
  // No dia, o item pago antes aparece sem o preço: o valor dele está no bloco "Antes".
  const doBloco = x => (antes ? x.antecipado : x.data === d);
  const valor = x => (x.antecipado && !antes ? '' : preco(x));
  const quando = x => (antes ? `<p>${SEMANA[diaSemana(x.data)]}, ${curta(x.data)}</p>` : '');
  const selos = x => selo(x) + (antes ? '' : seloAntecipado(x));
  const { viagem: v, segmentos, deslocamentos, hospedagens, passeios, itens, observacoes } = E.d;
  const segs = segmentos.filter(s => s.inicio <= d && d <= s.fim);
  const conteudo = {
    Deslocamentos: () => deslocamentos.filter(doBloco).map(x => `<button class="item" data-editar="deslocamentos:${x.id}">
      <div class="l1"><b>${esc(x.meio)}</b>${valor(x)}</div>${quando(x)}${nota(x)}${selos(x)}</button>`).join(''),
    Hospedagem: () => hospedagens.filter(x => x.checkout === d).map(x => `<p class="saida">Check-out: ${esc(x.nome || x.tipo)}</p>`).join('')
      + hospedagens.filter(x => (antes ? x.antecipado : x.checkin <= d && d < x.checkout)).map(x => `<button class="item" data-editar="hospedagens:${x.id}">
        <div class="l1"><b>${esc(x.nome || x.tipo)}</b>${valor(x)}</div>
        <p>${x.nome ? esc(x.tipo) + ' · ' : ''}${antes ? plural(dif(x.checkin, x.checkout), 'noite', 'noites') : `noite ${dif(x.checkin, d) + 1} de ${dif(x.checkin, x.checkout)}`} (${curta(x.checkin)} a ${curta(x.checkout)})</p>${nota(x)}${selos(x)}</button>`).join(''),
    Passeios: () => passeios.filter(doBloco).map(x => `<button class="item" data-editar="passeios:${x.id}">
      ${x.hora_inicio ? `<span class="hora">${x.hora_inicio}${x.hora_fim ? '–' + x.hora_fim : ''}</span>` : ''}
      <div class="l1"><b>${esc(x.titulo)}</b>${valor(x)}</div>${quando(x)}${nota(x)}${selos(x)}</button>`).join(''),
  };
  const cartoes = E.categorias.map(cat => {
    const tabela = TABELA_DA_CATEGORIA[cat] || 'itens';
    const corpo = conteudo[cat] ? conteudo[cat]() : itens.filter(x => x.data === d && x.categoria === cat).map(x =>
      `<button class="item" data-editar="itens:${x.id}"><div class="l1"><b>${esc(x.descricao)}</b>${preco(x)}</div>
        ${x.km ? `<p>${numeroBr(x.km, x.km % 1 ? 1 : 0)} km${x.valor ? '' : ' · configure o carro em Configurações'}</p>` : ''}${nota(x)}</button>`).join('');
    const pode = cat !== 'Hospedagem' || (antes ? v.inicio : d) < v.fim;
    const total = plano[d]?.[cat];
    return `<section class="cat-cartao"><header>${icone(cat)}<h4>${cat}</h4>
        ${total ? `<span class="subtotal">${moeda(total)}</span>` : ''}
        ${pode ? `<button class="mini" data-novo="${tabela}:${d}:${tabela === 'itens' ? cat : ''}" title="Adicionar em ${cat}">+</button>` : ''}</header>
      ${corpo}</section>`;
  }).join('');
  const totalDia = Object.values(plano[d] || {}).reduce((a, b) => a + b, 0);
  const st = E.d.status_dias[d] || {};
  const marca = (campo, rotulo) => `<label class="status-dia"><input type="checkbox" data-status="${campo}" data-dia-status="${d}"
      ${st[campo] ? 'checked' : ''}><span>${rotulo}</span></label>`;
  return `<article class="bloco ${d === hoje() ? 'hoje' : ''} ${classeStatus(st)}" data-dia="${d}">
    <header><div class="l1">${antes ? '<b>Antes</b><span>da viagem</span>'
      : `<b>${curta(d)}</b><span>${SEMANA_LONGA[diaSemana(d)]}</span><span class="ordem">Dia ${i + 1}</span>`}</div>
      <div class="segs">${antes ? '<span class="seg sem">gastos anteriores</span>' : segs.length ? segs.map(s => `<span class="seg" style="background:${s.cor};color:${textoSobre(s.cor)}">${esc(s.nome)}</span>`).join('')
        : '<span class="seg sem">sem segmento</span>'}<span class="total-dia">${totalDia ? moeda(totalDia) : ''}</span></div></header>
    <div class="corpo">${cartoes}
      <section class="cat-cartao"><header>${icone('Observações')}<h4>Observações</h4></header>
        <textarea class="obs" data-obs="${d}" placeholder="Anotações livres${antes ? '' : ' do dia'}">${esc(observacoes[d] || '')}</textarea></section>
      <section class="cat-cartao status">${marca('planejado', 'Planejamento concluído')}${marca('reservado', 'Reservas concluídas')}</section>
    </div></article>`;
}

/** Cor do cabeçalho do dia: Reservas concluídas vale mais que Planejamento concluído. */
const classeStatus = st => (st.reservado ? 'st-reservado' : st.planejado ? 'st-planejado' : '');

function paginaPlano() {
  const pag = $('#pag-plano');
  const v = E.d.viagem;
  const rolagem = $('.dias', pag)?.scrollLeft;
  const plano = planejadoPorDia();
  pag.innerHTML = `<div class="topo"><div class="titulo"><h1>Planejamento</h1>
      <p>${esc(v.nome)} · ${longa(v.inicio)} a ${longa(v.fim)}</p></div></div>
    <div class="dias">${blocoDia(ANTES, 0, plano)}${intervalo(v.inicio, v.fim).map((d, i) => blocoDia(d, i, plano)).join('')}</div>`;
  const dias = $('.dias', pag);
  const alvo = E.irPara || (rolagem === undefined && hoje() >= v.inicio && hoje() <= v.fim ? hoje() : null);
  E.irPara = null;
  if (alvo) dias.scrollLeft = Math.max(0, $(`[data-dia="${alvo}"]`, dias).offsetLeft - dias.offsetLeft - 12);
  else if (rolagem) dias.scrollLeft = rolagem;
}

// ------------------------------------------------------------------ gastos efetivos
function linhaCusto(c) {
  const id = c.id || 'novo';
  return `<tr data-id="${id}" class="${c.id ? '' : 'novo'} ${c.revisar ? 'revisar' : ''}">
    <td><input type="date" name="data" value="${c.data}"></td>
    <td><select name="categoria">${E.categorias.map(k => `<option ${k === c.categoria ? 'selected' : ''}>${k}</option>`).join('')}</select></td>
    <td><div class="desc-custo"><input name="descricao" value="${esc(c.descricao)}" placeholder="${c.id ? '' : 'Novo lançamento…'}">
      ${c.revisar ? '<button class="selo-revisar" data-acao="revisado" title="Lançado por voz sem certeza da categoria ou do valor. Corrija o que precisar ou toque para confirmar.">a revisar ✓</button>' : ''}</div></td>
    <td class="val"><input name="valor" inputmode="decimal" value="${numero(c.valor)}" placeholder="0,00"></td>
    <td class="x"><button data-acao="${c.id ? 'excluir-custo' : 'adicionar-custo'}" title="${c.id ? 'Excluir' : 'Adicionar (Enter ou Ctrl +)'}">${c.id ? '✕' : '+'}</button></td></tr>`;
}

function paginaCustos() {
  const { viagem: v, custos } = E.d;
  const h = hoje();
  const dia = E.ultimoDia || (h >= v.inicio && h <= v.fim ? h : v.inicio);
  const novo = { data: dia, categoria: E.ultimaCategoria || E.categorias[0], descricao: '', valor: 0 };
  const recentes = [...custos].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  const emGrafico = E.config.gastos_visao === 'grafico';
  const ficha = (nome, valor, extra = '') => `<div class="ficha ${extra}">${icone(nome)}<div><small>${nome}</small><b>${moeda(valor)}</b></div></div>`;
  $('#pag-custos').innerHTML = `
    <div class="topo"><div class="titulo"><h1>Gastos efetivos</h1>
      <p>${esc(v.nome)} · lance os gastos reais à medida que a viagem acontece</p></div>
      <button class="primario" data-acao="voz">🎤 Gasto por voz</button>
      <div class="segmentado"><button data-visao="cartoes" class="${emGrafico ? '' : 'ativo'}">Cartões</button>
        <button data-visao="grafico" class="${emGrafico ? 'ativo' : ''}">Gráfico</button></div></div>
    ${emGrafico
      ? `<div class="cartao painel-grafico"><header><h2>Total por categoria</h2><span class="total-geral">Total: <b>${moeda(soma(custos))}</b></span></header>
          <div class="graf alto" id="graf-colunas"></div></div>`
      : `<div class="fichas">${ficha('Total', soma(custos), 'total')}
          ${E.categorias.map(k => ficha(k, soma(custos.filter(c => c.categoria === k)))).join('')}</div>`}
    <div class="tabela"><table>
      <thead><tr><th class="c-dia">Dia</th><th class="c-cat">Categoria</th><th>Descrição</th><th class="c-val">Valor (R$)</th><th class="c-x"></th></tr></thead>
      <tbody>${linhaCusto(novo)}${recentes.map(linhaCusto).join('')}</tbody>
      <tfoot><tr><td colspan="3">Total (${plural(custos.length, 'lançamento', 'lançamentos')})</td><td class="val">${moeda(soma(custos))}</td><td></td></tr></tfoot>
    </table></div>
    <p class="dica">Os mais recentes aparecem primeiro. Preencha a primeira linha e tecle <kbd>Enter</kbd> ou <kbd>Ctrl</kbd> + <kbd>+</kbd> para adicionar o lançamento.</p>`;
  graficoColunas($('#graf-colunas'));
}

function lerLinhaCusto(tr) {
  const campo = n => $(`[name="${n}"]`, tr).value;
  return { data: campo('data'), categoria: campo('categoria'), descricao: campo('descricao'), valor: lerValor(campo('valor')) };
}

async function gravarCusto(tr) {
  const novo = tr.dataset.id === 'novo';
  try {
    const reg = lerLinhaCusto(tr);
    if (!novo || reg.descricao.trim() || reg.valor) {
      await api('salvar', 'custos', E.d.viagem.id, novo ? reg : { ...reg, id: +tr.dataset.id });
      if (novo) { E.ultimoDia = reg.data; E.ultimaCategoria = reg.categoria; }
      await recarregar();
    }
  } catch (e) { avisar(e.message); if (!novo) await recarregar(); }
  if (novo) $('#pag-custos tr.novo [name="descricao"]').focus();
}

// ------------------------------------------------------------------ diário
function diasDoDiario() {
  const { viagem: v, diario, fotos } = E.d;
  const fora = [...Object.keys(diario), ...fotos.map(f => f.data)].filter(d => d < v.inicio || d > v.fim);
  return [...new Set([...intervalo(v.inicio, v.fim), ...fora])].sort();
}

function paginaDiario() {
  const { viagem: v, segmentos, diario, fotos } = E.d;
  const dias = diasDoDiario();
  const h = hoje();
  if (!dias.includes(E.diaDiario)) E.diaDiario = dias.includes(h) ? h : v.inicio;
  const dia = E.diaDiario;
  const doDia = fotos.filter(f => f.data === dia);
  const lista = dias.map(d => {
    const n = fotos.filter(f => f.data === d).length;
    const seg = segmentos.filter(s => s.inicio <= d && d <= s.fim).map(s => s.nome).join(' · ');
    const fora = d < v.inicio || d > v.fim;
    return `<button class="${d === dia ? 'ativo' : ''}" data-diario="${d}">
      <b>${curta(d)}</b><span>${SEMANA[diaSemana(d)]}${fora ? ' · fora do período' : seg ? ' · ' + esc(seg) : ''}</span>
      <em>${diario[d] ? '✎' : ''}${n ? ` ${n} 📷` : ''}</em></button>`;
  }).join('');
  $('#pag-diario').innerHTML = `
    <div class="topo"><div class="titulo"><h1>Diário</h1><p>${esc(v.nome)} · conte como foi cada dia e guarde as fotos</p></div></div>
    <div class="diario">
      <div class="dias-lista">${lista}</div>
      <div class="cartao editor">
        <header><h2>${SEMANA_LONGA[diaSemana(dia)]}, ${longa(dia)}</h2>
          <button data-acao="ditar" title="Narrar com o microfone (precisa de internet)">🎤 Ditar</button>
          <button data-acao="fotos">+ Fotos</button></header>
        <textarea id="diario-texto" placeholder="Como foi o dia?">${esc(diario[dia] || '')}</textarea>
        <p class="dica" id="estado-diario">${DICA_DITADO}</p>
        <div class="fotos">${doDia.map(f => `<button class="foto" data-foto="${f.id}">${E.minis[f.id] ? `<img src="${E.minis[f.id]}" alt="">` : ''}</button>`).join('')}
          ${doDia.length ? '' : '<p class="nada">Nenhuma foto neste dia.</p>'}</div>
      </div>
    </div>`;
  const faltam = doDia.map(f => f.id).filter(id => !E.minis[id]);
  if (faltam.length) {
    api('miniaturas', v.id, faltam).then(minis => {
      Object.assign(E.minis, minis);
      for (const id of faltam) {
        const b = $(`#pag-diario [data-foto="${id}"]`);
        if (b && minis[id]) b.innerHTML = `<img src="${minis[id]}" alt="">`;
      }
    }).catch(falha);
  }
}

// Textos longos com gravação automática: o Diário (por dia) e as Notas de planejamento (por segmento).
const EDITORES = {
  diario: { campo: '#diario-texto', chave: () => E.diaDiario, metodo: 'salvar_diario', mapa: () => E.d.diario },
  notas: { campo: '#nota-texto', chave: () => E.segNota, metodo: 'salvar_nota', mapa: () => E.d.notas },
};
let relogioTexto;
function salvarTexto(agora = false) {
  const ed = EDITORES[E.pagina], ta = ed && $(ed.campo);
  if (!ta) return;
  const chave = ed.chave(), texto = ta.value, mapa = ed.mapa();
  clearTimeout(relogioTexto);
  const gravar = () => api(ed.metodo, E.d.viagem.id, chave, texto).then(() => {
    if (texto.trim()) mapa[chave] = texto; else delete mapa[chave];
  }).catch(falha);
  if (agora) return gravar();
  relogioTexto = setTimeout(gravar, 800);
}

// Ditado: reconhecimento de voz do navegador embutido (envia o áudio a um serviço online).
const DICA_DITADO = TOQUE
  ? 'O texto é salvo automaticamente. Para ditar sem internet, use o microfone do teclado do celular.'
  : 'O texto é salvo automaticamente. Alternativa ao botão Ditar: <kbd>Win</kbd> + <kbd>H</kbd> (ditado do Windows).';
let ditado = null;
function pararDitado() { if (ditado) ditado.stop(); }
function alternarDitado(botao) {
  if (ditado) return pararDitado();
  const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Reconhecimento) return avisar(TOQUE ? 'Ditado indisponível aqui. Use o microfone do teclado.' : 'Ditado indisponível aqui. Use Win + H, o ditado do Windows.');
  const ta = $(EDITORES[E.pagina].campo);
  const juntar = (a, b) => (a && !/\s$/.test(a) ? a + ' ' : a) + b;
  let base = ta.value;
  ta.oninput = () => { base = ta.value; };
  const r = ditado = new Reconhecimento();
  r.lang = 'pt-BR';
  r.continuous = true;
  r.interimResults = true;
  r.onresult = ev => {
    let parcial = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const trecho = ev.results[i][0].transcript.trim();
      if (ev.results[i].isFinal) base = juntar(base, trecho); else parcial += trecho + ' ';
    }
    ta.value = parcial ? juntar(base, parcial.trim()) : base;
    ta.scrollTop = ta.scrollHeight;
    if (ta.isConnected) salvarTexto();
  };
  r.onerror = ev => {
    const msgs = {
      'not-allowed': 'O microfone foi bloqueado. Libere o acesso ao microfone para o TripRET nas configurações do navegador.',
      'service-not-allowed': TOQUE ? 'O serviço de ditado não está disponível. Use o microfone do teclado.' : 'O serviço de ditado não está disponível. Use Win + H, o ditado do Windows.',
      'network': TOQUE ? 'O ditado precisa de internet. Sem conexão, use o microfone do teclado.' : 'O ditado precisa de internet. Sem conexão, use Win + H.',
      'audio-capture': 'Nenhum microfone foi encontrado.',
    };
    if (msgs[ev.error]) avisar(msgs[ev.error]);
  };
  r.onend = () => {
    ditado = null;
    botao.classList.remove('gravando');
    botao.textContent = '🎤 Ditar';
    if (ta.isConnected && $(EDITORES[E.pagina]?.campo) === ta) { ta.value = base; salvarTexto(true); }
  };
  r.start();
  botao.classList.add('gravando');
  botao.textContent = '■ Parar';
}

// ------------------------------------------------------------------ notas de planejamento
function paginaNotas() {
  const { viagem: v, segmentos, notas } = E.d;
  const itens = [{ id: 0, nome: 'Geral', sub: 'toda a viagem' },
    ...segmentos.map(s => ({ id: s.id, nome: s.nome, sub: `${curta(s.inicio)} a ${curta(s.fim)}`, cor: s.cor }))];
  const atual = itens.find(i => i.id === E.segNota) || itens[0];
  E.segNota = atual.id;
  $('#pag-notas').innerHTML = `
    <div class="topo"><div class="titulo"><h1>Notas de Planejamento</h1>
      <p>${esc(v.nome)} · ideias, lugares para visitar, pousadas de que gostamos…</p></div></div>
    <div class="diario">
      <div class="dias-lista">${itens.map(i => `<button class="${i.id === atual.id ? 'ativo' : ''}" data-nota="${i.id}">
          <b>${i.cor ? `<span class="bola" style="background:${i.cor}"></span>` : ''}${esc(i.nome)}</b><span>${i.sub}</span>
          <em>${notas[i.id] ? '✎' : ''}</em></button>`).join('')}
        ${segmentos.length ? '' : '<p class="nada">Crie segmentos na Página inicial para ter uma nota por lugar.</p>'}</div>
      <div class="cartao editor">
        <header><h2>${esc(atual.nome)}</h2>
          <button data-acao="ditar" title="Narrar com o microfone (precisa de internet)">🎤 Ditar</button></header>
        <textarea id="nota-texto" class="alto" placeholder="Anotações livres sobre ${atual.id ? esc(atual.nome) : 'a viagem'}">${esc(notas[atual.id] || '')}</textarea>
        <p class="dica">${DICA_DITADO}</p>
      </div>
    </div>`;
}

/** Reduz a imagem no próprio app; o Python só grava os bytes. */
async function reduzir(arquivo, lado, qualidade) {
  const img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(img.width * escala);
  tela.height = Math.round(img.height * escala);
  tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
  return tela.toDataURL('image/jpeg', qualidade);
}

async function adicionarFotos(arquivos) {
  const dia = E.diaDiario;
  let falhas = 0;
  for (const arq of arquivos) {
    try {
      $('#estado-diario').textContent = `Guardando ${arq.name}…`;
      const [grande, mini] = [await reduzir(arq, 1400, 0.8), await reduzir(arq, 480, 0.75)];
      const { id } = await api('adicionar_foto', E.d.viagem.id, dia, grande, mini);
      E.minis[id] = mini;
    } catch (e) { falhas++; }
  }
  await recarregar();
  if (falhas) avisar(`${plural(falhas, 'arquivo não pôde', 'arquivos não puderam')} ser lido como imagem (use JPG ou PNG).`);
}

async function abrirFoto(id) {
  const dlg = $('#modal');
  dlg.className = 'visor';
  dlg.innerHTML = `<img src="${E.minis[id] || ''}" alt=""><div class="acoes">
    <button class="perigo" data-acao="excluir">Excluir foto</button><span class="esp"></span><button data-acao="fechar">Fechar</button></div>`;
  dlg.onclick = async ev => {
    const acao = ev.target.dataset.acao;
    if (acao === 'fechar' || ev.target === dlg) dlg.close();
    if (acao === 'excluir') {
      await api('excluir_foto', id).catch(falha);
      delete E.minis[id];
      dlg.close();
      recarregar();
    }
  };
  dlg.addEventListener('close', () => { dlg.onclick = null; dlg.className = ''; }, { once: true });
  dlg.showModal();
  const cheia = await api('obter_foto', E.d.viagem.id, id).catch(() => null);
  if (cheia && dlg.open) $('img', dlg).src = cheia;
}

// ------------------------------------------------------------------ ajustes
/** Cartões da Página inicial de uma fase (planejamento ou acompanhamento), por tipo. */
function cartaoFase(f) {
  const opcoes = PAINEL.filter(p => p.fase === f.id);
  return `<div class="cartao"><header><h2>${f.nome}</h2>
      <button class="mini" data-acao="fase-todos" data-fase="${f.id}">Todos</button>
      <button class="mini" data-acao="fase-nenhum" data-fase="${f.id}">Nenhum</button></header>
    <p class="sub pouco">${f.sub}</p>
    ${[...new Set(opcoes.map(p => p.grupo))].map(g => `<h3 class="sub-titulo">${g}</h3>
      ${opcoes.filter(p => p.grupo === g).map(p => `<label class="opcao ${p.fixo ? 'fixo' : ''}">
        <input type="checkbox" data-painel="${p.id}" ${ativo(p.id) ? 'checked' : ''} ${p.fixo ? 'disabled' : ''}>
        <span>${p.nome}${p.fixo ? ' <em>sempre visível</em>' : ''}</span></label>`).join('')}`).join('')}</div>`;
}

function paginaAjustes() {
  const v = E.d.viagem;
  const viaKm = E.d.itens.filter(x => x.km);
  const daCapa = E.config.cores !== 'padrao';
  const aparencia = `<div class="cartao largo"><header><h2>Aparência</h2></header>
      <p class="sub pouco">Cores do app. Vale para todas as viagens.</p>
      <label class="opcao"><input type="radio" name="cores" value="capa" ${daCapa ? 'checked' : ''}>
        <span>Cores da foto de capa de cada viagem <em>viagens sem capa usam as cores originais</em></span></label>
      <label class="opcao"><input type="radio" name="cores" value="padrao" ${daCapa ? '' : 'checked'}>
        <span>Cores originais do TripRET <i class="amostra" style="background:#0f8a7a"></i> verde-azulado</span></label></div>`;
  const comb = `<div class="cartao largo"><header>${icone('Combustível')}<h2>Combustível desta viagem</h2></header>
      <p class="sub pouco">Usado para calcular o custo dos itens de Combustível com distância em “${esc(v.nome)}”.</p>
      <div class="campos">
        <label class="campo meio"><span>Consumo do carro (km/l)</span>
          <input data-comb="consumo" inputmode="decimal" placeholder="ex.: 12,5" value="${v.consumo_kml ? numeroBr(v.consumo_kml, 1) : ''}"></label>
        <label class="campo meio"><span>Preço do combustível (R$/l)</span>
          <input data-comb="preco" inputmode="decimal" placeholder="ex.: 6,29" value="${v.preco_combustivel ? numero(v.preco_combustivel) : ''}"></label>
        <label class="campo meio"><span>Margem (%)</span>
          <input data-comb="margem" inputmode="decimal" placeholder="ex.: 10" value="${v.margem_combustivel ? numeroBr(v.margem_combustivel, v.margem_combustivel % 1 ? 1 : 0) : ''}"></label>
        <p class="sub pouco campo-nota">Somada ao custo calculado, para cobrir desvios e trechos não planejados.</p>
      </div>
      <p class="dica">${viaKm.length ? `${plural(viaKm.length, 'item calculado', 'itens calculados')} pelo km · ${numeroBr(viaKm.reduce((t, x) => t + x.km, 0), 0)} km no total · ${moeda(soma(viaKm))}`
        : 'Nenhum item de Combustível com distância nesta viagem ainda.'}</p></div>`;
  const st = Sync.situacao();
  const sinc = `<div class="cartao largo"><header><h2>Sincronização com o Google Drive</h2></header>
      ${!st.configurado ? '<p class="sub pouco">Ainda não configurada nesta instalação do TripRET.</p>'
        : st.conectado ? `<p class="sub pouco">Os dados vão para a pasta <b>TripRET</b> do seu Google Drive, com as fotos em <b>TripRET/Fotos</b>.</p>
          <p class="linha-sinc">${textoSync(st)}</p>
          <div class="linha-botoes"><button class="primario" data-acao="sincronizar">Sincronizar agora</button>
            <button data-acao="desconectar">Desconectar este aparelho</button></div>`
        : `<p class="sub pouco">Entre com a sua conta Google para guardar os dados no Drive e usá-los no celular, no tablet e no computador.</p>
          <div class="linha-botoes"><button class="primario" data-acao="conectar">Conectar ao Google Drive</button></div>`}
      <h3 class="sub-titulo">Cópia de segurança</h3>
      <p class="sub pouco">Um arquivo com tudo (dados e fotos) para guardar onde quiser, ou para trazer os dados do TripRET antigo.</p>
      <div class="linha-botoes"><button data-acao="exportar">Baixar cópia</button><button data-acao="importar">Importar cópia…</button></div></div>`;
  $('#pag-ajustes').innerHTML = `
    <div class="topo"><div class="titulo"><h1>Configurações</h1><p>Combustível da viagem selecionada e o que aparece na Página inicial (este vale para todas as viagens).</p></div>
      <button data-acao="painel-padrao">Restaurar padrão do painel</button></div>
    <div class="ajustes">${sinc}${aparencia}${comb}${FASES.map(cartaoFase).join('')}</div>`;
}

// ------------------------------------------------------------------ bagagem
// Os itens ficam em Grupos de bagagem ("Kit de higiene", "Roupas"…); grupo 0 = itens sem grupo.
const grupoDe = x => x.grupo_id || 0;

function linhaBagagem(x) {
  return `<li class="mala ${x.feito ? 'feito' : ''}" data-id="${x.id}">
    <span class="alca" draggable="${TOQUE ? 'false' : 'true'}" title="${TOQUE ? 'Mover para outro grupo' : 'Arraste para outro grupo'}">⋮⋮</span>
    <input type="checkbox" data-mala-check ${x.feito ? 'checked' : ''} title="Já está na mala">
    <input class="mala-texto" data-mala-texto value="${esc(x.texto)}">
    <button class="mala-x" data-mala-excluir title="Remover item">✕</button></li>`;
}

function cartaoGrupo(g, itens) {
  const feitos = itens.filter(x => x.feito).length;
  const todos = itens.length && feitos === itens.length;
  return `<section class="cartao grupo-mala ${todos ? 'completo' : ''}" data-grupo="${g.id}">
    <header>
      ${g.id ? `<input class="grupo-nome" data-grupo-nome value="${esc(g.nome)}" title="Clique para renomear">`
             : `<h3 class="grupo-nome">${esc(g.nome)}</h3>`}
      <span class="grupo-conta">${feitos}/${itens.length}</span>
      <button class="mini" data-acao="grupo-todos" ${itens.length ? '' : 'disabled'} title="${todos ? 'Desmarcar' : 'Marcar'} todos deste grupo">${todos ? '↺' : '✓'}</button>
      ${g.id ? '<button class="mini texto-perigo" data-acao="grupo-excluir" title="Excluir o grupo e os seus itens">✕</button>' : ''}
    </header>
    <ul class="malas">${itens.map(linhaBagagem).join('')}
      <li class="mala nova"><span class="mais-mala">+</span><input class="mala-texto" data-mala-nova placeholder="Novo item…"></li></ul>
  </section>`;
}

// Cada Viajante tem a sua Bagagem; a página mostra a do Viajante escolhido na lista.
E.viajanteSel = {};                                // {viagem_id: viajante_id}
function viajanteAtual() {
  const vs = E.d.viajantes, sel = E.viajanteSel[E.d.viagem.id];
  return vs.some(p => p.id === sel) ? sel : (vs[0]?.id || 0);
}

function paginaBagagem() {
  const v = E.d.viagem, atual = viajanteAtual();
  const pessoa = E.d.viajantes.find(p => p.id === atual);
  const bagagem = E.d.bagagem.filter(x => (x.viajante_id || 0) === atual);
  const grupos = E.d.bagagem_grupos.filter(g => (g.viajante_id || 0) === atual);
  const feitos = bagagem.filter(x => x.feito).length;
  const todos = bagagem.length && feitos === bagagem.length;
  const outras = E.viagens.filter(x => x.id !== v.id);
  const soltos = bagagem.filter(x => !grupoDe(x));
  // O cartão "Sem grupo" só aparece se houver itens soltos ou se ainda não existir nenhum grupo.
  const cartoes = [
    ...grupos.map(g => cartaoGrupo(g, bagagem.filter(x => grupoDe(x) === g.id))),
    ...(soltos.length || !grupos.length ? [cartaoGrupo({ id: 0, nome: grupos.length ? 'Sem grupo' : 'Itens' }, soltos)] : []),
  ];
  $('#pag-bagagem').innerHTML = `
    <div class="topo"><div class="titulo"><h1>Bagagem</h1><p>${esc(v.nome)} · ${bagagem.length ? `${feitos} de ${plural(bagagem.length, 'item', 'itens')} na mala` : 'o que levar na viagem'}</p></div>
      ${outras.length ? `<select id="copiar-de" title="Acrescentar os viajantes, grupos e itens da bagagem de outra viagem">
        <option value="">Copiar de outra viagem…</option>${outras.map(x => `<option value="${x.id}">${esc(x.nome)}</option>`).join('')}</select>` : ''}
      <button data-acao="grupo-novo">+ Novo grupo</button>
      <button data-acao="mala-todos" ${bagagem.length ? '' : 'disabled'}>${todos ? 'Desmarcar todos' : '✓ Marcar todos'}</button>
      <button class="primario" data-acao="imprimir">Imprimir</button></div>
    <div class="viajante-linha">
      <label for="viajante-sel">Viajante</label>
      <select id="viajante-sel">
        ${pessoa ? '' : '<option value="" selected disabled>Nenhum cadastrado</option>'}
        ${E.d.viajantes.map(p => `<option value="${p.id}" ${p.id === atual ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}
        <option value="novo">Adicionar…</option></select>
      ${pessoa ? `<button class="mini" data-acao="viajante-renomear">Renomear</button>
        <button class="mini texto-perigo" data-acao="viajante-excluir">Excluir</button>` : ''}
    </div>
    ${bagagem.length ? `<div class="barra mala-progresso"><i style="width:${feitos / bagagem.length * 100}%"></i></div>` : ''}
    <h2 class="so-impressao">Bagagem${pessoa ? ` de ${esc(pessoa.nome)}` : ''} · ${esc(v.nome)} (${longa(v.inicio)} a ${longa(v.fim)})</h2>
    <div class="grupos-mala">${cartoes.join('')}</div>
    <p class="dica">Digite e tecle <kbd>Enter</kbd> para ir à próxima linha. ${TOQUE ? 'Toque na alça <b>⋮⋮</b> de um item para movê-lo' : 'Arraste um item pela alça <b>⋮⋮</b> para levá-lo'} a outro grupo. Apagar todo o texto de um item e sair dele remove o item.</p>`;
}

function novoViajante() {
  formulario({
    titulo: 'Novo viajante',
    campos: [{ nome: 'nome', rotulo: 'Nome', obrigatorio: true }],
    salvar: async v => {
      const { id } = await api('salvar', 'viajantes', E.d.viagem.id, { nome: v.nome, ordem: proximaOrdem(E.d.viajantes) });
      E.viajanteSel[E.d.viagem.id] = id;
    },
  });
}

function renomearViajante() {
  const p = E.d.viajantes.find(x => x.id === viajanteAtual());
  formulario({
    titulo: 'Renomear viajante',
    campos: [{ nome: 'nome', rotulo: 'Nome', obrigatorio: true }],
    valores: { nome: p.nome },
    salvar: v => api('salvar', 'viajantes', E.d.viagem.id, { ...p, nome: v.nome }),
  });
}

async function excluirViajante() {
  const p = E.d.viajantes.find(x => x.id === viajanteAtual());
  const n = E.d.bagagem.filter(x => x.viajante_id === p.id).length;
  if (!await confirmar(`<h3>Excluir ${esc(p.nome)}?</h3>
    <p>${n ? `A bagagem de ${esc(p.nome)} (${plural(n, 'item', 'itens')}) será apagada junto.` : 'A bagagem está vazia.'}</p>`, 'Excluir viajante')) return;
  await api('excluir', 'viajantes', p.id);
  await recarregar();
}

const proximaOrdem = lista => (lista.length ? Math.max(...lista.map(x => x.ordem)) : 0) + 1;

/** Grava a linha e devolve o foco para a linha seguinte do mesmo grupo (ou para a linha nova dele). */
async function gravarBagagem(li, { avancar = false } = {}) {
  const input = $('.mala-texto', li);
  const texto = input.value.trim();
  const nova = li.classList.contains('nova');
  const grupo = +li.closest('[data-grupo]').dataset.grupo;
  let foco = null;
  try {
    if (nova) {
      if (!texto) return;
      const ordem = proximaOrdem(E.d.bagagem.filter(x => grupoDe(x) === grupo && (x.viajante_id || 0) === viajanteAtual()));
      await api('salvar', 'bagagem', E.d.viagem.id, { texto, feito: false, ordem, grupo_id: grupo || null, viajante_id: viajanteAtual() || null });
      foco = 'nova';
    } else {
      const id = +li.dataset.id, item = E.d.bagagem.find(x => x.id === id);
      const seguinte = li.nextElementSibling;
      if (!texto) await api('excluir', 'bagagem', id);
      else if (texto !== item.texto) await api('salvar', 'bagagem', E.d.viagem.id, { ...item, texto, id });
      if (avancar) foco = seguinte && !seguinte.classList.contains('nova') ? +seguinte.dataset.id : 'nova';
      if (!avancar && texto === item.texto) return;
    }
  } catch (e) { avisar(e.message); }
  await recarregar();
  const alvo = foco === 'nova' ? $(`#pag-bagagem [data-grupo="${grupo}"] [data-mala-nova]`)
    : foco ? $(`#pag-bagagem .mala[data-id="${foco}"] .mala-texto`) : null;
  if (alvo) alvo.focus();
}

function novoGrupoBagagem() {
  formulario({
    titulo: 'Novo grupo de bagagem',
    campos: [{ nome: 'nome', rotulo: 'Nome do grupo (ex.: Kit de higiene, Roupas, Medicamentos)', obrigatorio: true }],
    salvar: async v => {
      const { id } = await api('salvar', 'bagagem_grupos', E.d.viagem.id,
        { nome: v.nome, ordem: proximaOrdem(E.d.bagagem_grupos), viajante_id: viajanteAtual() || null });
      E.focoGrupo = id;
    },
  });
}

async function excluirGrupoBagagem(id) {
  const g = E.d.bagagem_grupos.find(x => x.id === id);
  const n = E.d.bagagem.filter(x => grupoDe(x) === id).length;
  if (n && !await confirmar(`<h3>Excluir o grupo “${esc(g.nome)}”?</h3>
    <p>${plural(n, 'item será apagado', 'itens serão apagados')} junto com ele. Para guardar algum, arraste-o antes para outro grupo.</p>`, 'Excluir grupo')) return;
  await api('excluir', 'bagagem_grupos', id);
  await recarregar();
}

// No celular e no tablet não dá para arrastar: tocar na alça pergunta para qual grupo mover o item.
document.addEventListener('click', ev => {
  const alca = TOQUE && ev.target.closest?.('#pag-bagagem .alca');
  if (!alca) return;
  const item = E.d.bagagem.find(x => x.id === +alca.closest('li').dataset.id);
  const grupos = E.d.bagagem_grupos.filter(g => (g.viajante_id || 0) === viajanteAtual());
  formulario({
    titulo: `Mover “${item.texto}”`,
    campos: [{ nome: 'grupo', rotulo: 'Para o grupo', tipo: 'select', opcoes: [...grupos.map(g => [g.id, g.nome]), ['', 'Sem grupo']] }],
    valores: { grupo: item.grupo_id || '' },
    salvar: v => api('salvar', 'bagagem', E.d.viagem.id, {
      ...item, grupo_id: +v.grupo || null, viajante_id: viajanteAtual() || null,
      ordem: proximaOrdem(E.d.bagagem.filter(x => grupoDe(x) === (+v.grupo || 0))),
    }),
  });
});

// Arrastar um item pela alça e soltar num grupo leva o item para o fim desse grupo.
let arrastado = null;
document.addEventListener('dragstart', ev => {
  const alca = ev.target.closest?.('#pag-bagagem .alca');
  if (!alca) return;
  arrastado = +alca.closest('li').dataset.id;
  ev.dataTransfer.effectAllowed = 'move';
  ev.dataTransfer.setData('text/plain', String(arrastado));
  alca.closest('li').classList.add('arrastando');
});
document.addEventListener('dragover', ev => {
  const grupo = arrastado && ev.target.closest?.('#pag-bagagem [data-grupo]');
  document.querySelectorAll('.grupo-mala.alvo').forEach(g => g !== grupo && g.classList.remove('alvo'));
  if (!grupo) return;
  ev.preventDefault();
  grupo.classList.add('alvo');
});
document.addEventListener('dragend', () => {
  arrastado = null;
  document.querySelectorAll('.grupo-mala.alvo, .mala.arrastando').forEach(g => g.classList.remove('alvo', 'arrastando'));
});
document.addEventListener('drop', ev => {
  const grupo = arrastado && ev.target.closest?.('#pag-bagagem [data-grupo]');
  if (!grupo) return;
  ev.preventDefault();
  const destino = +grupo.dataset.grupo, item = E.d.bagagem.find(x => x.id === arrastado);
  arrastado = null;
  if (!item || grupoDe(item) === destino) return;
  const ordem = proximaOrdem(E.d.bagagem.filter(x => grupoDe(x) === destino));
  api('salvar', 'bagagem', E.d.viagem.id, { ...item, grupo_id: destino || null, ordem, viajante_id: viajanteAtual() || null }).then(() => recarregar()).catch(falha);
});

// ------------------------------------------------------------------ capa da viagem
// Foto que representa o lugar: faixa no topo da Página inicial, miniatura na barra lateral e,
// se o usuário quiser (Configurações), a cor de destaque do app inteiro.
E.capas = {};                                  // {viagem_id: {mini, grande}} já baixadas

function textoContagem(v) {
  const h = hoje();
  if (h < v.inicio) { const n = dif(h, v.inicio); return n === 1 ? 'Falta 1 dia' : `Faltam ${n} dias`; }
  if (h <= v.fim) return `Dia ${dif(v.inicio, h) + 1} de ${dif(v.inicio, v.fim) + 1} · boa viagem!`;
  return `Concluída há ${plural(dif(v.fim, h), 'dia', 'dias')}`;
}

/** Sem foto: degradê com as cores dos segmentos (ou a cor do app). */
function degradeViagem(v) {
  const cores = v.id === E.d?.viagem.id ? E.d.segmentos.map(s => s.cor) : [];
  const lista = cores.length > 1 ? cores : [css('--cor'), cores[0] || '#1c2430'];
  return `linear-gradient(120deg, ${lista.join(', ')})`;
}

function estiloCapa(v) {
  const foto = E.capas[v.id]?.grande;
  const sombra = 'linear-gradient(to top, rgba(8,12,18,.72), rgba(8,12,18,.18) 55%, rgba(8,12,18,.05))';
  return foto ? `background-image: ${sombra}, url(${foto}); background-position: center ${v.capa_pos}%;`
    : `background-image: ${sombra}, ${degradeViagem(v)};`;
}

function desenharCapaLateral() {
  const el = $('#capa-lateral');
  const v = E.d?.viagem;
  el.classList.toggle('oculto', !v);
  if (!v) return;
  const mini = E.capas[v.id]?.mini;
  el.style.backgroundImage = `linear-gradient(to top, rgba(8,12,18,.65), rgba(8,12,18,0) 70%), ${mini ? `url(${mini})` : degradeViagem(v)}`;
  el.style.backgroundPosition = `center ${v.capa_pos}%`;
  el.innerHTML = `<span>${esc(v.nome)}</span>`;
}

/** Baixa a miniatura (barra lateral) e a foto grande (faixa) da viagem aberta, se ainda não estiverem aqui. */
async function carregarCapas() {
  const v = E.d?.viagem;
  if (!v || !v.tem_capa) return;
  const c = (E.capas[v.id] ??= {});
  if (!c.mini) { c.mini = await api('obter_capa', v.id, true).catch(() => null); desenharCapaLateral(); }
  if (!c.grande) {
    c.grande = await api('obter_capa', v.id, false).catch(() => null);
    const faixa = $('#pag-inicio .capa');
    if (faixa && E.d?.viagem.id === v.id) faixa.style.cssText = estiloCapa(E.d.viagem);
  }
}

// ---- cor de destaque
const VARS_COR = ['--cor', '--cor-suave', '--cor-media', '--st-planejado', '--st-reservado'];

function hexParaHsl(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > .5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** Paleta do app a partir da cor da capa, legível nos temas claro e escuro. */
function aplicarCores() {
  const raiz = document.documentElement.style;
  const cor = E.config.cores !== 'padrao' && E.d?.viagem.tem_capa && E.d.viagem.cor_capa;
  if (!cor) { VARS_COR.forEach(n => raiz.removeProperty(n)); return; }
  const [h, s] = hexParaHsl(cor);
  const escuro = document.documentElement.dataset.tema === 'escuro';
  const sat = Math.round(Math.min(.72, Math.max(.42, s)) * 100);
  const luz = escuro ? 62 : 36;
  const tom = a => `hsla(${Math.round(h)}, ${sat}%, ${luz}%, ${a})`;
  raiz.setProperty('--cor', `hsl(${Math.round(h)}, ${sat}%, ${luz}%)`);
  raiz.setProperty('--cor-suave', tom(escuro ? .14 : .11));
  raiz.setProperty('--cor-media', tom(escuro ? .27 : .22));
  raiz.setProperty('--st-planejado', tom(.14));
  raiz.setProperty('--st-reservado', tom(escuro ? .36 : .38));
}

/** Cor predominante e viva de uma imagem (ignora tons acinzentados, muito escuros ou muito claros). */
async function corDominante(dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const tela = document.createElement('canvas');
  tela.width = tela.height = 48;
  const ctx = tela.getContext('2d');
  ctx.drawImage(img, 0, 0, 48, 48);
  const px = ctx.getImageData(0, 0, 48, 48).data;
  const baldes = Array.from({ length: 24 }, () => ({ peso: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    const [h, s, l] = hexParaHsl('#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join(''));
    if (s < .22 || l < .14 || l > .88) continue;
    const peso = s * (1 - Math.abs(l - .5));
    const bd = baldes[Math.floor(h / 15) % 24];
    bd.peso += peso; bd.r += r * peso; bd.g += g * peso; bd.b += b * peso;
  }
  const melhor = baldes.reduce((a, b) => (b.peso > a.peso ? b : a));
  if (melhor.peso < 1) return '';
  return '#' + ['r', 'g', 'b'].map(k => Math.round(melhor[k] / melhor.peso).toString(16).padStart(2, '0')).join('');
}

function dialogoCapa() {
  const v = E.d.viagem;
  const dlg = $('#modal');
  dlg.className = 'capa-dlg';
  const foto = E.capas[v.id]?.grande;
  dlg.innerHTML = `<h3>Capa de “${esc(v.nome)}”</h3>
    <div class="capa-previa" style="${estiloCapa(v)}"><span>${esc(v.nome)}</span></div>
    ${v.tem_capa ? `<label class="campo"><span>Enquadramento (arraste para mostrar mais acima ou mais abaixo da foto)</span>
      <input type="range" min="0" max="100" step="1" value="${v.capa_pos}" id="capa-pos"></label>` : ''}
    <p class="dica">${v.tem_capa ? (v.cor_capa ? `Cor tirada da foto: <i class="amostra" style="background:${v.cor_capa}"></i> ${E.config.cores === 'padrao' ? '(desligada em Configurações)' : '(em uso no app)'}` : 'Não foi possível tirar uma cor viva desta foto; o app mantém as cores originais.')
      : 'Escolha uma foto que represente o lugar. Ela aparece no topo da Página inicial e na barra lateral.'}</p>
    <div class="acoes">${v.tem_capa ? '<button class="perigo" data-c="remover">Remover capa</button>' : ''}<span class="esp"></span>
      <button data-c="fechar">Fechar</button><button class="primario" data-c="escolher">${v.tem_capa ? 'Trocar foto…' : 'Escolher foto…'}</button></div>`;
  const pos = $('#capa-pos', dlg);
  if (pos) {
    pos.oninput = () => { $('.capa-previa', dlg).style.backgroundPosition = `center ${pos.value}%`; };
    pos.onchange = () => api('posicionar_capa', v.id, +pos.value).then(() => { v.capa_pos = +pos.value; desenhar(); }).catch(falha);
  }
  dlg.onclick = async ev => {
    const c = ev.target.dataset.c;
    if (c === 'fechar') dlg.close();
    if (c === 'escolher') $('#arquivo-capa').click();
    if (c === 'remover') {
      await api('remover_capa', v.id).catch(falha);
      delete E.capas[v.id];
      dlg.close();
      recarregar();
    }
  };
  dlg.addEventListener('close', () => { dlg.onclick = null; dlg.className = ''; }, { once: true });
  if (!dlg.open) dlg.showModal();
  if (v.tem_capa && !foto) carregarCapas().then(() => { if (dlg.open && dlg.classList.contains('capa-dlg')) $('.capa-previa', dlg).style.cssText = estiloCapa(E.d.viagem); });
}

async function trocarCapa(arquivo) {
  const id = E.d.viagem.id;
  avisar('Preparando a capa…', true);
  try {
    const [grande, mini] = [await reduzir(arquivo, 2000, 0.85), await reduzir(arquivo, 480, 0.8)];
    const cor = await corDominante(mini);
    await api('salvar_capa', id, grande, mini, cor);
    E.capas[id] = { grande, mini };
    $('#aviso').classList.add('oculto');
  } catch (e) { avisar('Não foi possível usar esta imagem (use JPG ou PNG).'); return; }
  await recarregar();
  if ($('#modal').open) dialogoCapa();
}

// ------------------------------------------------------------------ relatório
async function gerarRelatorio() {
  avisar('Montando o relatório…', true);
  const { html, nome } = await api('gerar_relatorio', E.d.viagem.id);
  const arquivo = `TripRET_${nome.replace(/[^\p{L}\p{N}]+/gu, '_')}_${hoje()}.html`;
  const blob = new Blob([html], { type: 'text/html' });
  const f = new File([blob], arquivo, { type: 'text/html' });
  // No celular e no tablet, abre o menu de compartilhar (salvar em Arquivos, mandar por WhatsApp, Drive…).
  if (TOQUE && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f], title: `Relatório – ${nome}` }); $('#aviso').classList.add('oculto'); return; }
    catch (e) { if (e.name === 'AbortError') { $('#aviso').classList.add('oculto'); return; } }
  }
  baixarArquivo(blob, arquivo);
  avisar(`Relatório salvo em Downloads: ${arquivo}`, true);
}

function baixarArquivo(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

// ------------------------------------------------------------------ gasto por voz
// Fala "Jantar, duzentos e vinte reais" e o gasto entra como Gasto efetivo de hoje na viagem em vigor.
// Sem internet, o reconhecimento do navegador não funciona: usa-se o microfone do teclado (Gboard) no campo de texto.

/** Viagem que recebe o gasto: a que está acontecendo hoje; senão, a próxima planejada; senão, nenhuma. */
function viagemDoGasto() {
  const h = hoje();
  const agora = E.viagens.filter(v => v.inicio <= h && h <= v.fim).sort((a, b) => (a.inicio < b.inicio ? 1 : -1))[0];
  if (agora) return agora;
  return E.viagens.filter(v => v.inicio > h).sort((a, b) => (a.inicio < b.inicio ? -1 : 1))[0] || null;
}

function avisoRevisar() {
  const n = E.d.custos.filter(c => c.revisar).length;
  return n ? `<button class="aviso-revisar" data-pagina="custos">🎤 ${plural(n, 'gasto lançado por voz precisa', 'gastos lançados por voz precisam')} de revisão
    <span>Revisar →</span></button>` : '';
}

let reconhecedor = null;
function abrirVoz({ automatico = false } = {}) {
  const alvo = viagemDoGasto();
  const dlg = $('#modal');
  dlg.className = 'voz-dlg';
  if (!alvo) {
    dlg.innerHTML = `<h3>Gasto por voz</h3><p>Não há nenhuma viagem em andamento nem planejada para receber o gasto.</p>
      <p class="sub">Crie a próxima viagem e tente de novo.</p><div class="acoes"><span class="esp"></span><button data-voz="fechar">Fechar</button></div>`;
    dlg.onclick = ev => { if (ev.target.dataset.voz === 'fechar') dlg.close(); };
    return dlg.showModal();
  }
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const semRede = !navigator.onLine;
  const h = hoje();
  dlg.innerHTML = `<div class="voz">
    <p class="voz-destino"><small>Lançar em</small><b>${esc(alvo.nome)}</b><span>${SEMANA_LONGA[diaSemana(h)]}, ${curta(h)}${h < alvo.inicio ? ' · antes da viagem' : ''}</span></p>
    <button class="microfone" data-voz="ouvir" ${Rec && !semRede ? '' : 'disabled'} aria-label="Falar o gasto">🎤</button>
    <p class="voz-estado">${!Rec ? 'Este navegador não reconhece voz. Use o microfone do teclado no campo abaixo.'
      : semRede ? 'Sem internet: toque no campo abaixo e use o <b>microfone do teclado</b>.'
      : 'Toque e fale, por exemplo: <i>“Jantar, duzentos e vinte reais”</i>'}</p>
    <p class="voz-ouvido"></p>
    <form class="voz-texto"><input name="frase" autocomplete="off" placeholder="Ou digite (ou dite pelo teclado)…"><button class="primario">Lançar</button></form>
    <form class="voz-manual">
      <label class="campo"><span>Categoria</span><select name="categoria" required><option value="" selected disabled>Escolha…</option>${E.categorias.map(c => `<option>${c}</option>`).join('')}</select></label>
      <label class="campo"><span>Descrição</span><input name="descricao" autocomplete="off" placeholder="ex.: Jantar"></label>
      <label class="campo"><span>Valor (R$)</span><input name="valor" inputmode="decimal" autocomplete="off" placeholder="0,00" required></label>
      <button class="primario">Lançar</button></form>
    <div class="voz-resultado"></div>
    <div class="acoes"><button data-voz="modo">⌨ Digitar</button><span class="esp"></span><button data-voz="fechar">Fechar</button></div></div>`;
  const estado = $('.voz-estado', dlg), ouvido = $('.voz-ouvido', dlg), resultado = $('.voz-resultado', dlg);
  const botao = $('.microfone', dlg), campo = $('[name=frase]', dlg);
  const caixa = $('.voz', dlg), manual = $('.voz-manual', dlg), textoInicial = estado.innerHTML;

  async function lancar(frase) {
    const gastos = Voz.interpretar(frase, motor.doc.custos);
    if (!gastos.length) { estado.textContent = 'Não entendi nenhum gasto. Tente de novo.'; return; }
    if (await registrar(gastos)) { ouvido.textContent = ''; campo.value = ''; }
  }

  async function registrar(gastos) {
    const ids = [];
    try {
      for (const g of gastos) ids.push((await api('salvar', 'custos', alvo.id, { data: h, ...g })).id);
    } catch (e) { estado.textContent = e.message; return false; }
    resultado.insertAdjacentHTML('afterbegin', `<div class="voz-lancados" data-ids="${ids.join(',')}">
      ${gastos.map(g => `<p><b>${moeda(g.valor)}</b> ${esc(g.descricao || '(sem descrição)')}<span>${g.categoria}${g.revisar ? ' · <em>a revisar</em>' : ''}</span></p>`).join('')}
      <div class="linha-botoes"><button data-voz="desfazer">Desfazer</button><button data-voz="editar">Editar</button></div></div>`);
    estado.innerHTML = `${plural(gastos.length, 'gasto lançado', 'gastos lançados')}. Pode ${caixa.classList.contains('manual') ? 'digitar' : 'falar'} o próximo.`;
    recarregar().catch(falha);
    return true;
  }

  /** Alterna entre falar e digitar (lugar barulhento, sem internet…). */
  function trocarModo() {
    const digitando = caixa.classList.toggle('manual');
    $('[data-voz=modo]', dlg).textContent = digitando ? '🎤 Falar' : '⌨ Digitar';
    estado.innerHTML = digitando ? 'Preencha o gasto e toque em Lançar.' : textoInicial;
    reconhecedor?.abort();
    ouvido.textContent = '';
    if (digitando) manual.elements.categoria.focus();
  }

  manual.onsubmit = async ev => {
    ev.preventDefault();
    const f = manual.elements;
    try {
      const valor = lerValor(f.valor.value);
      if (!valor) throw new Error('Informe o valor do gasto.');
      if (await registrar([{ categoria: f.categoria.value, descricao: f.descricao.value.trim(), valor, revisar: 0 }])) {
        manual.reset();
        f.categoria.focus();
      }
    } catch (e) { estado.textContent = e.message; }
  };

  function ouvir() {
    if (reconhecedor) { reconhecedor.stop(); return; }
    const r = reconhecedor = new Rec();
    r.lang = 'pt-BR';
    r.interimResults = true;
    r.maxAlternatives = 1;
    let final = '';
    r.onstart = () => { botao.classList.add('ouvindo'); estado.textContent = 'Ouvindo…'; };
    r.onresult = ev => {
      let parcial = '';
      for (const res of ev.results) (res.isFinal ? (final = res[0].transcript) : (parcial += res[0].transcript));
      ouvido.textContent = final || parcial;
    };
    r.onerror = ev => {
      if (ev.error === 'aborted') return;          // o usuário passou a digitar ou fechou a janela
      estado.innerHTML = {
        'no-speech': 'Não ouvi nada. Toque no microfone e fale de novo.',
        'not-allowed': automatico ? 'Toque no microfone para falar.' : 'O microfone está bloqueado. Libere o microfone para o TripRET nas configurações do navegador.',
        'network': 'Sem internet: toque no campo abaixo e use o <b>microfone do teclado</b>.',
      }[ev.error] || 'Não foi possível ouvir. Use o campo abaixo.';
      if (ev.error === 'network') campo.focus();
    };
    r.onend = () => {
      reconhecedor = null;
      botao.classList.remove('ouvindo');
      automatico = false;
      if (final.trim()) lancar(final);
      else if (estado.textContent === 'Ouvindo…') estado.textContent = 'Não ouvi nada. Toque no microfone e fale de novo.';
    };
    try { r.start(); } catch { reconhecedor = null; }
  }

  $('.voz-texto', dlg).onsubmit = ev => { ev.preventDefault(); if (campo.value.trim()) lancar(campo.value); };
  dlg.onclick = async ev => {
    const acao = ev.target.closest('[data-voz]')?.dataset.voz;
    if (acao === 'ouvir') ouvir();
    if (acao === 'modo') trocarModo();
    if (acao === 'fechar') dlg.close();
    const bloco = ev.target.closest('.voz-lancados');
    if (acao === 'desfazer' && bloco) {
      for (const id of bloco.dataset.ids.split(',')) await api('excluir', 'custos', +id).catch(falha);
      bloco.innerHTML = '<p class="sub">Lançamento desfeito.</p>';
      recarregar().catch(falha);
    }
    if (acao === 'editar') {
      dlg.close();
      E.pagina = 'custos';
      await recarregar(alvo.id);
    }
  };
  dlg.addEventListener('close', () => { reconhecedor?.abort(); reconhecedor = null; dlg.onclick = null; dlg.className = ''; }, { once: true });
  dlg.showModal();
  if (semRede || !Rec) campo.focus();
  else if (automatico) ouvir();
}

// ------------------------------------------------------------------ sincronização e cópia de segurança
const quando = iso => {
  if (!iso) return 'nunca';
  const d = new Date(iso), agora = new Date();
  const hora = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  return d.toDateString() === agora.toDateString() ? `hoje às ${hora}` : `${p2(d.getDate())}/${p2(d.getMonth() + 1)} às ${hora}`;
};

function textoSync(st) {
  if (!st.configurado) return 'Só neste aparelho';
  if (!st.conectado) return 'Não conectado ao Google Drive';
  const linha2 = `<small>Última sincronização: ${quando(st.ultima)}</small>`;
  if (st.sincronizando) return `Sincronizando…${linha2}`;
  if (st.erro) return `Falha ao sincronizar${linha2}`;
  if (st.pendente && !st.online) return `Sem internet · alterações guardadas${linha2}`;
  if (st.pendente && st.precisaToque) return `Toque para enviar as alterações${linha2}`;
  if (st.pendente) return `Alterações a enviar${linha2}`;
  return `Sincronizado${linha2}`;
}
const classeSync = st => (!st.configurado || !st.conectado ? 'desligado' : st.sincronizando ? 'indo' : st.erro ? 'erro'
  : st.pendente ? 'pendente' : 'ok');

async function sincronizarAgora() {
  try {
    if (!navigator.onLine) return avisar('Sem internet. As alterações ficam guardadas e sobem quando a conexão voltar.');
    await Sync.sincronizar({ interativo: true });
    const st = Sync.situacao();
    if (st.erro) avisar(st.erro); else avisar('Sincronizado com o Google Drive.', true);
    if (E.pagina === 'ajustes') desenhar();
  } catch (e) { falha(e); }
}

async function desconectar() {
  if (!await confirmar(`<h3>Desconectar este aparelho do Google Drive?</h3>
    <p>Os dados continuam aqui e no Drive. As próximas alterações deste aparelho não sobem até você conectar de novo.</p>`, 'Desconectar')) return;
  await Sync.desconectar();
  desenhar();
}

/** Quando o Drive e este aparelho mudaram ao mesmo tempo: o usuário escolhe qual versão fica. */
function escolherVersao({ local, remoto, primeira }) {
  const resumo = d => `${plural(d.viagens.length, 'viagem', 'viagens')}, alterada ${d.alterado_em ? quando(d.alterado_em) : '—'}${d.alterado_por ? ` no ${esc(d.alterado_por)}` : ''}`;
  return new Promise(ok => {
    const dlg = $('#confirma');
    dlg.innerHTML = `<h3>${primeira ? 'Já existem dados do TripRET no seu Drive' : 'Os dados mudaram em dois lugares'}</h3>
      <p>${primeira ? 'Este aparelho também tem dados. Qual versão o TripRET deve usar?'
        : 'Este aparelho tem alterações que ainda não subiram, e o Drive recebeu alterações de outro aparelho. Qual versão manter? A outra será descartada.'}</p>
      <div class="escolha-versao">
        <button data-r="local"><b>Este aparelho</b><span>${resumo(local)}</span></button>
        <button data-r="remoto"><b>Google Drive</b><span>${resumo(remoto)}</span></button></div>`;
    dlg.onclick = ev => { const b = ev.target.closest('[data-r]'); if (b) { dlg.close(); ok(b.dataset.r); } };
    dlg.oncancel = ev => ev.preventDefault();
    dlg.showModal();
  });
}

/** Baixa um arquivo com o documento e todas as imagens (para guardar ou levar a outro lugar). */
async function exportarCopia() {
  avisar('Preparando a cópia…', true);
  const imagens = {};
  for (const k of await Armazem.imagens.chaves()) if (!k.endsWith(':mini')) imagens[k] = await Armazem.imagens.ler(k);
  const copia = { tripret_copia: 1, gerada_em: new Date().toISOString(), doc: motor.doc, imagens };
  baixarArquivo(new Blob([JSON.stringify(copia)], { type: 'application/json' }), `TripRET_copia_${hoje()}.json`);
  avisar('Cópia salva em Downloads.', true);
}

/** Traz uma cópia (deste app ou exportada do TripRET antigo). Substitui os dados deste aparelho. */
async function importarCopia(arquivo) {
  let copia;
  try { copia = JSON.parse(await arquivo.text()); } catch { throw new Error('Este arquivo não é uma cópia do TripRET.'); }
  if (!copia?.tripret_copia || !copia.doc?.viagens) throw new Error('Este arquivo não é uma cópia do TripRET.');
  const n = copia.doc.viagens.length, fotos = copia.doc.fotos?.length || 0;
  if (!await confirmar(`<h3>Importar ${plural(n, 'viagem', 'viagens')} e ${plural(fotos, 'foto', 'fotos')}?</h3>
    <p>${motor.doc.viagens.length ? '<b>Os dados atuais deste aparelho serão substituídos.</b> ' : ''}Depois, na próxima sincronização, a cópia sobe para o Google Drive.</p>`, 'Importar')) return;
  avisar('Importando…', true);
  for (const k of await Armazem.imagens.chaves()) await Armazem.imagens.apagar(k);
  for (const [k, v] of Object.entries(copia.imagens || {})) {
    await Armazem.imagens.gravar(k, v);
    await Armazem.imagens.gravar(`${k}:mini`, await miniaturaDe(v));
  }
  // Nada da cópia está no Drive desta conta ainda: as imagens sobem de novo.
  for (const f of copia.doc.fotos || []) f.drive_id = '';
  for (const v of copia.doc.viagens) v.capa_drive_id = '';
  copia.doc.lixo_drive = [];
  motor.trocarDocumento(copia.doc);
  await motor._gravar();
  E.capas = {}; E.minis = {};
  await recarregar();
  aplicarTema(E.config.tema || 'claro');
  avisar(`${plural(n, 'viagem importada', 'viagens importadas')}.`, true);
}

// ------------------------------------------------------------------ navegação e carga
const PAGINAS = { inicio: paginaInicio, plano: paginaPlano, notas: paginaNotas, custos: paginaCustos, bagagem: paginaBagagem, diario: paginaDiario, ajustes: paginaAjustes };

function desenhar() {
  const tem = !!E.d;
  aplicarCores();
  desenharCapaLateral();
  limparGraficos();
  pararDitado();
  $('#vazio').classList.toggle('oculto', tem);
  $('.bloco-viagem').classList.toggle('oculto', !tem);
  $('nav').classList.toggle('oculto', !tem);
  $('#viagem').innerHTML = E.viagens.map(v => `<option value="${v.id}" ${tem && v.id === E.d.viagem.id ? 'selected' : ''}>${esc(v.nome)}</option>`).join('');
  for (const p of Object.keys(PAGINAS)) {
    $(`#pag-${p}`).classList.toggle('oculto', !tem || E.pagina !== p);
    $(`nav [data-pagina="${p}"]`).classList.toggle('ativo', E.pagina === p);
  }
  if (tem) PAGINAS[E.pagina]();
  $('#titulo-movel').textContent = tem ? E.d.viagem.nome : '';
  if (tem && E.focoGrupo) {                       // grupo recém-criado: já pronto para receber itens
    $(`#pag-bagagem [data-grupo="${E.focoGrupo}"] [data-mala-nova]`)?.focus();
    E.focoGrupo = null;
  }
}

async function recarregar(viagemId) {
  const ini = await api('iniciar');
  Object.assign(E, { viagens: ini.viagens, categorias: ini.categorias, simples: ini.categorias_simples, tipos: ini.tipos_hospedagem, config: ini.config });
  try { E.painel = JSON.parse(ini.config.painel); } catch { E.painel = [...PAINEL_PADRAO]; }
  // Cartões criados depois que o usuário já tinha escolhido os seus: entram ligados uma vez (dá para desligar em Configurações).
  for (const novo of ['comparativo']) {
    if (ini.config.painel && !E.painel.includes(novo) && !(ini.config.painel_novos || '').split(',').includes(novo)) {
      E.painel.push(novo);
      configurar('painel', JSON.stringify(E.painel));
      configurar('painel_novos', [...(ini.config.painel_novos || '').split(',').filter(Boolean), novo].join(','));
    }
  }
  const querido = viagemId ?? E.d?.viagem.id ?? +ini.config.ultima_viagem;
  const alvo = E.viagens.find(v => v.id === querido) || E.viagens[0];
  if (alvo?.id !== E.d?.viagem.id) { E.minis = {}; E.diaDiario = null; E.segNota = 0; }
  E.d = alvo ? await api('abrir_viagem', alvo.id) : null;
  desenhar();
  carregarCapas();
}

function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  $('#tema').textContent = tema === 'escuro' ? 'Tema claro' : 'Tema escuro';
}

document.addEventListener('click', ev => {
  const alvo = ev.target.closest('[data-editar], [data-novo], [data-acao], [data-pagina], [data-ir], [data-visao], [data-evolucao], [data-diario], [data-nota], [data-foto], [data-mala-excluir]');
  if (!alvo || alvo.closest('dialog')) return;
  const d = alvo.dataset;
  if (d.editar) { const [t, id] = d.editar.split(':'); editarItem(t, id); }
  else if (d.novo) { const [t, data, extra] = d.novo.split(':'); editarItem(t, null, data, extra); }
  else if (d.pagina) { document.body.classList.remove('menu-aberto'); Promise.resolve(salvarTexto(true)).then(() => { E.pagina = d.pagina; desenhar(); scrollTo(0, 0); }); }
  else if (d.nota) { Promise.resolve(salvarTexto(true)).then(() => { E.segNota = +d.nota; desenhar(); }); }
  else if (d.ir) { E.pagina = 'plano'; E.irPara = d.ir; desenhar(); }
  else if (d.visao) { configurar('gastos_visao', d.visao); desenhar(); }
  else if (d.evolucao) { configurar('evolucao', d.evolucao); desenhar(); }
  else if (d.diario) { Promise.resolve(salvarTexto(true)).then(() => { E.diaDiario = d.diario; desenhar(); }); }
  else if (d.foto) abrirFoto(+d.foto);
  else if (d.acao === 'datas') alterarDatas();
  else if (d.acao === 'capa') dialogoCapa();
  else if ('malaExcluir' in d) api('excluir', 'bagagem', +alvo.closest('li').dataset.id).then(() => recarregar()).catch(falha);
  else if (d.acao === 'imprimir') window.print();
  else if (d.acao === 'mala-todos') {
    const atual = viajanteAtual(), todos = E.d.bagagem.filter(x => (x.viajante_id || 0) === atual).every(x => x.feito);
    api('marcar_bagagem', E.d.viagem.id, !todos, null, atual).then(() => recarregar()).catch(falha);
  }
  else if (d.acao === 'grupo-todos') {
    const g = +alvo.closest('[data-grupo]').dataset.grupo;
    const atual = viajanteAtual();
    const todos = E.d.bagagem.filter(x => grupoDe(x) === g && (x.viajante_id || 0) === atual).every(x => x.feito);
    api('marcar_bagagem', E.d.viagem.id, !todos, g, atual).then(() => recarregar()).catch(falha);
  }
  else if (d.acao === 'grupo-novo') novoGrupoBagagem();
  else if (d.acao === 'viajante-renomear') renomearViajante();
  else if (d.acao === 'viajante-excluir') excluirViajante().catch(falha);
  else if (d.acao === 'grupo-excluir') excluirGrupoBagagem(+alvo.closest('[data-grupo]').dataset.grupo).catch(falha);
  else if (d.acao === 'ditar') alternarDitado(alvo);
  else if (d.acao === 'fotos') $('#arquivo-fotos').click();
  else if (d.acao === 'relatorio') gerarRelatorio().catch(falha);
  else if (d.acao === 'sincronizar' || d.acao === 'conectar') sincronizarAgora();
  else if (d.acao === 'desconectar') desconectar().catch(falha);
  else if (d.acao === 'exportar') exportarCopia().catch(falha);
  else if (d.acao === 'importar') $('#arquivo-copia').click();
  else if (d.acao === 'menu') document.body.classList.toggle('menu-aberto');
  else if (d.acao === 'fase-todos' || d.acao === 'fase-nenhum') {
    const ids = PAINEL.filter(p => p.fase === d.fase && !p.fixo).map(p => p.id);
    E.painel = E.painel.filter(id => !ids.includes(id)).concat(d.acao === 'fase-todos' ? ids : []);
    configurar('painel', JSON.stringify(E.painel));
    desenhar();
  }
  else if (d.acao === 'saldo-agrupar') { configurar('saldo_agrupar', E.config.saldo_agrupar === '1' ? '0' : '1'); desenhar(); }
  else if (d.acao === 'painel-padrao') { E.painel = [...PAINEL_PADRAO]; configurar('painel', JSON.stringify(E.painel)); desenhar(); }
  else if (d.acao === 'adicionar-custo') gravarCusto(alvo.closest('tr'));
  else if (d.acao === 'voz') abrirVoz();
  else if (d.acao === 'revisado') {
    const c = E.d.custos.find(x => x.id === +alvo.closest('tr').dataset.id);
    api('salvar', 'custos', E.d.viagem.id, { ...c, revisar: 0 }).then(() => recarregar()).catch(falha);
  }
  else if (d.acao === 'excluir-custo') api('excluir', 'custos', +alvo.closest('tr').dataset.id).then(() => recarregar()).catch(falha);
});

document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.dataset.status) {
    const dia = t.dataset.diaStatus, st = (E.d.status_dias[dia] ??= {});
    st[t.dataset.status] = t.checked ? 1 : 0;
    const bloco = t.closest('.bloco');
    bloco.classList.remove('st-planejado', 'st-reservado');
    if (classeStatus(st)) bloco.classList.add(classeStatus(st));
    api('marcar_dia', E.d.viagem.id, dia, t.dataset.status, t.checked).catch(e => { falha(e); recarregar(); });
  } else if (t.dataset.obs) {
    api('salvar_observacao', E.d.viagem.id, t.dataset.obs, t.value)
      .then(() => { E.d.observacoes[t.dataset.obs] = t.value; }).catch(falha);
  } else if (t.dataset.comb) {
    const campo = n => $(`[data-comb="${n}"]`).value;
    try {
      const consumo = lerValor(campo('consumo')), preco = lerValor(campo('preco')), margem = lerValor(campo('margem'));
      api('salvar_combustivel', E.d.viagem.id, consumo, preco, margem).then(() => recarregar()).catch(falha);
    } catch (e) { avisar(e.message); }
  } else if ('malaCheck' in t.dataset) {
    const li = t.closest('li'), id = +li.dataset.id, item = E.d.bagagem.find(x => x.id === id);
    li.classList.toggle('feito', t.checked);
    api('salvar', 'bagagem', E.d.viagem.id, { ...item, feito: t.checked, id }).then(() => recarregar()).catch(falha);
  } else if (t.id === 'viajante-sel') {
    if (t.value === 'novo') { novoViajante(); desenhar(); }   // a lista volta ao Viajante atual
    else { E.viajanteSel[E.d.viagem.id] = +t.value; desenhar(); }
  } else if (t.id === 'copiar-de' && t.value) {
    api('copiar_bagagem', E.d.viagem.id, +t.value)
      .then(r => { avisar(`${plural(r.copiados, 'item copiado', 'itens copiados')}.`, true); return recarregar(); }).catch(falha);
  } else if ('grupoNome' in t.dataset) {
    const id = +t.closest('[data-grupo]').dataset.grupo, g = E.d.bagagem_grupos.find(x => x.id === id);
    if (!t.value.trim()) { t.value = g.nome; return; }
    api('salvar', 'bagagem_grupos', E.d.viagem.id, { ...g, nome: t.value, id }).then(() => recarregar()).catch(falha);
  } else if ('malaTexto' in t.dataset && !t.closest('li').classList.contains('nova')) {
    gravarBagagem(t.closest('li'));
  } else if (t.id === 'evol-segmentos') {
    configurar('evolucao_segmentos', t.checked ? '1' : '0');
    desenhar();
  } else if (t.dataset.painel) {
    E.painel = PAINEL.filter(p => !p.fixo && $(`[data-painel="${p.id}"]`).checked).map(p => p.id);
    configurar('painel', JSON.stringify(E.painel));
  } else if (t.id === 'arquivo-capa') {
    const arq = t.files[0];
    t.value = '';
    if (arq) trocarCapa(arq);
  } else if (t.name === 'cores') {
    configurar('cores', t.value);
    desenhar();
  } else if (t.id === 'arquivo-fotos') {
    const arquivos = [...t.files];
    t.value = '';
    if (arquivos.length) adicionarFotos(arquivos).catch(falha);
  } else if (t.id === 'diario-texto' || t.id === 'nota-texto') {
    salvarTexto(true);
  } else if (t.closest('#pag-custos tr') && t.closest('tr').dataset.id !== 'novo') {
    gravarCusto(t.closest('tr'));
  }
});

document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target.dataset?.grupoNome !== undefined) {
    ev.preventDefault();
    $('[data-mala-nova]', ev.target.closest('[data-grupo]')).focus();   // o "change" grava o novo nome
    return;
  }
  const input = ev.target.closest?.('#pag-bagagem .mala-texto');
  if (!input) return;
  const li = input.closest('li');
  if (ev.key === 'Enter') { ev.preventDefault(); gravarBagagem(li, { avancar: true }); }
  else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
    const viz = ev.key === 'ArrowDown' ? li.nextElementSibling : li.previousElementSibling;
    if (viz) { ev.preventDefault(); $('.mala-texto', viz).focus(); }
  }
});

document.addEventListener('input', ev => { if (['diario-texto', 'nota-texto'].includes(ev.target.id)) salvarTexto(); });

document.addEventListener('keydown', ev => {
  if (E.pagina !== 'custos' || !E.d || $('dialog[open]')) return;
  const maisCtrl = ev.ctrlKey && (ev.key === '+' || ev.key === '=' || ev.code === 'NumpadAdd');
  const enter = ev.key === 'Enter' && ev.target.closest?.('#pag-custos tr.novo');
  if (maisCtrl || enter) { ev.preventDefault(); gravarCusto($('#pag-custos tr.novo')); }
});

$('#viagem').onchange = ev => recarregar(+ev.target.value).catch(falha);
$('#arquivo-copia').onchange = ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) importarCopia(f).catch(falha); };
$('#vazio-conectar').onclick = () => sincronizarAgora();
$('#vazio-importar').onclick = () => $('#arquivo-copia').click();
$('#nova-viagem').onclick = $('#primeira-viagem').onclick = novaViagem;
$('#renomear-viagem').onclick = renomearViagem;
$('#excluir-viagem').onclick = () => excluirViagem().catch(falha);
$('#tema').onclick = () => {
  const tema = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
  aplicarTema(tema);
  configurar('tema', tema);
  desenhar();
};

recarregar().then(() => {
  aplicarTema(E.config.tema || 'claro');
  desenhar();
  Sync.ouvir(st => {
    for (const el of document.querySelectorAll('[data-sync-texto]')) el.innerHTML = textoSync(st);
    $('#sync').className = classeSync(st);
    $('#vazio-conectar').classList.toggle('oculto', !st.configurado || st.conectado);
  });
  Sync.iniciar({
    doc: () => motor.doc,
    gravarDoc: async doc => { await Armazem.gravarDoc(doc); avisarJanelas(); },
    trocar: async doc => {
      motor.trocarDocumento(doc);
      await Armazem.gravarDoc(doc);
      avisarJanelas();
      E.capas = {}; E.minis = {};
      await recarregar();
      aplicarTema(E.config.tema || 'claro');
    },
    conflito: escolherVersao,
  });
}).catch(falha);

if (new URLSearchParams(location.search).has('voz')) {
  history.replaceState(null, '', location.pathname);
  pronto.then(() => setTimeout(() => abrirVoz({ automatico: true }), 300));
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
