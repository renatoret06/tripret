'use strict';
/* Relatório de uma Viagem: uma página HTML única, com as fotos embutidas (antes em nucleo/relatorio.py). */

const REL = (() => {
  const SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const COR_PLANEJADO = '#8a97a8', COR_EFETIVO = '#0f8a7a';
  const escape = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const moeda = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sinal = v => (v > 0.004 ? '+ ' : v < -0.004 ? '− ' : '');
  const data = s => new Date(s + 'T00:00:00Z');
  const longa = s => { const d = data(s); return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const curta = s => `${s.slice(8)}/${s.slice(5, 7)}`;
  const diasDe = (a, b) => { const r = []; for (let d = data(a); d <= data(b); d.setUTCDate(d.getUTCDate() + 1)) r.push(d.toISOString().slice(0, 10)); return r; };
  const soma = l => l.reduce((a, b) => a + b, 0);

  /** {dia: {categoria: valor}}; a Hospedagem é repartida igualmente pelas noites da estadia. */
  function planejadoPorDia(d) {
    const mapa = {};
    const somar = (dia, cat, valor) => { if (valor) { mapa[dia] ??= {}; mapa[dia][cat] = (mapa[dia][cat] || 0) + valor; } };
    for (const x of d.deslocamentos) somar(x.antecipado ? ANTES : x.data, 'Deslocamentos', x.valor);
    for (const x of d.passeios) somar(x.antecipado ? ANTES : x.data, 'Passeios', x.valor);
    for (const x of d.itens) somar(x.data, x.categoria, x.valor);
    for (const x of d.hospedagens) {
      if (x.antecipado) { somar(ANTES, 'Hospedagem', x.valor); continue; }
      const noites = diasDe(x.checkin, x.checkout).slice(0, -1);
      for (const n of noites) somar(n, 'Hospedagem', x.valor / noites.length);
    }
    return mapa;
  }

  function serie(d) {
    const v = d.viagem, plano = planejadoPorDia(d), efetivo = {};
    for (const c of d.custos) {
      const k = c.data < v.inicio ? 'Antes' : c.data > v.fim ? 'Depois' : c.data;
      efetivo[k] = (efetivo[k] || 0) + c.valor;
    }
    const pontos = diasDe(v.inicio, v.fim).map(x => [curta(x), soma(Object.values(plano[x] || {})), efetivo[x] || 0]);
    const pAntes = soma(Object.values(plano[ANTES] || {}));
    if (pAntes || efetivo.Antes) pontos.unshift(['Antes', pAntes, efetivo.Antes || 0]);
    if (efetivo.Depois) pontos.push(['Depois', 0, efetivo.Depois]);
    return pontos;
  }

  function grafico(pontos) {
    const [L, A, ME, MD, MT, MB] = [900, 300, 70, 20, 16, 34];
    let p = 0, e = 0;
    const acum = pontos.map(([r, vp, ve]) => [r, p += vp, e += ve]);
    const topo = Math.max(1, ...acum.map(a => Math.max(a[1], a[2])));
    const passo = (L - ME - MD) / Math.max(1, acum.length - 1);
    const x = i => ME + i * passo, y = val => MT + (A - MT - MB) * (1 - val / topo);
    const linha = (idx, cor) => `<polyline fill="none" stroke="${cor}" stroke-width="3" stroke-linejoin="round" points="${
      acum.map((a, i) => `${x(i).toFixed(1)},${y(a[idx]).toFixed(1)}`).join(' ')}"/>`
      + acum.map((a, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(a[idx]).toFixed(1)}" r="3.5" fill="${cor}"/>`).join('');
    const grade = [0, .25, .5, .75, 1].map(f => `<line x1="${ME}" x2="${L - MD}" y1="${y(topo * f).toFixed(1)}" y2="${y(topo * f).toFixed(1)}" stroke="#e2e6ec"/>`
      + `<text x="${ME - 8}" y="${(y(topo * f) + 4).toFixed(1)}" text-anchor="end">${moeda(topo * f).slice(3, -3)}</text>`).join('');
    const salto = Math.max(1, Math.floor(acum.length / 12));
    const eixo = acum.map((a, i) => (i % salto === 0 ? `<text x="${x(i).toFixed(1)}" y="${A - 10}" text-anchor="middle">${escape(a[0])}</text>` : '')).join('');
    return `<svg viewBox="0 0 ${L} ${A}" class="grafico" font-size="11" fill="#677385">${grade}${eixo}${linha(1, COR_PLANEJADO)}${linha(2, COR_EFETIVO)}</svg>`
      + `<p class="legenda"><i style="background:${COR_PLANEJADO}"></i>Planejado acumulado <i style="background:${COR_EFETIVO}"></i>Efetivo acumulado</p>`;
  }

  const lista = (titulo, linhas) => (linhas.length ? `<h4>${titulo}</h4><ul>${linhas.map(l => `<li>${l}</li>`).join('')}</ul>` : '');
  function item(nome, valor = 0, extra = '', reservado = null) {
    const p = [`<b>${escape(nome)}</b>`];
    if (extra) p.push(`<span class="sub">${escape(extra)}</span>`);
    if (reservado !== null) p.push(reservado ? '<span class="selo ok">reservado</span>' : '<span class="selo">não reservado</span>');
    if (valor) p.push(`<span class="v">${moeda(valor)}</span>`);
    return p.join(' ');
  }

  return function gerar(d, fotos) {
    const v = d.viagem, CATS = CATEGORIAS;
    const todos = diasDe(v.inicio, v.fim), planoDia = planejadoPorDia(d);
    const planoCat = Object.fromEntries(CATS.map(c => [c, soma(Object.values(planoDia).map(p => p[c] || 0))]));
    const efetCat = Object.fromEntries(CATS.map(c => [c, soma(d.custos.filter(x => x.categoria === c).map(x => x.valor))]));
    const planejado = soma(Object.values(planoCat)), efetivo = soma(Object.values(efetCat));
    const noites = todos.slice(0, -1);
    const reservadas = noites.filter(n => d.hospedagens.some(h => h.reservado && h.checkin <= n && n < h.checkout)).length;
    const dif = efetivo - planejado;
    const maior = Math.max(1, ...Object.values(planoCat), ...Object.values(efetCat));

    const cartoes = [
      ['Duração', `${todos.length} dias`, `${noites.length} noites`],
      ['Gasto planejado', moeda(planejado), 'soma do planejamento'],
      ['Gasto efetivo', moeda(efetivo), planejado ? `${Math.round(efetivo / planejado * 100)}% do planejado` : ''],
      ['Diferença', moeda(Math.abs(dif)), dif > 0 ? 'acima do planejado' : dif < 0 ? 'abaixo do planejado' : 'igual ao planejado'],
      ['Hospedagem reservada', `${reservadas}/${noites.length}`, 'noites'],
      ['Média por dia', moeda(efetivo / todos.length), 'gasto efetivo'],
    ].map(([t, b, s]) => `<div class="cartao"><small>${t}</small><b>${b}</b><span>${s}</span></div>`).join('');

    const linhasCat = CATS.map(c => `<tr><td>${c}</td><td class="n">${moeda(planoCat[c])}</td><td class="n">${moeda(efetCat[c])}</td>`
      + `<td class="n ${efetCat[c] > planoCat[c] ? 'mais' : 'menos'}">${sinal(efetCat[c] - planoCat[c])}${moeda(Math.abs(efetCat[c] - planoCat[c]))}</td>`
      + `<td class="barras"><i style="width:${(planoCat[c] / maior * 100).toFixed(1)}%;background:${COR_PLANEJADO}"></i>`
      + `<i style="width:${(efetCat[c] / maior * 100).toFixed(1)}%;background:${COR_EFETIVO}"></i></td></tr>`).join('');

    // No dia, o item pago antes aparece sem o valor, que está no bloco "Antes".
    const noDia = x => (x.antecipado ? 0 : x.valor), pagoAntes = x => (x.antecipado ? 'Pago antes da viagem. ' : '');
    function blocoAntes() {
      const pagos = l => l.filter(x => x.antecipado);
      const desl = pagos(d.deslocamentos).map(x => item(x.meio, x.valor, `${curta(x.data)}. ${x.comentario}`.trim(), !!x.reservado));
      const hosp = pagos(d.hospedagens).map(x => item(x.nome || x.tipo, x.valor, `${x.tipo}, ${curta(x.checkin)} a ${curta(x.checkout)}. ${x.comentario}`.trim(), !!x.reservado));
      const pas = pagos(d.passeios).map(x => item(x.titulo, x.valor, `${curta(x.data)}. ${x.comentario}`.trim(), !!x.reservado));
      const itens = d.itens.filter(x => x.data === ANTES).map(x => item(`${x.categoria}: ${x.descricao}`, x.valor, x.comentario));
      const obs = d.observacoes[ANTES] || '';
      if (!desl.length && !hosp.length && !pas.length && !itens.length && !obs) return '';
      return `<section class="dia"><header><h3>Planejado antes da viagem</h3></header>`
        + `<p class="totais">Planejado: <b>${moeda(soma(Object.values(planoDia[ANTES] || {})))}</b> · Efetivo: <b>${moeda(soma(d.custos.filter(x => x.data < v.inicio).map(x => x.valor)))}</b></p>`
        + lista('Deslocamentos', desl) + lista('Hospedagem', hosp) + lista('Passeios', pas) + lista('Outros itens planejados', itens)
        + (obs ? `<h4>Observações</h4><p class="pre">${escape(obs)}</p>` : '') + '</section>';
    }

    function blocoDia(dia, ordem) {
      const chips = d.segmentos.filter(s => s.inicio <= dia && dia <= s.fim)
        .map(s => `<span class="seg" style="background:${escape(s.cor)};color:${textoSobre(s.cor)}">${escape(s.nome)}</span>`).join('');
      const desl = d.deslocamentos.filter(x => x.data === dia).map(x => item(x.meio, noDia(x), pagoAntes(x) + x.comentario, !!x.reservado));
      const hosp = d.hospedagens.filter(x => x.checkin <= dia && dia < x.checkout)
        .map(x => item(x.nome || x.tipo, 0, `${x.tipo}, ${curta(x.checkin)} a ${curta(x.checkout)}. ${pagoAntes(x)}${x.comentario}`.trim(), !!x.reservado));
      const pas = d.passeios.filter(x => x.data === dia).map(x => item(
        (x.hora_inicio ? `${x.hora_inicio}${x.hora_fim ? '–' + x.hora_fim : ''} ` : '') + x.titulo, noDia(x), pagoAntes(x) + x.comentario, !!x.reservado));
      const itens = d.itens.filter(x => x.data === dia).map(x => item(`${x.categoria}: ${x.descricao}`, x.valor, x.comentario));
      const gastos = d.custos.filter(x => x.data === dia);
      const listaGastos = gastos.map(x => item(x.descricao ? `${x.categoria}: ${x.descricao}` : x.categoria, x.valor));
      const obs = d.observacoes[dia] || '', texto = d.diario[dia] || '';
      const imgs = d.fotos.filter(f => f.data === dia && fotos[f.id]).map(f => `<img src="${fotos[f.id]}" alt="Foto de ${curta(dia)}">`).join('');
      const totalP = soma(Object.values(planoDia[dia] || {})), totalE = soma(gastos.map(x => x.valor));
      const w = (data(dia).getUTCDay() + 6) % 7;
      return `<section class="dia"><header><h3>${curta(dia)} · ${SEMANA[w]}</h3>${chips}${ordem ? `<span class="ordem">Dia ${ordem}</span>` : ''}</header>`
        + `<p class="totais">Planejado: <b>${moeda(totalP)}</b> · Efetivo: <b>${moeda(totalE)}</b></p>`
        + (texto ? `<div class="diario"><h4>Diário</h4><p>${escape(texto)}</p></div>` : '')
        + (imgs ? `<div class="fotos">${imgs}</div>` : '')
        + '<div class="colunas"><div>' + lista('Deslocamentos', desl) + lista('Hospedagem', hosp) + lista('Passeios', pas)
        + lista('Outros itens planejados', itens) + (obs ? `<h4>Observações</h4><p class="pre">${escape(obs)}</p>` : '')
        + '</div><div>' + lista('Gastos efetivos', listaGastos) + '</div></div></section>';
    }

    const fora = [...new Set([...d.custos.map(x => x.data), ...Object.keys(d.diario), ...d.fotos.map(f => f.data)])].sort();
    const antes = blocoAntes() + fora.filter(x => x < v.inicio).map(x => blocoDia(x)).join('');
    const depois = fora.filter(x => x > v.fim).map(x => blocoDia(x)).join('');
    const eventos = lista('', d.eventos.map(e => `${curta(e.data)} · ${escape(e.titulo)}`));
    const segmentos = d.segmentos.map(s => `<span class="seg" style="background:${escape(s.cor)};color:${textoSobre(s.cor)}">${escape(s.nome)} · ${curta(s.inicio)} a ${curta(s.fim)}</span>`).join('');
    const notas = [['0', 'Geral'], ...d.segmentos.map(s => [String(s.id), s.nome])]
      .filter(([k]) => d.notas[k]).map(([k, nome]) => `<h4>${escape(nome)}</h4><p class="pre">${escape(d.notas[k])}</p>`).join('');
    const agora = new Date();
    const quando = `${String(agora.getDate()).padStart(2, '0')}/${String(agora.getMonth() + 1).padStart(2, '0')}/${agora.getFullYear()} às ${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;

    return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(v.nome)} – Relatório TripRET</title>
<style>
body { font: 15px/1.5 "Segoe UI", system-ui, sans-serif; color: #1c2430; background: #f5f6f8; margin: 0; }
main { max-width: 980px; margin: 0 auto; padding: 32px 20px 60px; }
h1 { font-size: 34px; margin: 0; letter-spacing: -.02em; } h2 { margin: 36px 0 12px; font-size: 21px; }
h3 { margin: 0; font-size: 18px; } h4 { margin: 14px 0 4px; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: #677385; }
.sub, .legenda { color: #677385; } ul { margin: 0; padding-left: 18px; } li { margin: 3px 0; }
.seg { display: inline-block; color: #fff; font-size: 12.5px; font-weight: 600; border-radius: 11px; padding: 1px 10px; margin: 4px 4px 0 0; }
.cartoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-top: 20px; }
.cartao, .dia, .painel { background: #fff; border: 1px solid #e2e6ec; border-radius: 14px; padding: 14px 16px; }
.painel { overflow-x: auto; }
.cartao small { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #677385; }
.cartao b { display: block; font-size: 22px; } .cartao span { font-size: 12.5px; color: #677385; }
table { width: 100%; border-collapse: collapse; } th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #e2e6ec; }
th { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #677385; }
.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; } .mais { color: #c0392b; } .menos { color: #1f9d61; }
tfoot td { font-weight: 700; border-bottom: none; }
.barras { width: 30%; } .barras i { display: block; height: 7px; border-radius: 4px; margin: 2px 0; min-width: 1px; }
.grafico { width: 100%; height: auto; } .legenda i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin: 0 5px 0 12px; vertical-align: -1px; }
.dia { margin-bottom: 14px; break-inside: avoid; } .dia header { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dia header .seg { margin-top: 0; } .ordem { margin-left: auto; color: #677385; font-size: 13px; }
.totais { margin: 4px 0 0; color: #677385; font-size: 13.5px; } .totais b { color: #1c2430; }
.colunas { display: grid; grid-template-columns: 1fr 1fr; gap: 0 24px; }
.v { float: right; font-variant-numeric: tabular-nums; } .selo { font-size: 11px; background: #eef1f5; color: #677385; border-radius: 9px; padding: 0 7px; }
.selo.ok { background: rgba(31,157,97,.15); color: #1f9d61; }
.diario p, .pre { white-space: pre-wrap; margin: 0; } .diario { background: #f5f6f8; border-radius: 10px; padding: 2px 14px 12px; margin-top: 10px; }
.fotos { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 8px; margin-top: 10px; }
.fotos img { width: 100%; border-radius: 10px; display: block; }
footer { margin-top: 40px; color: #677385; font-size: 12.5px; text-align: center; }
@media (max-width: 700px) { .colunas { grid-template-columns: 1fr; } .barras { display: none; } }
@media print { body { background: #fff; } }
</style></head><body><main>
<p class="sub">Relatório de viagem</p>
<h1>${escape(v.nome)}</h1>
<p class="sub">${longa(v.inicio)} a ${longa(v.fim)}</p>
<div>${segmentos}</div>
<div class="cartoes">${cartoes}</div>
<h2>Planejado × efetivo por categoria</h2>
<div class="painel"><table>
<thead><tr><th>Categoria</th><th class="n">Planejado</th><th class="n">Efetivo</th><th class="n">Diferença</th><th class="barras"></th></tr></thead>
<tbody>${linhasCat}</tbody>
<tfoot><tr><td>Total</td><td class="n">${moeda(planejado)}</td><td class="n">${moeda(efetivo)}</td>
<td class="n ${dif > 0 ? 'mais' : 'menos'}">${sinal(dif)}${moeda(Math.abs(dif))}</td><td class="barras"></td></tr></tfoot>
</table></div>
<h2>Evolução dos gastos</h2>
<div class="painel">${grafico(serie(d))}</div>
${notas ? `<h2>Notas de planejamento</h2><div class="painel">${notas}</div>` : ''}
${d.eventos.length ? `<h2>Eventos</h2><div class="painel">${eventos}</div>` : ''}
${antes ? `<h2>Antes da viagem</h2>${antes}` : ''}
<h2>Dia a dia</h2>
${todos.map((x, i) => blocoDia(x, i + 1)).join('')}
${depois ? `<h2>Depois da viagem</h2>${depois}` : ''}
<footer>Gerado pelo TripRET em ${quando}</footer>
</main></body></html>`;
  };
})();
const montarRelatorio = REL;
