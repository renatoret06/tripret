'use strict';
/*
 * Motor do TripRET: as regras de dados (antes em nucleo/banco.py), agora no próprio aparelho.
 * Todos os dados ficam num único documento JSON (o mesmo que vai para o Google Drive);
 * as fotos ficam à parte, no armazém de imagens (IndexedDB) e em arquivos próprios no Drive.
 */

// Da mais para a menos importante: é a ordem de exibição em todo o app (escolha do usuário).
const CATEGORIAS = ['Hospedagem', 'Passeios', 'Deslocamentos', 'Combustível', 'Alimentação', 'Lazer', 'Compras', 'Outros'];
// Categorias planejadas como Item planejado (as demais têm tabela própria).
const CATEGORIAS_SIMPLES = CATEGORIAS.filter(c => !['Hospedagem', 'Passeios', 'Deslocamentos'].includes(c));
const TIPOS_HOSPEDAGEM = ['Hotel', 'Camping', 'Casa de amigos'];
// No lugar da data: o que é do bloco "Antes" do Planejamento, sem dia definido.
const ANTES = 'antes';

// Colunas graváveis de cada tabela de itens de uma Viagem.
// antecipado: pago antes da viagem; o item fica nos seus dias, mas o valor conta no bloco "Antes".
const TABELAS = {
  segmentos: ['nome', 'cor', 'inicio', 'fim'],
  eventos: ['data', 'titulo'],
  deslocamentos: ['data', 'meio', 'comentario', 'valor', 'reservado', 'antecipado'],
  hospedagens: ['tipo', 'nome', 'checkin', 'checkout', 'comentario', 'valor', 'reservado', 'antecipado'],
  passeios: ['data', 'hora_inicio', 'hora_fim', 'titulo', 'comentario', 'valor', 'reservado', 'antecipado'],
  itens: ['data', 'categoria', 'descricao', 'comentario', 'valor', 'km'],
  custos: ['data', 'categoria', 'descricao', 'valor', 'revisar'],   // revisar: lançado por voz sem certeza
  bagagem: ['texto', 'feito', 'ordem', 'grupo_id', 'viajante_id'],
  bagagem_grupos: ['nome', 'ordem', 'viajante_id'],
  viajantes: ['nome', 'ordem'],
};
// Tabelas "por dia" (uma linha por viagem e data) e as demais coleções do documento.
const COLECOES = ['viagens', ...Object.keys(TABELAS), 'fotos', 'diario', 'notas', 'status_dias', 'observacoes'];

const cmp = (...chaves) => (a, b) => {
  for (const k of chaves) {
    const [x, y] = typeof k === 'function' ? [k(a), k(b)] : [a[k], b[k]];
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return 0;
};
const ORDEM = {
  segmentos: cmp('inicio', 'fim', 'id'), eventos: cmp('data', 'id'), deslocamentos: cmp('data', 'id'),
  hospedagens: cmp('checkin', 'id'), passeios: cmp('data', x => (x.hora_inicio === '' ? 1 : 0), 'hora_inicio', 'id'),
  itens: cmp('data', 'id'), custos: cmp('data', 'id'), bagagem: cmp('ordem', 'id'), bagagem_grupos: cmp('ordem', 'id'),
  viajantes: cmp('ordem', 'id'),
};

class ErroValidacao extends Error {}

function _data(valor, campo) {
  const s = String(valor ?? '');
  const d = new Date(s + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(d) || d.toISOString().slice(0, 10) !== s)
    throw new ErroValidacao(`${campo}: data inválida.`);
  return s;
}
function _hora(valor) {
  if (!valor) return '';
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(valor));
  if (!m || +m[1] > 23 || +m[2] > 59) throw new ErroValidacao('Horário inválido.');
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}
function _texto(valor, campo) {
  const t = String(valor ?? '').trim();
  if (campo && !t) throw new ErroValidacao(`${campo}: preenchimento obrigatório.`);
  return t;
}
function _valor(valor) {
  const n = Number(valor || 0);
  if (!Number.isFinite(n)) throw new ErroValidacao('Valor inválido.');
  if (n < 0) throw new ErroValidacao('O valor não pode ser negativo.');
  return Math.round(n * 100) / 100;
}
function _ordem(valor) {
  const n = Number(valor || 0);
  if (!Number.isFinite(n)) throw new ErroValidacao('Posição inválida.');
  return n;
}
const _bool = v => (v && v !== '0' && v !== 'false' ? 1 : 0);
const _id = v => (v === null || v === undefined || v === '' ? null : (Number(v) || null));
const copia = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

function documentoVazio() {
  const d = { formato: 1, seq: {}, config: {}, alterado_em: null, alterado_por: '' };
  for (const c of COLECOES) d[c] = [];
  return d;
}

class Motor {
  /**
   * @param {object} doc       documento com todos os dados
   * @param {object} ganchos   { imagens: {ler, gravar, apagar}, gravado(doc), baixarImagem(driveId), miniatura(dataUrl), local: {ler, gravar} }
   */
  constructor(doc, ganchos) {
    this.g = ganchos;
    this.trocarDocumento(doc);
  }

  trocarDocumento(doc) {
    this.doc = doc || documentoVazio();
    for (const c of COLECOES) this.doc[c] ??= [];
    this.doc.seq ??= {};
    this.doc.config ??= {};
  }

  /** Chamado pela interface no lugar da antiga ponte com o Python. */
  async chamar(metodo, ...args) {
    if (metodo.startsWith('_') || typeof this['api_' + metodo] !== 'function')
      throw new Error(`Função desconhecida: ${metodo}`);
    const r = await this['api_' + metodo](...args);
    return copia(r);
  }

  // ------------------------------------------------------------ infraestrutura
  _novoId(tabela) {
    const maior = Math.max(this.doc.seq[tabela] || 0, ...this.doc[tabela].map(x => x.id || 0));
    this.doc.seq[tabela] = maior + 1;
    return maior + 1;
  }
  async _gravar() {
    this.doc.alterado_em = new Date().toISOString();
    await this.g.gravado(this.doc);
  }
  _viagem(id) {
    const v = this.doc.viagens.find(x => x.id === +id);
    if (!v) throw new ErroValidacao('Viagem não encontrada.');
    return v;
  }
  /** Arquivos do Drive que a próxima sincronização deve apagar. */
  _lixo(...ids) { this.doc.lixo_drive = [...(this.doc.lixo_drive || []), ...ids.filter(Boolean)]; }
  _daViagem(tabela, viagemId) { return this.doc[tabela].filter(x => x.viagem_id === +viagemId); }
  _remover(tabela, pred) { this.doc[tabela] = this.doc[tabela].filter(x => !pred(x)); }

  static _periodo(nome, inicio, fim) {
    [nome, inicio, fim] = [_texto(nome, 'Nome'), _data(inicio, 'Início'), _data(fim, 'Término')];
    if (fim < inicio) throw new ErroValidacao('O término não pode ser antes do início.');
    return [nome, inicio, fim];
  }
  static _diaDaViagem(valor, v, campo = 'Dia') {
    const dia = _data(valor, campo);
    if (!(v.inicio <= dia && dia <= v.fim)) throw new ErroValidacao(`${campo}: precisa estar dentro do período da viagem.`);
    return dia;
  }
  static _diaOuAntes(valor, v) { return valor === ANTES ? ANTES : Motor._diaDaViagem(valor, v); }
  static custoKm(v, km) {
    if (!km || !v.consumo_kml) return 0;
    const margem = 1 + (v.margem_combustivel || 0) / 100;
    return Math.round(km / v.consumo_kml * v.preco_combustivel * margem * 100) / 100;
  }

  // ------------------------------------------------------------ início
  api_iniciar() {
    const viagens = [...this.doc.viagens].sort(cmp(x => -dias(x.inicio), x => -x.id));
    const ultima = this.g.local.ler('ultima_viagem');
    return {
      viagens, config: { ...this.doc.config, ...(ultima ? { ultima_viagem: String(ultima) } : {}) },
      categorias: CATEGORIAS, categorias_simples: CATEGORIAS_SIMPLES, tipos_hospedagem: TIPOS_HOSPEDAGEM,
    };
  }

  // ------------------------------------------------------------ viagens
  async api_criar_viagem(nome, inicio, fim) {
    [nome, inicio, fim] = Motor._periodo(nome, inicio, fim);
    // Uma Viagem nova herda o carro e o preço do combustível da última criada.
    const ultima = [...this.doc.viagens].sort(cmp('id')).pop();
    const v = {
      id: this._novoId('viagens'), nome, inicio, fim,
      consumo_kml: ultima?.consumo_kml || 0, preco_combustivel: ultima?.preco_combustivel || 0,
      margem_combustivel: ultima?.margem_combustivel || 0,
      tem_capa: 0, capa_pos: 50, cor_capa: '', capa_rev: 0, capa_drive_id: '',
    };
    this.doc.viagens.push(v);
    await this._gravar();
    return { id: v.id };
  }

  async api_renomear_viagem(viagemId, nome) {
    this._viagem(viagemId).nome = _texto(nome, 'Nome');
    await this._gravar();
    return true;
  }

  async api_excluir_viagem(viagemId) {
    const id = +viagemId;
    const fotos = this._daViagem('fotos', id);
    this._lixo(...fotos.map(f => f.drive_id), this._viagem(id).capa_drive_id);
    for (const c of COLECOES) this._remover(c, x => (c === 'viagens' ? x.id === id : x.viagem_id === id));
    await this._gravar();
    for (const f of fotos) { await this.g.imagens.apagar(`foto:${f.id}`); await this.g.imagens.apagar(`foto:${f.id}:mini`); }
    await this.g.imagens.apagar(`capa:${id}`); await this.g.imagens.apagar(`capa:${id}:mini`);
    return true;
  }

  api_abrir_viagem(viagemId) {
    const v = this._viagem(viagemId);
    this.g.local.gravar('ultima_viagem', v.id);
    const dados = { viagem: v };
    for (const t of Object.keys(TABELAS)) dados[t] = this._daViagem(t, v.id).sort(ORDEM[t]);
    // Itens com distância têm o custo sempre derivado dos parâmetros atuais da Viagem.
    dados.itens = dados.itens.map(i => (i.km ? { ...i, valor: Motor.custoKm(v, i.km) } : i));
    const porDia = (t, f) => Object.fromEntries(this._daViagem(t, v.id).map(x => [x.data, f(x)]));
    dados.status_dias = porDia('status_dias', x => ({ planejado: x.planejado, reservado: x.reservado }));
    dados.observacoes = porDia('observacoes', x => x.texto);
    dados.diario = porDia('diario', x => x.texto);
    dados.notas = Object.fromEntries(this._daViagem('notas', v.id).map(x => [String(x.segmento_id), x.texto]));
    dados.fotos = this._daViagem('fotos', v.id).sort(cmp('data', 'id')).map(f => ({ id: f.id, data: f.data }));
    return dados;
  }

  // ------------------------------------------------------------ mudança de datas
  api_impacto_datas(viagemId, inicio, fim) {
    [, inicio, fim] = Motor._periodo('x', inicio, fim);
    this._viagem(viagemId);
    return this._impacto(+viagemId, inicio, fim);
  }

  _impacto(vid, inicio, fim) {
    const fora = x => x.data !== ANTES && (x.data < inicio || x.data > fim);
    const imp = {
      apagar: Object.fromEntries(['deslocamentos', 'passeios', 'itens', 'observacoes'].map(t => [t, this._daViagem(t, vid).filter(fora).length])),
      apagar_hospedagens: [], encurtar_hospedagens: [], apagar_segmentos: [], encurtar_segmentos: [],
    };
    for (const h of this._daViagem('hospedagens', vid)) {
      const ci = h.checkin > inicio ? h.checkin : inicio, co = h.checkout < fim ? h.checkout : fim;
      const rotulo = h.nome || h.tipo;
      if (ci >= co) imp.apagar_hospedagens.push({ id: h.id, nome: rotulo });
      else if (ci !== h.checkin || co !== h.checkout) imp.encurtar_hospedagens.push({ id: h.id, nome: rotulo, checkin: ci, checkout: co });
    }
    for (const s of this._daViagem('segmentos', vid)) {
      const si = s.inicio > inicio ? s.inicio : inicio, sf = s.fim < fim ? s.fim : fim;
      if (si > sf) imp.apagar_segmentos.push({ id: s.id, nome: s.nome });
      else if (si !== s.inicio || sf !== s.fim) imp.encurtar_segmentos.push({ id: s.id, nome: s.nome, inicio: si, fim: sf });
    }
    imp.ha_impacto = !!(Object.values(imp.apagar).reduce((a, b) => a + b, 0)
      || Object.keys(imp).some(k => k !== 'apagar' && Array.isArray(imp[k]) && imp[k].length));
    return imp;
  }

  async api_alterar_datas(viagemId, inicio, fim) {
    [, inicio, fim] = Motor._periodo('x', inicio, fim);
    const v = this._viagem(viagemId), vid = v.id;
    const imp = this._impacto(vid, inicio, fim);
    for (const t of ['deslocamentos', 'passeios', 'itens', 'observacoes', 'status_dias'])
      this._remover(t, x => x.viagem_id === vid && x.data !== ANTES && (x.data < inicio || x.data > fim));
    for (const h of imp.apagar_hospedagens) this._remover('hospedagens', x => x.id === h.id);
    for (const h of imp.encurtar_hospedagens) Object.assign(this.doc.hospedagens.find(x => x.id === h.id), { checkin: h.checkin, checkout: h.checkout });
    for (const s of imp.apagar_segmentos) this._excluirSegmento(s.id);
    for (const s of imp.encurtar_segmentos) Object.assign(this.doc.segmentos.find(x => x.id === s.id), { inicio: s.inicio, fim: s.fim });
    Object.assign(v, { inicio, fim });
    await this._gravar();
    return imp;
  }

  // ------------------------------------------------------------ itens
  async api_salvar(tabela, viagemId, registro) {
    if (!TABELAS[tabela]) throw new ErroValidacao('Tipo de item desconhecido.');
    const v = this._viagem(viagemId);
    const limpo = this['_validar_' + tabela](registro || {}, v);
    const linha = Object.fromEntries(TABELAS[tabela].map(c => [c, limpo[c]]));
    let id = _id(registro?.id);
    if (id) {
      const atual = this.doc[tabela].find(x => x.id === id && x.viagem_id === v.id);
      if (atual) Object.assign(atual, linha);
    } else {
      // O primeiro Viajante fica com a bagagem que já estava montada.
      const primeiro = tabela === 'viajantes' && !this._daViagem('viajantes', v.id).length;
      id = this._novoId(tabela);
      this.doc[tabela].push({ id, viagem_id: v.id, ...linha });
      if (primeiro)
        for (const t of ['bagagem_grupos', 'bagagem'])
          for (const x of this._daViagem(t, v.id)) if (!x.viajante_id) x.viajante_id = id;
    }
    await this._gravar();
    return { id };
  }

  async api_excluir(tabela, itemId) {
    if (!TABELAS[tabela]) throw new ErroValidacao('Tipo de item desconhecido.');
    const id = +itemId;
    if (tabela === 'segmentos') this._excluirSegmento(id);
    else {
      if (tabela === 'bagagem_grupos') this._remover('bagagem', x => x.grupo_id === id);   // o grupo leva junto os seus itens
      if (tabela === 'viajantes') {                                                       // o Viajante leva junto toda a sua Bagagem
        this._remover('bagagem', x => x.viajante_id === id);
        this._remover('bagagem_grupos', x => x.viajante_id === id);
      }
      this._remover(tabela, x => x.id === id);
    }
    await this._gravar();
    return true;
  }

  async api_marcar_dia(viagemId, data, campo, valor) {
    if (!['planejado', 'reservado'].includes(campo)) throw new ErroValidacao('Marcação desconhecida.');
    const v = this._viagem(viagemId);
    data = Motor._diaOuAntes(data, v);
    let st = this.doc.status_dias.find(x => x.viagem_id === v.id && x.data === data);
    if (!st) this.doc.status_dias.push(st = { viagem_id: v.id, data, planejado: 0, reservado: 0 });
    st[campo] = _bool(valor);
    if (!st.planejado && !st.reservado) this._remover('status_dias', x => x === st);
    await this._gravar();
    return true;
  }

  _textoDoDia(colecao, vid, chave, valorChave, texto) {
    const linha = this.doc[colecao].find(x => x.viagem_id === vid && x[chave] === valorChave);
    if (!texto) this._remover(colecao, x => x === linha);
    else if (linha) linha.texto = texto;
    else this.doc[colecao].push({ viagem_id: vid, [chave]: valorChave, texto });
  }

  async api_salvar_observacao(viagemId, data, texto) {
    const v = this._viagem(viagemId);
    this._textoDoDia('observacoes', v.id, 'data', Motor._diaOuAntes(data, v), String(texto ?? '').trim());
    await this._gravar();
    return true;
  }

  async api_salvar_combustivel(viagemId, consumo, preco, margem = 0) {
    const v = this._viagem(viagemId);
    Object.assign(v, { consumo_kml: _valor(consumo), preco_combustivel: _valor(preco), margem_combustivel: _valor(margem) });
    await this._gravar();
    return true;
  }

  // ------------------------------------------------------------ validações
  _validar_segmentos(r, v) {
    const inicio = Motor._diaDaViagem(r.inicio, v, 'Início'), fim = Motor._diaDaViagem(r.fim, v, 'Término');
    if (fim < inicio) throw new ErroValidacao('O término do segmento não pode ser antes do início.');
    return { nome: _texto(r.nome, 'Nome'), cor: _texto(r.cor) || '#2f6fde', inicio, fim };
  }
  _validar_eventos(r) { return { data: _data(r.data, 'Data'), titulo: _texto(r.titulo, 'Título') }; }
  _validar_deslocamentos(r, v) {
    return { data: Motor._diaDaViagem(r.data, v), meio: _texto(r.meio, 'Meio'), comentario: _texto(r.comentario),
      valor: _valor(r.valor), reservado: _bool(r.reservado), antecipado: _bool(r.antecipado) };
  }
  _validar_hospedagens(r, v) {
    const checkin = Motor._diaDaViagem(r.checkin, v, 'Check-in'), checkout = Motor._diaDaViagem(r.checkout, v, 'Check-out');
    if (checkout <= checkin) throw new ErroValidacao('O check-out precisa ser depois do check-in.');
    const tipo = _texto(r.tipo);
    if (!TIPOS_HOSPEDAGEM.includes(tipo)) throw new ErroValidacao('Tipo de hospedagem inválido.');
    return { tipo, nome: _texto(r.nome), checkin, checkout, comentario: _texto(r.comentario), valor: _valor(r.valor), reservado: _bool(r.reservado), antecipado: _bool(r.antecipado) };
  }
  _validar_passeios(r, v) {
    const ini = _hora(r.hora_inicio), fim = _hora(r.hora_fim);
    if (fim && !ini) throw new ErroValidacao('Informe o horário de início do passeio.');
    if (ini && fim && fim < ini) throw new ErroValidacao('O horário de término não pode ser antes do início.');
    return { data: Motor._diaDaViagem(r.data, v), hora_inicio: ini, hora_fim: fim, titulo: _texto(r.titulo, 'Passeio'),
      comentario: _texto(r.comentario), valor: _valor(r.valor), reservado: _bool(r.reservado), antecipado: _bool(r.antecipado) };
  }
  _validar_itens(r, v) {
    const categoria = _texto(r.categoria);
    if (!CATEGORIAS_SIMPLES.includes(categoria)) throw new ErroValidacao('Categoria inválida.');
    const km = categoria === 'Combustível' ? _valor(r.km) : 0;
    return { data: Motor._diaOuAntes(r.data, v), categoria, descricao: _texto(r.descricao, 'Descrição'),
      comentario: _texto(r.comentario), valor: km ? Motor.custoKm(v, km) : _valor(r.valor), km };
  }
  _validar_bagagem(r, v) {
    const ordem = _ordem(r.ordem), grupo_id = _id(r.grupo_id);
    let viajante_id = _id(r.viajante_id);
    if (grupo_id) {
      const g = this.doc.bagagem_grupos.find(x => x.id === grupo_id && x.viagem_id === v.id);
      if (!g) throw new ErroValidacao('Grupo não encontrado.');
      viajante_id = g.viajante_id || null;
    } else if (viajante_id && !this.doc.viajantes.some(x => x.id === viajante_id && x.viagem_id === v.id)) {
      throw new ErroValidacao('Viajante não encontrado.');
    }
    return { texto: _texto(r.texto, 'Item'), feito: _bool(r.feito), ordem, grupo_id, viajante_id };
  }
  _validar_bagagem_grupos(r, v) {
    const ordem = _ordem(r.ordem), viajante_id = _id(r.viajante_id);
    if (viajante_id && !this.doc.viajantes.some(x => x.id === viajante_id && x.viagem_id === v.id))
      throw new ErroValidacao('Viajante não encontrado.');
    return { nome: _texto(r.nome, 'Nome do grupo'), ordem, viajante_id };
  }
  _validar_viajantes(r, v) {
    const nome = _texto(r.nome, 'Nome do viajante');
    if (this._daViagem('viajantes', v.id).some(x => x.nome.toLowerCase() === nome.toLowerCase() && x.id !== _id(r.id)))
      throw new ErroValidacao(`Já existe um viajante chamado ${nome} nesta viagem.`);
    return { nome, ordem: _ordem(r.ordem) };
  }
  _validar_custos(r) {
    const categoria = _texto(r.categoria);
    if (!CATEGORIAS.includes(categoria)) throw new ErroValidacao('Categoria inválida.');
    return { data: _data(r.data, 'Dia'), categoria, descricao: _texto(r.descricao), valor: _valor(r.valor), revisar: _bool(r.revisar) };
  }

  // ------------------------------------------------------------ bagagem
  async api_marcar_bagagem(viagemId, feito, grupoId = null, viajanteId = null) {
    const v = this._viagem(viagemId);
    for (const x of this._daViagem('bagagem', v.id)) {
      if ((x.viajante_id || 0) !== (+viajanteId || 0)) continue;
      if (grupoId !== null && grupoId !== undefined && (x.grupo_id || 0) !== +grupoId) continue;
      x.feito = _bool(feito);
    }
    await this._gravar();
    return true;
  }

  /** Acrescenta à Viagem os Viajantes, grupos e itens de Bagagem de outra, todos desmarcados.
   *  Um Viajante ou grupo com o mesmo nome de um já existente recebe o que vier. */
  async api_copiar_bagagem(viagemId, origemId) {
    const vid = this._viagem(viagemId).id, oid = this._viagem(origemId).id;
    const maxOrdem = t => Math.max(0, ...this._daViagem(t, vid).map(x => x.ordem || 0));
    const pessoas = new Map(this._daViagem('viajantes', vid).map(x => [x.nome.trim().toLowerCase(), x.id]));
    const novoViajante = new Map();
    let base = maxOrdem('viajantes');
    this._daViagem('viajantes', oid).sort(ORDEM.viajantes).forEach((p, i) => {
      const chave = p.nome.trim().toLowerCase();
      if (!pessoas.has(chave)) {
        const id = this._novoId('viajantes');
        this.doc.viajantes.push({ id, viagem_id: vid, nome: p.nome, ordem: base + i + 1 });
        pessoas.set(chave, id);
      }
      novoViajante.set(p.id, pessoas.get(chave));
    });
    // Um grupo se junta a outro de mesmo nome e mesmo Viajante.
    const existentes = new Map(this._daViagem('bagagem_grupos', vid).map(g => [`${g.nome.trim().toLowerCase()}|${g.viajante_id || ''}`, g.id]));
    const novoGrupo = new Map();
    base = maxOrdem('bagagem_grupos');
    this._daViagem('bagagem_grupos', oid).sort(ORDEM.bagagem_grupos).forEach((g, i) => {
      const dono = novoViajante.get(g.viajante_id) || null;
      const chave = `${g.nome.trim().toLowerCase()}|${dono || ''}`;
      if (!existentes.has(chave)) {
        const id = this._novoId('bagagem_grupos');
        this.doc.bagagem_grupos.push({ id, viagem_id: vid, nome: g.nome, ordem: base + i + 1, viajante_id: dono });
        existentes.set(chave, id);
      }
      novoGrupo.set(g.id, existentes.get(chave));
    });
    base = maxOrdem('bagagem');
    const itens = this._daViagem('bagagem', oid).sort(ORDEM.bagagem);
    itens.forEach((x, i) => this.doc.bagagem.push({
      id: this._novoId('bagagem'), viagem_id: vid, texto: x.texto, feito: 0, ordem: base + i + 1,
      grupo_id: novoGrupo.get(x.grupo_id) || null, viajante_id: novoViajante.get(x.viajante_id) || null,
    }));
    await this._gravar();
    return { copiados: itens.length };
  }

  // ------------------------------------------------------------ notas de planejamento
  async api_salvar_nota(viagemId, segmentoId, texto) {
    const v = this._viagem(viagemId), sid = +segmentoId || 0;
    if (sid && !this.doc.segmentos.some(s => s.id === sid && s.viagem_id === v.id)) throw new ErroValidacao('Segmento não encontrado.');
    this._textoDoDia('notas', v.id, 'segmento_id', sid, String(texto ?? '').trim());
    await this._gravar();
    return true;
  }

  /** Apaga o Segmento; a nota dele não se perde: vai para o fim da nota geral. */
  _excluirSegmento(id) {
    const seg = this.doc.segmentos.find(s => s.id === id);
    if (!seg) return;
    const nota = this.doc.notas.find(n => n.viagem_id === seg.viagem_id && n.segmento_id === id);
    if (nota) {
      const geral = this.doc.notas.find(n => n.viagem_id === seg.viagem_id && n.segmento_id === 0);
      const junto = [geral?.texto || '', `[${seg.nome}]\n${nota.texto}`].filter(Boolean).join('\n\n');
      this._textoDoDia('notas', seg.viagem_id, 'segmento_id', 0, junto);
      this._remover('notas', n => n === nota);
    }
    this._remover('segmentos', s => s.id === id);
  }

  // ------------------------------------------------------------ diário e fotos
  async api_salvar_diario(viagemId, data, texto) {
    const v = this._viagem(viagemId);
    this._textoDoDia('diario', v.id, 'data', _data(data, 'Dia'), String(texto ?? '').trim());
    await this._gravar();
    return true;
  }

  static _jpeg(dataUrl) {
    if (!String(dataUrl).startsWith('data:image/jpeg') || !String(dataUrl).includes(',')) throw new ErroValidacao('Imagem inválida.');
    return dataUrl;
  }

  async api_adicionar_foto(viagemId, data, dataUrl, dataUrlMini) {
    const v = this._viagem(viagemId);
    data = _data(data, 'Dia');
    const id = this._novoId('fotos');
    await this.g.imagens.gravar(`foto:${id}`, Motor._jpeg(dataUrl));
    await this.g.imagens.gravar(`foto:${id}:mini`, Motor._jpeg(dataUrlMini));
    this.doc.fotos.push({ id, viagem_id: v.id, data, drive_id: '' });
    await this._gravar();
    return { id };
  }

  async api_excluir_foto(fotoId) {
    const id = +fotoId;
    this._lixo(this.doc.fotos.find(f => f.id === id)?.drive_id);
    this._remover('fotos', f => f.id === id);
    await this._gravar();
    await this.g.imagens.apagar(`foto:${id}`);
    await this.g.imagens.apagar(`foto:${id}:mini`);
    return true;
  }

  /** Lê uma imagem do aparelho; se só existir no Drive, baixa e guarda (com a miniatura). */
  async _imagem(chave, driveId, mini) {
    const local = await this.g.imagens.ler(mini ? `${chave}:mini` : chave);
    if (local) return local;
    if (!driveId) return null;
    const grande = (await this.g.imagens.ler(chave)) || await this.g.baixarImagem(driveId).catch(() => null);
    if (!grande) return null;
    await this.g.imagens.gravar(chave, grande);
    const pequena = await this.g.miniatura(grande);
    await this.g.imagens.gravar(`${chave}:mini`, pequena);
    return mini ? pequena : grande;
  }

  async api_miniaturas(viagemId, ids) {
    const r = {};
    for (const id of ids) {
      const f = this.doc.fotos.find(x => x.id === +id);
      r[String(id)] = f ? await this._imagem(`foto:${f.id}`, f.drive_id, true) : null;
    }
    return r;
  }

  async api_obter_foto(viagemId, fotoId) {
    const f = this.doc.fotos.find(x => x.id === +fotoId);
    return f ? this._imagem(`foto:${f.id}`, f.drive_id, false) : null;
  }

  // ------------------------------------------------------------ capa
  async api_salvar_capa(viagemId, dataUrl, dataUrlMini, cor) {
    const v = this._viagem(viagemId);
    cor = String(cor || '');
    if (cor && !/^#[0-9a-fA-F]{6}$/.test(cor)) throw new ErroValidacao('Cor inválida.');
    await this.g.imagens.gravar(`capa:${v.id}`, Motor._jpeg(dataUrl));
    await this.g.imagens.gravar(`capa:${v.id}:mini`, Motor._jpeg(dataUrlMini));
    // A revisão muda a cada troca: os outros aparelhos sabem que precisam baixar a capa nova.
    this._lixo(v.capa_drive_id);
    Object.assign(v, { tem_capa: 1, capa_pos: 50, cor_capa: cor.toLowerCase(), capa_rev: (v.capa_rev || 0) + 1, capa_drive_id: '' });
    await this._gravar();
    return true;
  }

  async api_remover_capa(viagemId) {
    const v = this._viagem(viagemId);
    this._lixo(v.capa_drive_id);
    Object.assign(v, { tem_capa: 0, capa_pos: 50, cor_capa: '', capa_rev: (v.capa_rev || 0) + 1, capa_drive_id: '' });
    await this._gravar();
    await this.g.imagens.apagar(`capa:${v.id}`);
    await this.g.imagens.apagar(`capa:${v.id}:mini`);
    return true;
  }

  async api_posicionar_capa(viagemId, posicao) {
    const n = Number(posicao);
    if (!Number.isFinite(n)) throw new ErroValidacao('Enquadramento inválido.');
    this._viagem(viagemId).capa_pos = Math.min(100, Math.max(0, n));
    await this._gravar();
    return true;
  }

  async api_obter_capa(viagemId, mini = false) {
    const v = this._viagem(viagemId);
    if (!v.tem_capa) return null;
    // A capa local só vale se for da revisão atual (outro aparelho pode tê-la trocado).
    if ((this.g.local.ler(`capa_rev:${v.id}`) ?? -1) !== (v.capa_rev || 0)) {
      if (!v.capa_drive_id) {
        if (await this.g.imagens.ler(`capa:${v.id}`)) this.g.local.gravar(`capa_rev:${v.id}`, v.capa_rev || 0);
      } else {
        await this.g.imagens.apagar(`capa:${v.id}`);
        await this.g.imagens.apagar(`capa:${v.id}:mini`);
      }
    }
    const r = await this._imagem(`capa:${v.id}`, v.capa_drive_id, mini);
    if (r) this.g.local.gravar(`capa_rev:${v.id}`, v.capa_rev || 0);
    return r;
  }

  // ------------------------------------------------------------ relatório e configurações
  async api_gerar_relatorio(viagemId) {
    const d = this.api_abrir_viagem(viagemId);
    const fotos = {};
    for (const f of d.fotos) fotos[f.id] = await this.api_obter_foto(viagemId, f.id);
    return { html: montarRelatorio(d, fotos), nome: d.viagem.nome };
  }

  async api_salvar_config(chave, valor) {
    if (chave === 'ultima_viagem') { this.g.local.gravar('ultima_viagem', +valor); return true; }
    if (this.doc.config[chave] === String(valor)) return true;
    this.doc.config[chave] = String(valor);
    await this._gravar();
    return true;
  }
}

// dias desde 1970 (para ordenar datas ISO em ordem decrescente)
const dias = s => Math.round(new Date(s + 'T00:00:00Z') / 864e5);
