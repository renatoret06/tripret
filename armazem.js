'use strict';
/*
 * Armazém do aparelho (IndexedDB): o documento de dados, as imagens e o estado da sincronização.
 * Preferências só deste aparelho (última viagem aberta, revisão da capa baixada) ficam no localStorage.
 */
const Armazem = (() => {
  let banco;
  function abrir() {
    if (banco) return banco;
    banco = new Promise((ok, erro) => {
      const req = indexedDB.open('tripret', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('kv');          // 'doc' (dados) e 'sync' (estado da sincronização)
        req.result.createObjectStore('imagens');     // 'foto:12', 'foto:12:mini', 'capa:3', 'capa:3:mini' → data URL
      };
      req.onsuccess = () => {
        // Outra janela precisa mudar a estrutura do banco: esta solta a conexão para não travar aquela.
        req.result.onversionchange = () => { req.result.close(); banco = null; };
        ok(req.result);
      };
      req.onerror = () => erro(req.error);
    });
    return banco;
  }
  async function op(loja, modo, f) {
    const db = await abrir();
    return new Promise((ok, erro) => {
      const tx = db.transaction(loja, modo);
      const req = f(tx.objectStore(loja));
      tx.oncomplete = () => ok(req?.result);
      tx.onerror = () => erro(tx.error);
      tx.onabort = () => erro(tx.error || new Error('Sem espaço para guardar os dados neste aparelho.'));
    });
  }
  const ler = (loja, chave) => op(loja, 'readonly', s => s.get(chave));
  const gravar = (loja, chave, valor) => op(loja, 'readwrite', s => s.put(valor, chave));
  const apagar = (loja, chave) => op(loja, 'readwrite', s => s.delete(chave));
  const chaves = loja => op(loja, 'readonly', s => s.getAllKeys());

  const PREFIXO = 'tripret:';
  const local = {
    ler: k => { try { return JSON.parse(localStorage.getItem(PREFIXO + k)); } catch { return null; } },
    gravar: (k, v) => localStorage.setItem(PREFIXO + k, JSON.stringify(v)),
  };

  // Pede ao navegador que não apague os dados do app por falta de espaço.
  navigator.storage?.persist?.().catch(() => {});

  return {
    lerDoc: () => ler('kv', 'doc'),
    gravarDoc: doc => gravar('kv', 'doc', doc),
    lerSync: async () => (await ler('kv', 'sync')) || {},
    gravarSync: s => gravar('kv', 'sync', s),
    imagens: {
      ler: k => ler('imagens', k),
      gravar: (k, v) => gravar('imagens', k, v),
      apagar: k => apagar('imagens', k),
      chaves: () => chaves('imagens'),
    },
    local,
  };
})();

/** Reduz uma imagem (data URL) para a miniatura usada nas listas. */
function miniaturaDe(dataUrl, lado = 480, qualidade = 0.75) {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => {
      const escala = Math.min(1, lado / Math.max(img.width, img.height));
      const tela = document.createElement('canvas');
      tela.width = Math.round(img.width * escala);
      tela.height = Math.round(img.height * escala);
      tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
      ok(tela.toDataURL('image/jpeg', qualidade));
    };
    img.onerror = () => erro(new Error('Imagem inválida.'));
    img.src = dataUrl;
  });
}
