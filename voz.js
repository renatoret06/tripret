'use strict';
/*
 * Gasto por voz: transforma uma frase falada ("Jantar, duzentos e vinte reais e Uber trinta e cinco reais")
 * em lançamentos de Gasto efetivo [{categoria, descricao, valor, revisar}].
 *
 * Regras (pensadas para não errar em silêncio):
 * - Valor: número com "reais"/"real"/"R$", ou "N e M centavos", ou o último número da frase.
 * - Vários gastos numa frase só quando houver dois ou mais valores com "reais"/"R$": cada gasto
 *   é o trecho que termina num valor. Sem essa certeza, vira um gasto só.
 * - Categoria: dita no começo ("Lazer, cerveja…"), senão pelas palavras da descrição (dicionário
 *   + o que o próprio usuário já lançou). Sem certeza: "Outros" e "a revisar".
 * - Sem valor: lança com 0 e "a revisar". Nada se perde.
 */
const Voz = (() => {
  const sem = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // ---------------------------------------------------------------- números por extenso
  const UNID = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
    dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17,
    dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70,
    oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300,
    quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600,
    setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };

  const classe = n => (n >= 100 ? 3 : n >= 20 ? 2 : 1);   // centena, dezena, unidade/10-19

  /**
   * Troca números por extenso por algarismos, seguindo a gramática dos números:
   * "duzentos e vinte" → 220, "cento e cinquenta e cinco" → 155, "dois mil e trezentos" → 2300.
   * Quando o "e" não forma um número só ("cinco e cinquenta", "quarenta e cinco e noventa"),
   * ficam dois números, que depois viram reais e centavos (5,50 e 45,90).
   */
  function algarismos(texto) {
    const p = texto.split(/(\s+)/);                 // palavras nas posições pares, espaços nas ímpares
    const out = [];
    let i = 0;
    const num = k => (k < p.length ? sem(p[k]) : '');
    while (i < p.length) {
      if (!(num(i) in UNID) && num(i) !== 'mil') { out.push(p[i]); i++; continue; }
      let milhares = 0, atual = 0, ultimaClasse = 4, j = i, fim = i;
      for (;;) {
        const w = num(j);
        if (w === 'mil') { milhares = (atual || 1) * 1000; atual = 0; ultimaClasse = 4; fim = j; }
        else if (w in UNID && classe(UNID[w]) < ultimaClasse) { atual += UNID[w]; ultimaClasse = classe(UNID[w]); fim = j; }
        else break;
        // continua com "e <número>" (ou "mil" logo em seguida) só se ainda formar o mesmo número
        if (num(j + 2) === 'mil') { j += 2; continue; }
        const seguinte = num(j + 4);
        if (num(j + 2) === 'e' && ((seguinte in UNID && classe(UNID[seguinte]) < ultimaClasse) || (ultimaClasse === 4 && seguinte in UNID))) { j += 4; continue; }
        break;
      }
      out.push(String(milhares + atual));
      i = fim + 1;
    }
    // "45 e 90 reais" / "45 e 90" no fim → 45,90 (jeito comum de falar centavos)
    return out.join('')
      .replace(/\b(\d+)\s+e\s+(\d{2})\b(?=\s*(?:reais|real)\b)/gi, '$1,$2')
      .replace(/\b(\d+)\s+e\s+(\d{2})\s*$/i, '$1,$2');
  }

  // ---------------------------------------------------------------- valores em dinheiro
  const MOEDA = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(\s*(?:reais|real|conto|contos|pila|pilas)\b)?(?:\s+e\s+(\d{1,2})\s*centavos?\b)?/gi;

  function valores(texto) {
    const achados = [];
    for (const m of texto.matchAll(MOEDA)) {
      const inteiro = Number(m[1].replace(/\./g, ''));
      let cent = m[2] ? Number(m[2].padEnd(2, '0')) : m[4] ? Number(m[4]) : 0;
      const explicito = /r\$/i.test(m[0]) || !!m[3] || !!m[4];
      achados.push({ inicio: m.index, fim: m.index + m[0].length, valor: Math.round((inteiro + cent / 100) * 100) / 100, explicito });
    }
    return achados;
  }

  // ---------------------------------------------------------------- categorias
  const DICIONARIO = {
    'Alimentação': 'jantar janta almoco almocar cafe lanche padaria restaurante pizza hamburguer sorvete acai comida refeicao marmita feira mercado supermercado acougue peixaria agua refrigerante',
    'Combustível': 'gasolina combustivel posto abastecer abastecimento etanol alcool diesel tanque',
    'Hospedagem': 'pousada hotel hostel camping diaria airbnb chale hospedagem',
    'Passeios': 'ingresso trilha passeio escuna barco museu parque tour guia mergulho cachoeira mirante entrada',
    'Deslocamentos': 'uber taxi 99 pedagio balsa onibus passagem metro trem estacionamento ferry transfer aviao voo',
    'Lazer': 'cerveja chopp chope bar barzinho drink drinks caipirinha balada show cinema festa vinho',
    'Compras': 'lembranca lembrancinha souvenir presente farmacia remedio roupa loja artesanato compra',
  };
  const NOMES = { hospedagem: 'Hospedagem', passeio: 'Passeios', passeios: 'Passeios', deslocamento: 'Deslocamentos',
    deslocamentos: 'Deslocamentos', combustivel: 'Combustível', alimentacao: 'Alimentação', lazer: 'Lazer',
    compra: 'Compras', compras: 'Compras', outros: 'Outros', outro: 'Outros' };
  const VAZIAS = new Set('de da do das dos no na nos nas em um uma o a os as e com para pra por pro ao foi paguei gastei gasto valor reais real'.split(' '));
  const singular = w => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w);
  const palavras = t => sem(t).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !VAZIAS.has(w)).map(singular);

  /** Vocabulário aprendido com os gastos já lançados: palavra → {categoria: vezes}. */
  function aprender(custos) {
    const mapa = {};
    for (const c of custos) {
      if (c.revisar || !c.descricao) continue;
      for (const w of palavras(c.descricao)) { mapa[w] ??= {}; mapa[w][c.categoria] = (mapa[w][c.categoria] || 0) + 1; }
    }
    return mapa;
  }

  function categoriaDe(descricao, aprendido) {
    const pontos = {};
    for (const w of palavras(descricao)) {
      for (const [cat, n] of Object.entries(aprendido[w] || {})) pontos[cat] = (pontos[cat] || 0) + 2 * n;   // o que o usuário já fez vale mais
      for (const [cat, lista] of Object.entries(DICIONARIO)) if (lista.split(' ').includes(w)) pontos[cat] = (pontos[cat] || 0) + 1;
    }
    const ordem = Object.entries(pontos).sort((a, b) => b[1] - a[1]);
    if (!ordem.length || (ordem[1] && ordem[1][1] === ordem[0][1])) return null;   // nenhuma pista, ou empate
    return ordem[0][0];
  }

  // ---------------------------------------------------------------- frase → gastos
  const LIGA = /^[\s,.;:–—-]*(?:e|mais|depois|tambem|também|outro|outra)?[\s,.;:–—-]*/i;
  const limpa = t => t.replace(/^[\s,.;:–—-]+|[\s,.;:–—-]+$/g, '').replace(/\s{2,}/g, ' ');
  const maiuscula = t => (t ? t[0].toUpperCase() + t.slice(1) : t);

  function umGasto(trecho, valor, aprendido) {
    let desc = limpa(trecho.replace(LIGA, ''));
    let categoria = null;
    const prim = sem(desc.split(/[\s,.;:–—-]+/)[0] || '');
    if (NOMES[prim]) { categoria = NOMES[prim]; desc = limpa(desc.slice(desc.split(/[\s,.;:–—-]+/)[0].length)); }
    categoria ??= categoriaDe(desc, aprendido);
    return {
      categoria: categoria || 'Outros', descricao: maiuscula(desc), valor: valor || 0,
      revisar: categoria && valor ? 0 : 1,
    };
  }

  function interpretar(frase, custos = []) {
    const aprendido = aprender(custos);
    const texto = algarismos(String(frase || '').trim());
    if (!texto) return [];
    const vs = valores(texto);
    const explicitos = vs.filter(v => v.explicito);
    if (explicitos.length >= 2) {
      // vários gastos: cada um é o trecho que termina num valor com "reais"/"R$"
      const gastos = [];
      let de = 0;
      for (const v of explicitos) { gastos.push(umGasto(texto.slice(de, v.inicio), v.valor, aprendido)); de = v.fim; }
      const sobra = limpa(texto.slice(de).replace(LIGA, ''));
      if (sobra) {                                              // último gasto dito sem "reais": usa o último número dele
        const u = valores(sobra).pop();
        gastos.push(umGasto(u ? sobra.slice(0, u.inicio) + ' ' + sobra.slice(u.fim) : sobra, u?.valor, aprendido));
      }
      return gastos.filter(g => g.descricao || g.valor);
    }
    const v = explicitos[0] || vs[vs.length - 1];
    const descricao = v ? texto.slice(0, v.inicio) + ' ' + texto.slice(v.fim) : texto;
    return [umGasto(descricao, v?.valor, aprendido)];
  }

  return { interpretar, algarismos, valores };
})();
if (typeof module !== 'undefined') module.exports = Voz;
