'use strict';
/*
 * Sincronização com o Google Drive (arquivo inteiro).
 *
 * No Drive: pasta "TripRET" na raiz, com
 *   TripRET.json                    todos os dados (o mesmo documento do aparelho)
 *   Fotos/<viagem>/<dia>_<id>.jpg   fotos do Diário, enviadas uma vez só
 *   Capas/<viagem>.jpg              capa de cada viagem
 *
 * Quando sincroniza: ao abrir o app, ao voltar a internet, ao voltar para o app, alguns segundos
 * depois de cada alteração e pelo botão Sincronizar. Se o arquivo do Drive mudou desde a última
 * sincronização E este aparelho tem alterações não enviadas, pergunta qual versão manter.
 */
const Sync = (() => {
  const ESCOPO = 'https://www.googleapis.com/auth/drive.file';
  const API = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
  const PASTA = 'application/vnd.google-apps.folder';
  const clienteId = () => (window.TRIPRET_CONFIG?.googleClientId || '').trim();

  let est = {};                 // estado persistido: {conectado, fileId, versao, pendente, ultima, mudancas, pastas, erro}
  let ganchos;                  // {doc(), trocar(doc), gravarDoc(doc), conflito(info) → 'local'|'remoto', mudou()}
  let token = null, expira = 0, cliente = null, gisCarregando = null;
  let rodando = null, relogio = null, renovouNaSessao = false;
  const ouvintes = new Set();

  const avisar = () => ouvintes.forEach(f => f(situacao()));
  const canal = 'BroadcastChannel' in window ? new BroadcastChannel('tripret') : null;
  const persistir = async () => { await Armazem.gravarSync(est); canal?.postMessage({ tipo: 'sync' }); };
  const online = () => navigator.onLine !== false;

  function situacao() {
    return {
      configurado: !!clienteId(), conectado: !!est.conectado, pendente: !!est.pendente, online: online(),
      ultima: est.ultima || null, sincronizando: !!rodando, erro: est.erro || '', precisaToque: !!est.conectado && !tokenValido(),
    };
  }

  // ---------------------------------------------------------------- login (Google Identity Services)
  function carregarGis() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    gisCarregando ??= new Promise((ok, erro) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = ok;
      s.onerror = () => { gisCarregando = null; erro(new Error('Sem acesso ao Google.')); };
      document.head.appendChild(s);
    });
    return gisCarregando;
  }
  const tokenValido = () => token && Date.now() < expira - 60_000;

  /**
   * Pede o token de acesso. O Google abre uma janelinha (que some sozinha depois do primeiro consentimento),
   * e o navegador só deixa abri-la num toque do usuário: por isso, fora de um toque, só usa o token que já tem.
   */
  function pedirToken(interativo) {
    if (tokenValido()) return Promise.resolve(token);
    if (!interativo || !window.google?.accounts?.oauth2) return Promise.reject(Object.assign(new Error('toque'), { toque: true }));
    return new Promise((ok, erro) => {
      cliente ??= google.accounts.oauth2.initTokenClient({ client_id: clienteId(), scope: ESCOPO, callback: () => {} });
      cliente.callback = r => {
        if (r.error || !r.access_token) return erro(new Error('O Google não autorizou o acesso ao Drive.'));
        token = r.access_token;
        expira = Date.now() + (Number(r.expires_in) || 3600) * 1000;
        ok(token);
      };
      cliente.error_callback = e => erro(new Error(e?.type === 'popup_closed' ? 'Login cancelado.' : 'Não foi possível abrir o login do Google.'));
      cliente.requestAccessToken({ prompt: est.conectado ? '' : 'consent' });
    });
  }

  // ---------------------------------------------------------------- Drive
  async function drive(url, opcoes = {}) {
    const r = await fetch(url, { ...opcoes, headers: { Authorization: `Bearer ${token}`, ...(opcoes.headers || {}) } });
    if (r.status === 401) { token = null; throw Object.assign(new Error('toque'), { toque: true }); }
    if (!r.ok) {
      const corpo = await r.text().catch(() => '');
      throw Object.assign(new Error(`Google Drive respondeu ${r.status}. ${corpo.slice(0, 200)}`), { status: r.status });
    }
    return r;
  }
  const json = async (url, opcoes) => (await drive(url, opcoes)).json();
  const aspas = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const nomeArquivo = s => String(s).replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Viagem';

  async function acharOuCriarPasta(nome, pai) {
    const q = `name = '${aspas(nome)}' and mimeType = '${PASTA}' and '${pai}' in parents and trashed = false`;
    const r = await json(`${API}?q=${encodeURIComponent(q)}&fields=files(id)&spaces=drive`);
    if (r.files?.length) return r.files[0].id;
    return (await json(API + '?fields=id', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome, mimeType: PASTA, parents: [pai] }),
    })).id;
  }
  async function pastaValida(id) {
    if (!id) return false;
    try { const r = await json(`${API}/${id}?fields=trashed`); return !r.trashed; } catch (e) { if (e.toque) throw e; return false; }
  }
  async function pastas() {
    est.pastas ??= { viagens: {}, capas: '' };
    if (!await pastaValida(est.pastas.raiz)) est.pastas = { raiz: await acharOuCriarPasta('TripRET', 'root'), viagens: {} };
    return est.pastas;
  }
  async function pastaDe(tipo, viagem) {
    const p = await pastas();
    if (tipo === 'capas') {
      if (!await pastaValida(p.capas)) p.capas = await acharOuCriarPasta('Capas', p.raiz);
      return p.capas;
    }
    if (!await pastaValida(p.fotos)) p.fotos = await acharOuCriarPasta('Fotos', p.raiz);
    if (!await pastaValida(p.viagens[viagem.id])) p.viagens[viagem.id] = await acharOuCriarPasta(nomeArquivo(viagem.nome), p.fotos);
    return p.viagens[viagem.id];
  }

  async function enviar({ id, nome, pai, conteudo, tipo }) {
    const campos = 'id,version,md5Checksum,modifiedTime';
    if (id) {
      return json(`${UPLOAD}/${id}?uploadType=media&fields=${campos}`, { method: 'PATCH', headers: { 'Content-Type': tipo }, body: conteudo });
    }
    const corpo = new FormData();
    corpo.append('metadata', new Blob([JSON.stringify({ name: nome, parents: [pai] })], { type: 'application/json' }));
    corpo.append('file', conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo }));
    return json(`${UPLOAD}?uploadType=multipart&fields=${campos}`, { method: 'POST', body: corpo });
  }
  const blobDe = dataUrl => fetch(dataUrl).then(r => r.blob());

  /** Envia as fotos e capas que ainda não estão no Drive e apaga as que saíram do app. Muda o documento. */
  async function enviarImagens(doc) {
    for (const f of doc.fotos.filter(x => !x.drive_id)) {
      const img = await Armazem.imagens.ler(`foto:${f.id}`);
      const v = doc.viagens.find(x => x.id === f.viagem_id);
      if (!img || !v) continue;
      const r = await enviar({ nome: `${f.data}_${f.id}.jpg`, pai: await pastaDe('fotos', v), conteudo: await blobDe(img), tipo: 'image/jpeg' });
      f.drive_id = r.id;
    }
    for (const v of doc.viagens.filter(x => x.tem_capa && !x.capa_drive_id)) {
      const img = await Armazem.imagens.ler(`capa:${v.id}`);
      if (!img) continue;
      const r = await enviar({ nome: `${nomeArquivo(v.nome)}.jpg`, pai: await pastaDe('capas'), conteudo: await blobDe(img), tipo: 'image/jpeg' });
      v.capa_drive_id = r.id;
      Armazem.local.gravar(`capa_rev:${v.id}`, v.capa_rev || 0);
    }
    for (const id of [...(doc.lixo_drive || [])]) {
      try { await drive(`${API}/${id}`, { method: 'DELETE' }); } catch (e) { if (e.toque) throw e; if (e.status !== 404) continue; }
      doc.lixo_drive = doc.lixo_drive.filter(x => x !== id);
    }
  }

  async function arquivoDados() {
    const p = await pastas();
    if (est.fileId) {
      try {
        const r = await json(`${API}/${est.fileId}?fields=id,version,md5Checksum,modifiedTime,trashed`);
        if (!r.trashed) return r;
      } catch (e) { if (e.toque) throw e; }
    }
    const q = `name = 'TripRET.json' and '${p.raiz}' in parents and trashed = false`;
    const r = await json(`${API}?q=${encodeURIComponent(q)}&fields=files(id,version,md5Checksum,modifiedTime)&orderBy=modifiedTime desc&spaces=drive`);
    return r.files?.[0] || null;
  }

  // ---------------------------------------------------------------- o ciclo
  /**
   * O arquivo do Drive mudou desde a última sincronização deste aparelho?
   * Compara a impressão digital do conteúdo (MD5): o número de versão do Drive também sobe
   * por processos internos do Google, sem ninguém alterar nada.
   */
  function mudouNoDrive(remoto) {
    if (!remoto) return false;
    if (est.md5) return remoto.md5Checksum !== est.md5;
    return remoto.version !== est.versao;          // sincronizações feitas antes desta correção
  }

  async function ciclo() {
    const remoto = await arquivoDados();
    let doc = ganchos.doc();
    if (remoto && est.md5 === undefined && remoto.version === est.versao) est.md5 = remoto.md5Checksum;
    if (mudouNoDrive(remoto)) {
      // O Drive mudou desde a última vez (outro aparelho enviou).
      const deles = await (await drive(`${API}/${remoto.id}?alt=media`)).json();
      let usar = 'remoto';
      if (est.pendente && est.fileId) usar = await ganchos.conflito({ local: doc, remoto: deles });
      else if (est.pendente && !est.fileId && doc.viagens.length) usar = await ganchos.conflito({ local: doc, remoto: deles, primeira: true });
      if (usar === 'remoto') {
        await ganchos.trocar(deles);
        Object.assign(est, { fileId: remoto.id, versao: remoto.version, md5: remoto.md5Checksum, pendente: false });
        return;
      }
    }
    if (!est.pendente && remoto) { est.fileId = remoto.id; return; }
    const marca = est.mudancas || 0;
    doc = ganchos.doc();
    await enviarImagens(doc);
    await ganchos.gravarDoc(doc);
    const conteudo = JSON.stringify(doc);
    const r = await enviar({ id: remoto?.id, nome: 'TripRET.json', pai: (await pastas()).raiz, conteudo, tipo: 'application/json' });
    Object.assign(est, { fileId: r.id, versao: r.version, md5: r.md5Checksum });
    if ((est.mudancas || 0) === marca) est.pendente = false;   // alterações feitas durante o envio continuam pendentes
  }

  // Várias janelas do TripRET abertas (aba do navegador + app instalado) não sincronizam ao mesmo tempo.
  const umaJanelaPorVez = f => (navigator.locks ? navigator.locks.request('tripret-sync', f) : f());

  /** Sincroniza agora. Sem `interativo`, não abre login: se faltar o token, só avisa que precisa de um toque. */
  async function sincronizar({ interativo = false } = {}) {
    if (!clienteId() || (!est.conectado && !interativo)) return avisar();
    if (rodando) return rodando;
    if (!online()) { est.erro = ''; return avisar(); }
    rodando = (async () => {
      avisar();
      try {
        if (interativo) await carregarGis();
        else carregarGis().catch(() => {});
        await pedirToken(interativo);
        if (!est.conectado) { est.conectado = true; await persistir(); }
        await umaJanelaPorVez(async () => {
          est = { ...est, ...(await Armazem.lerSync()), conectado: true };
          await ciclo();
        });
        est.ultima = new Date().toISOString();
        est.erro = '';
      } catch (e) {
        est.erro = e.toque ? '' : (online() ? e.message : '');
        if (interativo && !e.toque) throw e;
      } finally {
        await persistir();
        rodando = null;
        avisar();
      }
    })();
    return rodando;
  }

  return {
    async iniciar(g) {
      ganchos = g;
      est = await Armazem.lerSync();
      canal?.addEventListener('message', async ev => {
        if (ev.data?.tipo !== 'sync' || rodando) return;
        est = await Armazem.lerSync();
        avisar();
        // Alteração feita em outra janela sem login válido: esta, que tem, envia por ela.
        if (est.pendente && tokenValido()) { clearTimeout(relogio); relogio = setTimeout(() => sincronizar(), 4000); }
      });
      addEventListener('online', () => sincronizar());
      addEventListener('offline', avisar);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar(); });
      // Sem token, o primeiro toque na tela já renova o acesso (a janelinha do Google abre e fecha sozinha).
      document.addEventListener('pointerup', () => {
        if (est.conectado && !tokenValido() && online() && !rodando && window.google?.accounts?.oauth2 && (est.pendente || !renovouNaSessao)) {
          renovouNaSessao = true;
          sincronizar({ interativo: true }).catch(() => {});
        }
      }, { capture: true });
      if (clienteId() && est.conectado) carregarGis().catch(() => {});
      avisar();
      setTimeout(() => sincronizar(), 800);
    },
    /** Chamado a cada alteração dos dados. */
    async alterado() {
      est = { ...est, ...(await Armazem.lerSync()) };   // outra janela pode ter sincronizado agora há pouco
      est.pendente = true;
      est.mudancas = (est.mudancas || 0) + 1;
      await persistir();
      avisar();
      clearTimeout(relogio);
      relogio = setTimeout(() => sincronizar(), 4000);
    },
    sincronizar,
    /** Baixa uma imagem do Drive como data URL (para fotos e capas enviadas por outro aparelho). */
    async baixarImagem(id) {
      if (!online() || !est.conectado) throw new Error('offline');
      await pedirToken(false);
      const blob = await (await drive(`${API}/${id}?alt=media`)).blob();
      return new Promise((ok, erro) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = erro; l.readAsDataURL(blob); });
    },
    async desconectar() {
      if (token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token, () => {});
      token = null;
      Object.assign(est, { conectado: false, erro: '' });
      await persistir();
      avisar();
    },
    situacao,
    ouvir(f) { ouvintes.add(f); f(situacao()); },
  };
})();
