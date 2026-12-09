/**
 * app.js — Lógica da interface do Help Desk Escolar (SPA)
 * --------------------------------------------------------
 * Depende de storage.js (window.HelpDeskStorage).
 *
 * Segurança:
 *  - Nenhum dado é inserido com innerHTML: tudo é montado com
 *    createElement + textContent (prevenção de XSS na renderização).
 *  - Toda ação sensível (editar, mudar status) reconfere a sessão e as
 *    permissões no momento da ação, não só ao desenhar a tela.
 *  - Telas internas só abrem com sessão válida (guarda em showView).
 *
 * Observação: a autenticação é simulada (sem servidor). Em produção,
 * credenciais e permissões devem ser validadas no back-end.
 */
(function () {
  'use strict';

  const S = window.HelpDeskStorage;

  const PERFIL_LABEL = { professor: 'Professor', gestao: 'Gestão Escolar' };
  const PRIORIDADE_RANK = { 'Alta': 3, 'Média': 2, 'Baixa': 1 };
  const PRIORIDADE_CLASSE = { 'Alta': 'badge-prio-alta', 'Média': 'badge-prio-media', 'Baixa': 'badge-prio-baixa' };
  const STATUS_CLASSE = { 'Aberto': 'badge-st-aberto', 'Em Andamento': 'badge-st-andamento', 'Resolvido': 'badge-st-resolvido' };

  const EMAIL_REGEX = /^[^\s@<>"'&]+@[^\s@<>"'&]+\.[^\s@<>"'&]{2,}$/;

  const state = {
    session: null,
    filtro: 'Todos',
    ordem: 'recentes',
    busca: '',
    editingId: null
  };

  /* ------------------------------------------------------------------ */
  /* Utilidades de DOM                                                   */
  /* ------------------------------------------------------------------ */
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };

  /** Cria elemento com texto seguro (textContent). */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /** Texto original (desfaz o escape) para exibir via textContent. */
  function plain(v) { return S.unsanitizeInput(v); }

  function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  function toast(message, type) {
    const region = $('#toast-region');
    const t = el('div', 'toast' + (type === 'error' ? ' toast-error' : ''), message);
    region.appendChild(t);
    setTimeout(function () { t.remove(); }, 4500);
  }

  function setError(input, message) {
    const slot = document.getElementById(input.id + '-erro');
    if (slot) slot.textContent = message || '';
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function clearErrors(form) {
    $$('input, select, textarea', form).forEach(function (i) { setError(i, ''); });
  }

  /* ------------------------------------------------------------------ */
  /* Sessão, permissões e rotas                                          */
  /* ------------------------------------------------------------------ */

  /** Retorna a sessão válida ou leva ao login (bloqueio de rotas). */
  function requireSession() {
    const s = S.getSession();
    if (!s) {
      state.session = null;
      showLogin();
      return null;
    }
    state.session = s;
    return s;
  }

  const isGestao = function (s) { return !!s && s.perfil === 'gestao'; };
  const canChangeStatus = function (s) { return isGestao(s); };
  const canEdit = function (s, ticket) {
    return !!s && (isGestao(s) || (!!ticket && ticket.criadoPor === s.email));
  };

  function showLogin() {
    $('#app-view').hidden = true;
    $('#login-view').hidden = false;
    document.title = 'Entrar — Help Desk Escolar';
  }

  function enterApp(session) {
    state.session = session;
    $('#login-view').hidden = true;
    $('#app-view').hidden = false;
    $('#user-name').textContent = plain(session.nome);
    $('#user-role').textContent = PERFIL_LABEL[session.perfil];
    resetTicketForm();
    showView('novo');
  }

  /** Alterna entre as telas internas, sempre validando a sessão. */
  function showView(name) {
    if (!requireSession()) return;
    if (name === 'lista' && state.editingId) resetTicketForm();

    $('#view-novo').hidden = name !== 'novo';
    $('#view-lista').hidden = name !== 'lista';
    $$('.tab').forEach(function (tab) {
      if (tab.dataset.view === name) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    document.title = (name === 'novo' ? 'Abrir Novo Chamado' : 'Chamados Registrados') + ' — Help Desk Escolar';
    if (name === 'lista') renderTickets();
  }

  function logout() {
    S.clearSession();
    state.session = null;
    state.filtro = 'Todos';
    state.ordem = 'recentes';
    state.busca = '';
    $('#ticket-search').value = '';
    resetTicketForm();
    $('#login-form').reset();
    $('#login-senha').type = 'password';
    showLogin();
    toast('Você saiu do sistema.');
  }

  /* ------------------------------------------------------------------ */
  /* Login                                                               */
  /* ------------------------------------------------------------------ */
  function handleLogin(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const nome = form.nome.value.trim();
    const email = form.email.value.trim().toLowerCase();
    const senha = form.senha.value;
    const perfil = form.perfil.value;
    clearErrors(form);

    let valido = true;
    if (!nome) { setError(form.nome, 'Informe seu nome completo.'); valido = false; }
    else if (nome.length < 3) { setError(form.nome, 'O nome deve ter pelo menos 3 caracteres.'); valido = false; }

    if (!email) { setError(form.email, 'Informe seu e-mail institucional.'); valido = false; }
    else if (!EMAIL_REGEX.test(email)) { setError(form.email, 'Informe um e-mail válido, como nome@escola.edu.br.'); valido = false; }

    if (!senha) { setError(form.senha, 'Informe sua senha.'); valido = false; }
    else if (senha.length < 6) { setError(form.senha, 'A senha deve ter pelo menos 6 caracteres.'); valido = false; }

    if (!PERFIL_LABEL[perfil]) { toast('Selecione um perfil de acesso.', 'error'); valido = false; }
    if (!valido) {
      const primeiro = $('[aria-invalid="true"]', form);
      if (primeiro) primeiro.focus();
      return;
    }

    if (!S.saveSession({ nome: nome, email: email, perfil: perfil })) {
      toast('Não foi possível iniciar a sessão. Verifique se o navegador permite armazenamento.', 'error');
      return;
    }
    form.senha.value = ''; // a senha nunca é guardada
    enterApp(S.getSession());
  }

  function togglePassword() {
    const input = $('#login-senha');
    const btn = $('#toggle-senha');
    const mostrar = input.type === 'password';
    input.type = mostrar ? 'text' : 'password';
    btn.textContent = mostrar ? 'Ocultar' : 'Mostrar';
    btn.setAttribute('aria-pressed', String(mostrar));
  }

  /* ---------- Recuperação de senha (simulada) ---------- */
  function openForgot() {
    const dlg = $('#forgot-dialog');
    $('#forgot-form').reset();
    clearErrors($('#forgot-form'));
    $('#forgot-feedback').hidden = true;
    $('#forgot-submit').disabled = false;
    $('#forgot-submit').textContent = 'Enviar instruções';
    const loginEmail = $('#login-email').value.trim();
    if (EMAIL_REGEX.test(loginEmail)) $('#forgot-email').value = loginEmail;
    dlg.showModal();
    $('#forgot-email').focus();
  }

  function handleForgot(event) {
    event.preventDefault();
    const input = $('#forgot-email');
    const email = input.value.trim().toLowerCase();
    if (!email) { setError(input, 'Informe seu e-mail institucional.'); input.focus(); return; }
    if (!EMAIL_REGEX.test(email)) { setError(input, 'Informe um e-mail válido.'); input.focus(); return; }
    setError(input, '');

    const btn = $('#forgot-submit');
    btn.disabled = true;
    btn.textContent = 'Enviando...';
    setTimeout(function () {
      const fb = $('#forgot-feedback');
      // Mensagem neutra: não revela se o e-mail existe ou não.
      fb.textContent = 'Pronto. Se o e-mail estiver cadastrado, você receberá as instruções em instantes.';
      fb.hidden = false;
      btn.textContent = 'Enviado';
    }, 900);
  }

  /* ------------------------------------------------------------------ */
  /* Formulário: abrir / editar chamado                                  */
  /* ------------------------------------------------------------------ */
  function resetTicketForm() {
    const form = $('#ticket-form');
    form.reset();
    clearErrors(form);
    state.editingId = null;

    const solicitante = $('#t-solicitante');
    solicitante.readOnly = false;
    solicitante.value = state.session ? plain(state.session.nome) : '';
    $('#t-prioridade').value = '';
    $('#ticket-submit').textContent = 'Registrar Chamado';
    $('#ticket-cancel').hidden = true;
    $('#edit-banner').hidden = true;
  }

  function startEdit(id) {
    const session = requireSession();
    if (!session) return;
    const ticket = S.getTicketById(id);
    if (!ticket) { toast('Chamado não encontrado.', 'error'); renderTickets(); return; }
    if (!canEdit(session, ticket)) {
      toast('Você só pode editar chamados abertos por você.', 'error');
      return;
    }

    resetTicketForm();
    state.editingId = ticket.id;
    const solicitante = $('#t-solicitante');
    solicitante.value = plain(ticket.solicitante);
    solicitante.readOnly = true; // nesta tela só descrição e prioridade mudam
    $('#t-prioridade').value = ticket.prioridade;
    $('#t-descricao').value = plain(ticket.descricao);
    $('#ticket-submit').textContent = 'Salvar Alterações';
    $('#ticket-cancel').hidden = false;

    const banner = $('#edit-banner');
    banner.textContent = 'Editando o chamado ' + ticket.id + '. Você pode alterar a descrição e a prioridade.';
    banner.hidden = false;

    showView('novo');
    $('#t-descricao').focus();
  }

  function handleTicketSubmit(event) {
    event.preventDefault();
    const session = requireSession();
    if (!session) return;

    const solicitante = $('#t-solicitante');
    const prioridade = $('#t-prioridade');
    const descricao = $('#t-descricao');
    clearErrors(event.currentTarget);

    let valido = true;
    if (!solicitante.value.trim()) { setError(solicitante, 'Informe o solicitante ou o local.'); valido = false; }
    if (!prioridade.value) { setError(prioridade, 'Selecione uma prioridade.'); valido = false; }
    const d = descricao.value.trim();
    if (!d) { setError(descricao, 'Descreva o problema.'); valido = false; }
    else if (d.length < 10) { setError(descricao, 'Descreva com mais detalhes (mínimo de 10 caracteres).'); valido = false; }
    if (!valido) {
      const primeiro = $('[aria-invalid="true"]', event.currentTarget);
      if (primeiro) primeiro.focus();
      return;
    }

    if (state.editingId) {
      // Reconfere a permissão no momento de salvar.
      const original = S.getTicketById(state.editingId);
      if (!original || !canEdit(session, original)) {
        toast('Você não tem permissão para editar este chamado.', 'error');
        resetTicketForm();
        return;
      }
      const r = S.updateTicket(state.editingId, { descricao: descricao.value, prioridade: prioridade.value });
      if (!r.ok) { toast(r.error, 'error'); return; }
      toast('Chamado ' + r.ticket.id + ' atualizado com sucesso.');
      resetTicketForm();
      showView('lista');
    } else {
      const r = S.saveTicket({
        solicitante: solicitante.value,
        prioridade: prioridade.value,
        descricao: descricao.value,
        criadoPor: session.email,
        criadoPorNome: plain(session.nome)
      });
      if (!r.ok) { toast(r.error, 'error'); return; }
      toast('Chamado ' + r.ticket.id + ' registrado com sucesso.');
      resetTicketForm();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Painel de chamados                                                  */
  /* ------------------------------------------------------------------ */
  function sortTickets(items) {
    const porData = function (a, b) { return new Date(b.criadoEm) - new Date(a.criadoEm); };
    if (state.ordem === 'antigos') return items.sort(function (a, b) { return -porData(a, b); });
    if (state.ordem === 'prioridade') {
      return items.sort(function (a, b) {
        return (PRIORIDADE_RANK[b.prioridade] - PRIORIDADE_RANK[a.prioridade]) || porData(a, b);
      });
    }
    return items.sort(porData);
  }

  function updateFilterButtons(all) {
    const rotulos = { 'Todos': 'Todos', 'Aberto': 'Abertos', 'Em Andamento': 'Em Andamento', 'Resolvido': 'Resolvido' };
    $$('#status-filters .chip').forEach(function (chip) {
      const f = chip.dataset.filter;
      const total = f === 'Todos' ? all.length : all.filter(function (t) { return t.status === f; }).length;
      chip.textContent = rotulos[f] + ' (' + total + ')';
      chip.setAttribute('aria-pressed', String(f === state.filtro));
    });
  }

  function renderTickets() {
    const session = requireSession();
    if (!session) return;

    const list = $('#ticket-list');
    list.replaceChildren();

    const all = S.getTickets();
    updateFilterButtons(all);
    const counts = S.countTicketsByStatus();
    $('#count-total').textContent = counts.total;
    $('#count-aberto').textContent = counts['Aberto'];
    $('#count-andamento').textContent = counts['Em Andamento'];
    $('#count-resolvido').textContent = counts['Resolvido'];

    const encontrados = S.searchTickets(state.busca);
    const items = sortTickets(encontrados.filter(function (t) {
      return state.filtro === 'Todos' || t.status === state.filtro;
    }));

    $('#result-count').textContent = items.length === 1 ? '1 chamado encontrado' : items.length + ' chamados encontrados';

    if (!items.length) {
      const empty = el('div', 'empty-state');
      empty.appendChild(el('h2', null, 'Nenhum chamado encontrado'));
      empty.appendChild(el('p', null, all.length ? 'Nenhum chamado corresponde à busca ou ao filtro selecionado.' : 'Ainda não há chamados registrados.'));
      const btn = el('button', 'btn btn-primary', 'Abrir novo chamado');
      btn.type = 'button';
      btn.addEventListener('click', function () { showView('novo'); });
      empty.appendChild(btn);
      list.appendChild(empty);
      return;
    }

    items.forEach(function (t) { list.appendChild(buildCard(t, session)); });
  }

  function buildCard(t, session) {
    const card = el('article', 'ticket');
    card.setAttribute('aria-label', 'Chamado ' + t.id);

    // Cabeçalho: ID + badges
    const head = el('div', 'ticket-head');
    head.appendChild(el('h3', 'ticket-id', t.id));
    const badges = el('div', 'badges');
    badges.appendChild(el('span', 'badge ' + PRIORIDADE_CLASSE[t.prioridade], 'Prioridade ' + t.prioridade));
    badges.appendChild(el('span', 'badge ' + STATUS_CLASSE[t.status], t.status));
    head.appendChild(badges);
    card.appendChild(head);

    // Metadados
    const meta = el('dl', 'ticket-meta');
    const addMeta = function (label, value) {
      const box = el('div');
      box.appendChild(el('dt', null, label));
      box.appendChild(el('dd', null, value));
      meta.appendChild(box);
    };
    addMeta('Solicitante / local', plain(t.solicitante));
    addMeta('Aberto em', formatDate(t.criadoEm));
    if (t.atualizadoEm) addMeta('Última atualização', formatDate(t.atualizadoEm));
    card.appendChild(meta);

    // Descrição completa
    card.appendChild(el('p', 'ticket-desc', plain(t.descricao)));

    // Ações conforme o perfil
    const actions = el('div', 'ticket-actions');

    if (canChangeStatus(session)) {
      const wrap = el('div', 'status-control');
      const label = el('label', null, 'Status');
      const select = el('select');
      select.id = 'status-' + t.id;
      label.htmlFor = select.id;
      S.STATUS.forEach(function (s) {
        const opt = el('option', null, s);
        opt.value = s;
        if (s === t.status) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener('change', function () { changeStatus(t.id, select.value); });
      wrap.appendChild(label);
      wrap.appendChild(select);
      actions.appendChild(wrap);
    }

    if (canEdit(session, t)) {
      const edit = el('button', 'btn btn-ghost btn-small', 'Editar Chamado');
      edit.type = 'button';
      edit.addEventListener('click', function () { startEdit(t.id); });
      actions.appendChild(edit);
    } else {
      actions.appendChild(el('span', 'ticket-note', 'Somente quem abriu o chamado ou a Gestão Escolar pode editá-lo.'));
    }

    card.appendChild(actions);
    return card;
  }

  function changeStatus(id, novoStatus) {
    const session = requireSession();
    if (!session) return;
    if (!canChangeStatus(session)) {
      toast('Somente a Gestão Escolar pode alterar o status.', 'error');
      renderTickets();
      return;
    }
    const r = S.updateTicket(id, { status: novoStatus });
    if (!r.ok) toast(r.error, 'error');
    else toast('Status do chamado ' + id + ' alterado para "' + novoStatus + '".');
    renderTickets();
  }

  /* ------------------------------------------------------------------ */
  /* Inicialização                                                       */
  /* ------------------------------------------------------------------ */
  function init() {
    // Login
    $('#login-form').addEventListener('submit', handleLogin);
    $('#toggle-senha').addEventListener('click', togglePassword);
    $('#open-forgot').addEventListener('click', openForgot);
    $('#forgot-form').addEventListener('submit', handleForgot);
    $('#forgot-close').addEventListener('click', function () { $('#forgot-dialog').close(); });
    $('#forgot-dialog').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) e.currentTarget.close(); // clique no fundo
    });

    // Navegação interna
    $('#logout-btn').addEventListener('click', logout);
    $$('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () { showView(tab.dataset.view); });
    });

    // Formulário de chamado
    $('#ticket-form').addEventListener('submit', handleTicketSubmit);
    $('#ticket-cancel').addEventListener('click', function () {
      resetTicketForm();
      toast('Edição cancelada.');
      showView('lista');
    });

    // Filtros e ordenação
    $$('#status-filters .chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.filtro = chip.dataset.filter;
        renderTickets();
      });
    });
    $('#sort-select').addEventListener('change', function (e) {
      state.ordem = e.target.value;
      renderTickets();
    });
    $('#ticket-search').addEventListener('input', function (e) {
      state.busca = e.target.value;
      renderTickets();
    });

    // Sessão encerrada em outra aba ou restaurada pelo botão "voltar"
    window.addEventListener('pageshow', function () {
      if (!S.getSession() && !$('#app-view').hidden) showLogin();
    });

    // Rota inicial: sem sessão, sempre login
    const session = S.getSession();
    if (session) enterApp(session);
    else showLogin();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
