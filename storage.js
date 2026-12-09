/**
 * storage.js — Camada de dados do Help Desk Escolar
 * -------------------------------------------------
 * Isola toda a leitura/escrita em localStorage/sessionStorage.
 * Exposto como window.HelpDeskStorage (script clássico, sem ES modules,
 * para funcionar ao abrir o index.html diretamente do disco).
 *
 * Convenção de segurança:
 *  - Textos são ESCAPADOS (HTML) ao salvar (sanitizeInput).
 *  - Ao exibir, o app usa unsanitizeInput + textContent, nunca innerHTML.
 *    Assim, mesmo que o localStorage seja adulterado manualmente, nada é
 *    interpretado como HTML.
 *
 * Aviso: localStorage roda no navegador do usuário; isto é uma simulação
 * de autenticação/permissões. Em produção, valide tudo em um servidor.
 */
(function (global) {
  'use strict';

  const KEYS = {
    TICKETS: 'helpdesk_tickets',
    SEQ: 'helpdesk_ticket_seq',
    SESSION: 'helpdesk_session'
  };

  const PRIORIDADES = ['Baixa', 'Média', 'Alta'];
  const STATUS = ['Aberto', 'Em Andamento', 'Resolvido'];
  const PERFIS = ['professor', 'gestao'];

  const LIMITES = { solicitante: 120, descricao: 2000 };

  /* ------------------------------------------------------------------ */
  /* Sanitização                                                         */
  /* ------------------------------------------------------------------ */

  /**
   * Remove caracteres de controle, apara espaços e escapa caracteres HTML.
   * Mantém quebras de linha e tabs.
   * @param {*} str Valor de entrada (qualquer tipo).
   * @returns {string} Texto seguro para armazenar.
   */
  function sanitizeInput(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .trim()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Operação inversa de sanitizeInput, usada só para exibir o texto original
   * (sempre via textContent/value) ou preencher o formulário de edição.
   * @param {string} str Texto previamente escapado.
   * @returns {string}
   */
  function unsanitizeInput(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&');
  }

  /* ------------------------------------------------------------------ */
  /* Utilidades internas                                                 */
  /* ------------------------------------------------------------------ */

  function readJSON(storage, key, fallback) {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      console.error('[storage] Falha ao ler "' + key + '":', err);
      return fallback;
    }
  }

  function writeJSON(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error('[storage] Falha ao gravar "' + key + '":', err);
      return false;
    }
  }

  /** Confere se o objeto tem o formato mínimo de um chamado. */
  function isValidTicket(t) {
    return !!t && typeof t === 'object' &&
      typeof t.id === 'string' &&
      typeof t.solicitante === 'string' &&
      typeof t.descricao === 'string' &&
      PRIORIDADES.includes(t.prioridade) &&
      STATUS.includes(t.status) &&
      typeof t.criadoEm === 'string';
  }

  /** Gera o próximo ID sequencial (HD-0001, HD-0002...), sempre único. */
  function nextId(existing) {
    const maxExistente = existing.reduce(function (max, t) {
      const n = parseInt(String(t.id).replace(/\D/g, ''), 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    const seqSalva = parseInt(readJSON(global.localStorage, KEYS.SEQ, 0), 10) || 0;
    const prox = Math.max(maxExistente, seqSalva) + 1;
    writeJSON(global.localStorage, KEYS.SEQ, prox);
    return 'HD-' + String(prox).padStart(4, '0');
  }

  function ok(data) { return Object.assign({ ok: true }, data); }
  function fail(error) { return { ok: false, error: error }; }

  /** Valida descrição e prioridade (valores brutos, antes do escape). */
  function validateFields(data, requireAll) {
    if (requireAll || 'descricao' in data) {
      const d = String(data.descricao || '').trim();
      if (!d) return 'Descreva o problema.';
      if (d.length < 10) return 'A descrição deve ter pelo menos 10 caracteres.';
      if (d.length > LIMITES.descricao) return 'A descrição excede ' + LIMITES.descricao + ' caracteres.';
    }
    if (requireAll || 'prioridade' in data) {
      if (!PRIORIDADES.includes(data.prioridade)) return 'Selecione uma prioridade válida.';
    }
    if ('status' in data && !STATUS.includes(data.status)) return 'Status inválido.';
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Chamados                                                            */
  /* ------------------------------------------------------------------ */

  /**
   * Retorna todos os chamados salvos. Em caso de erro ou dados corrompidos,
   * retorna lista vazia (nunca lança exceção).
   * @returns {Object[]}
   */
  function getTickets() {
    const data = readJSON(global.localStorage, KEYS.TICKETS, []);
    return Array.isArray(data) ? data.filter(isValidTicket) : [];
  }

  /** @param {string} id @returns {Object|null} */
  function getTicketById(id) {
    return getTickets().find(function (t) { return t.id === id; }) || null;
  }

  /** Conta chamados por situação para o painel de acompanhamento. */
  function countTicketsByStatus() {
    const counts = { total: 0, 'Aberto': 0, 'Em Andamento': 0, 'Resolvido': 0 };
    getTickets().forEach(function (ticket) {
      counts.total += 1;
      if (Object.prototype.hasOwnProperty.call(counts, ticket.status)) counts[ticket.status] += 1;
    });
    return counts;
  }

  /** Busca por texto no solicitante e na descrição, sem diferenciar maiúsculas. */
  function searchTickets(term) {
    const query = String(term || '').trim().toLocaleLowerCase('pt-BR');
    if (!query) return getTickets();
    return getTickets().filter(function (ticket) {
      return unsanitizeInput(ticket.solicitante).toLocaleLowerCase('pt-BR').includes(query) ||
        unsanitizeInput(ticket.descricao).toLocaleLowerCase('pt-BR').includes(query);
    });
  }

  /**
   * Valida, sanitiza e adiciona um novo chamado.
   * ID, data de criação e status inicial ("Aberto") são gerados aqui.
   * @param {{solicitante:string, prioridade:string, descricao:string,
   *          criadoPor:string, criadoPorNome?:string}} ticket
   * @returns {{ok:boolean, ticket?:Object, error?:string}}
   */
  function saveTicket(ticket) {
    if (!ticket || typeof ticket !== 'object') return fail('Dados do chamado inválidos.');

    const solicitante = String(ticket.solicitante || '').trim();
    if (!solicitante) return fail('Informe o solicitante ou o local.');
    if (solicitante.length > LIMITES.solicitante) {
      return fail('O campo solicitante/local excede ' + LIMITES.solicitante + ' caracteres.');
    }
    const erro = validateFields(ticket, true);
    if (erro) return fail(erro);
    if (!ticket.criadoPor) return fail('Sessão inválida. Entre novamente.');

    const lista = getTickets();
    const novo = {
      id: nextId(lista),
      solicitante: sanitizeInput(solicitante),
      prioridade: ticket.prioridade,
      descricao: sanitizeInput(ticket.descricao),
      status: 'Aberto',
      criadoEm: new Date().toISOString(),
      atualizadoEm: null,
      criadoPor: sanitizeInput(String(ticket.criadoPor).toLowerCase()),
      criadoPorNome: sanitizeInput(ticket.criadoPorNome || '')
    };

    lista.push(novo);
    if (!writeJSON(global.localStorage, KEYS.TICKETS, lista)) {
      return fail('Não foi possível salvar. O armazenamento do navegador pode estar cheio ou bloqueado.');
    }
    return ok({ ticket: novo });
  }

  /**
   * Atualiza um chamado existente localizando-o pelo id.
   * Só aceita os campos: descricao, prioridade e status.
   * Preserva id, solicitante, criadoEm e criadoPor; registra atualizadoEm.
   * (As regras de permissão por perfil são aplicadas em app.js.)
   * @param {string} id
   * @param {{descricao?:string, prioridade?:string, status?:string}} updatedData
   * @returns {{ok:boolean, ticket?:Object, error?:string}}
   */
  function updateTicket(id, updatedData) {
    if (!updatedData || typeof updatedData !== 'object') return fail('Dados inválidos.');
    const erro = validateFields(updatedData, false);
    if (erro) return fail(erro);

    const lista = getTickets();
    const idx = lista.findIndex(function (t) { return t.id === id; });
    if (idx === -1) return fail('Chamado não encontrado.');

    const atual = lista[idx];
    const atualizado = Object.assign({}, atual);
    if ('descricao' in updatedData) atualizado.descricao = sanitizeInput(updatedData.descricao);
    if ('prioridade' in updatedData) atualizado.prioridade = updatedData.prioridade;
    if ('status' in updatedData) atualizado.status = updatedData.status;
    atualizado.atualizadoEm = new Date().toISOString();

    lista[idx] = atualizado;
    if (!writeJSON(global.localStorage, KEYS.TICKETS, lista)) {
      return fail('Não foi possível salvar as alterações.');
    }
    return ok({ ticket: atualizado });
  }

  /* ------------------------------------------------------------------ */
  /* Sessão (sessionStorage: encerra ao fechar a aba)                    */
  /* ------------------------------------------------------------------ */

  /**
   * Salva a sessão do usuário ativo.
   * @param {{nome:string, email:string, perfil:'professor'|'gestao'}} s
   * @returns {boolean}
   */
  function saveSession(s) {
    if (!s || !PERFIS.includes(s.perfil)) return false;
    return writeJSON(global.sessionStorage, KEYS.SESSION, {
      nome: sanitizeInput(s.nome),
      email: sanitizeInput(String(s.email).toLowerCase()),
      perfil: s.perfil,
      iniciadaEm: new Date().toISOString()
    });
  }

  /** @returns {Object|null} Sessão válida ou null. */
  function getSession() {
    const s = readJSON(global.sessionStorage, KEYS.SESSION, null);
    if (!s || typeof s !== 'object') return null;
    if (!PERFIS.includes(s.perfil) || !s.nome || !s.email) return null;
    return s;
  }

  /** Encerra a sessão ativa. */
  function clearSession() {
    try { global.sessionStorage.removeItem(KEYS.SESSION); } catch (err) { /* ignora */ }
  }

  global.HelpDeskStorage = {
    PRIORIDADES: PRIORIDADES,
    STATUS: STATUS,
    LIMITES: LIMITES,
    sanitizeInput: sanitizeInput,
    unsanitizeInput: unsanitizeInput,
    getTickets: getTickets,
    getTicketById: getTicketById,
    countTicketsByStatus: countTicketsByStatus,
    searchTickets: searchTickets,
    saveTicket: saveTicket,
    updateTicket: updateTicket,
    saveSession: saveSession,
    getSession: getSession,
    clearSession: clearSession
  };
})(window);
