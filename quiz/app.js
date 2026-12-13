/* 期末答题训练站 — 前端界面逻辑 */
(function () {
  'use strict';

  var E = window.Engine;
  var BUILTIN_SUBJECTS = (window.QUIZ_SUBJECTS || []).slice();
  var BUILTIN_IDS = {};
  BUILTIN_SUBJECTS.forEach(function (s) { if (s && s.id) BUILTIN_IDS[s.id] = true; });
  var SUBJECTS = BUILTIN_SUBJECTS.slice();
  var UI_KEY = 'quiz-ui-v1';
  var CUSTOM_SUBJECTS_KEY = 'quiz-custom-subjects-v1';
  var DB_PREFIX = 'quiz-db-v1/';
  var TABS = [
    { r: 'home', t: '首页' },
    { r: 'practice', t: '练习' },
    { r: 'exam', t: '模考' },
    { r: 'cards', t: '闪卡' },
    { r: 'stats', t: '统计' }
  ];
  function navIcon(r) {
    var paths = {
      home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
      practice: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 9h8M8 13h6M8 17h4"/>',
      exam: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.5M9.5 3h5"/>',
      cards: '<rect x="4" y="6" width="16" height="12" rx="2.5"/><path d="M8 3.5h8"/>',
      stats: '<path d="M4 19h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>'
    };
    return '<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[r] || '') + '</svg>';
  }
  function themeIcon() {
    var dark = effectiveTheme() === 'dark';
    return dark
      ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>'
      : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }
  function settingsIcon() {
    return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.4 1.12H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  }
  var CARD_LIMIT = 30;

  var S = {
    subject: null,
    route: 'home',
    prevRoute: null,
    practice: null, exam: null, flash: null,
    modal: null,
    bankModal: null,
    subjMenuOpen: false,
    wrongReveal: {},
    wrongRevealAll: false,
    flashAll: false,
    flashCh: 0,
    timer: null, toastTimer: null,
    setup: {
      chapters: [], types: ['mc', 'tf'], count: 10,
      mode: 'obj', subTypes: ['term', 'calc', 'short'], subCount: 5,
      status: 'active'
    }
  };

  /* ================= 科目层 ================= */
  function findSubject(id) {
    for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].id === id) return SUBJECTS[i];
    return SUBJECTS[0] || null;
  }
  function curSubject() { return findSubject(S.subject) || {}; }
  function chaptersMap(subj) {
    var m = {};
    ((subj && subj.chapters) || []).forEach(function (c) { m[Number(c.ch)] = c.name; });
    return m;
  }
  function weightsOf(subj) {
    if (subj && subj.weights && Object.keys(subj.weights).length) return subj.weights;
    return E.evenWeights((subj && subj.chapters) || []);
  }

  /* ================= 存储（按科目隔离） ================= */
  var UI = loadUI();
  function loadUI() {
    try { return JSON.parse(localStorage.getItem(UI_KEY)) || { theme: 'auto' }; }
    catch (e) { return { theme: 'auto' }; }
  }
  function saveUI() { try { localStorage.setItem(UI_KEY, JSON.stringify(UI)); } catch (e) {} }

  function loadCustomSubjects() {
    try {
      var list = JSON.parse(localStorage.getItem(CUSTOM_SUBJECTS_KEY) || '[]');
      if (!Array.isArray(list)) return [];
      return list.filter(function (s) { return s && typeof s === 'object' && s.id && Array.isArray(s.questions); });
    } catch (e) { return []; }
  }
  function saveCustomSubjects(list) {
    try { localStorage.setItem(CUSTOM_SUBJECTS_KEY, JSON.stringify(list)); }
    catch (e) { toast('保存失败：浏览器本地存储空间不足'); }
  }
  function refreshSubjects() {
    var customs = loadCustomSubjects().map(function (s) { s._custom = true; return s; });
    SUBJECTS = BUILTIN_SUBJECTS.concat(customs);
  }
  refreshSubjects();

  var BANK_PROMPT = [
    '请你扮演高校期末备考命题专家，根据我提供的课程复习资料（提纲/PPT/笔记），生成一份可直接导入离线刷题网站的标准 JSON 题库。',
    '',
    '【严格要求】',
    '1. 只输出一个合法 JSON 代码块，不要夹杂注释或尾随逗号。',
    '2. 题干不得剧透答案或直接写出考点名；每道题都给出简明解析。',
    '3. 公式上下标用纯文本写法，如 x_1、z_{0.025}、n^2、σ^2，网站会自动排版。',
    '4. 单选题 type="mc"，options 为 4 项数组，answer 为 0/1/2/3 整数；判断题 type="tf"，answer 为 true/false。',
    '5. 主观题 type 为 "term"（名词）/"calc"（计算）/"short"（简答），附 max（满分）、model（参考答案）、points（得分点数组）。',
    '6. 尽量附带 tag（考点）、level（1基础/2中等/3拔高）、source（来源）、outlineCh（提纲章节）、status（"priority" 或 "active"）。',
    '',
    '【JSON 模板】',
    '{',
    '  "id": "my-course", "glyph": "课", "name": "课程名称",',
    '  "subtitle": "期末冲刺 · 3 章 · 目标 60 分", "range": "教材与章节范围", "target": 60,',
    '  "chapters": [{ "ch": 1, "name": "第1章全称", "short": "第1章 简称" }],',
    '  "questions": [',
    '    { "id": "q1-001", "ch": 1, "type": "mc", "stem": "题干（　）", "options": ["A","B","C","D"], "answer": 0, "explain": "解析", "tag": "考点", "level": 1, "source": "复习提纲", "outlineCh": "第1章", "status": "priority" },',
    '    { "id": "q1-002", "ch": 1, "type": "tf", "stem": "判断题题干。", "answer": true, "explain": "解析", "tag": "考点", "level": 1, "source": "复习提纲", "outlineCh": "第1章", "status": "active" }',
    '  ],',
    '  "subjectives": [',
    '    { "id": "s1-001", "ch": 1, "type": "term", "max": 4, "stem": "名词解释：某概念", "model": "参考答案", "points": ["要点1（2分）","要点2（2分）"], "tag": "概念", "level": 1, "status": "priority" }',
    '  ],',
    '  "cards": [{ "id": "c1-001", "ch": 1, "front": "核心名词", "back": "准确定义" }]',
    '}',
    '',
    '下面是我本门课的复习资料，请按章节生成题库：'
  ].join('\n');

  function normalizeImportedSubject(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('JSON 根节点必须是对象（{ ... }）');
    }
    var name = String(raw.name || '').trim();
    if (!name) throw new Error('缺少科目名称 name');
    if (!Array.isArray(raw.questions) || !raw.questions.length) {
      throw new Error('缺少客观题数组 questions（至少需要 1 道题）');
    }

    var sid = String(raw.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!sid || sid.length < 2) sid = 'custom-' + Date.now().toString(36);
    if (BUILTIN_IDS[sid]) sid = 'custom-' + sid;

    var validQs = [];
    raw.questions.forEach(function (q, idx) {
      if (!q || typeof q !== 'object' || !q.stem) return;
      var t = q.type === 'tf' ? 'tf' : 'mc';
      var ch = Number(q.ch) || 1;
      if (t === 'mc') {
        if (!Array.isArray(q.options) || q.options.length < 2) return;
        var ans = Number(q.answer);
        if (isNaN(ans) || ans < 0 || ans >= q.options.length) return;
        validQs.push({
          id: String(q.id || ('q' + ch + '-' + (idx + 1))), ch: ch, type: 'mc',
          stem: String(q.stem), options: q.options.map(String), answer: ans,
          explain: String(q.explain || ''), tag: String(q.tag || ''), level: Number(q.level) || 1,
          source: q.source ? String(q.source) : '自定义导入', outlineCh: q.outlineCh ? String(q.outlineCh) : '',
          status: (q.status === 'priority' || q.status === 'archived') ? q.status : 'active'
        });
      } else {
        var b = E.toBool(q.answer);
        if (b === null) return;
        validQs.push({
          id: String(q.id || ('q' + ch + '-' + (idx + 1))), ch: ch, type: 'tf',
          stem: String(q.stem), answer: b,
          explain: String(q.explain || ''), tag: String(q.tag || ''), level: Number(q.level) || 1,
          source: q.source ? String(q.source) : '自定义导入', outlineCh: q.outlineCh ? String(q.outlineCh) : '',
          status: (q.status === 'priority' || q.status === 'archived') ? q.status : 'active'
        });
      }
    });
    if (!validQs.length) throw new Error('questions 中没有合法的单选题或判断题');

    var chapters = Array.isArray(raw.chapters) && raw.chapters.length
      ? raw.chapters.map(function (c, i) {
          var chNum = Number(c.ch) || (i + 1);
          var cName = String(c.name || ('第' + chNum + '章'));
          return { ch: chNum, name: cName, short: String(c.short || ('第' + chNum + '章 ' + cName.slice(0, 6))), archived: !!c.archived };
        })
      : (function () {
          var seen = {}, arr = [];
          validQs.forEach(function (q) {
            if (!seen[q.ch]) { seen[q.ch] = 1; arr.push({ ch: q.ch, name: '第' + q.ch + '章', short: '第' + q.ch + '章' }); }
          });
          return arr.sort(function (a, b) { return a.ch - b.ch; });
        })();

    var validSubjs = Array.isArray(raw.subjectives) ? raw.subjectives.filter(function (s) {
      return s && typeof s === 'object' && s.stem && s.model;
    }).map(function (s, i) {
      var st = (s.type === 'term' || s.type === 'calc' || s.type === 'short') ? s.type : 'short';
      return {
        id: String(s.id || ('s-' + (i + 1))), ch: Number(s.ch) || chapters[0].ch, type: st,
        max: Number(s.max) > 0 ? Number(s.max) : (st === 'term' ? 4 : (st === 'calc' ? 10 : 7)),
        stem: String(s.stem), model: String(s.model),
        points: Array.isArray(s.points) ? s.points.map(String) : [],
        tag: String(s.tag || ''), level: Number(s.level) || 1,
        source: s.source ? String(s.source) : '自定义导入', outlineCh: s.outlineCh ? String(s.outlineCh) : '',
        status: (s.status === 'priority' || s.status === 'archived') ? s.status : 'active'
      };
    }) : [];

    var validCards = Array.isArray(raw.cards) ? raw.cards.filter(function (c) {
      return c && typeof c === 'object' && c.front && c.back;
    }).map(function (c, i) {
      return { id: String(c.id || ('c-' + (i + 1))), ch: Number(c.ch) || chapters[0].ch, front: String(c.front), back: String(c.back) };
    }) : [];

    var mcN = validQs.filter(function (q) { return q.type === 'mc'; }).length;
    var tfN = validQs.filter(function (q) { return q.type === 'tf'; }).length;
    var termN = validSubjs.filter(function (s) { return s.type === 'term'; }).length;
    var calcN = validSubjs.filter(function (s) { return s.type === 'calc'; }).length;
    var shortN = validSubjs.filter(function (s) { return s.type === 'short'; }).length;
    var ex = raw.exam && typeof raw.exam === 'object' ? raw.exam : {
      mc: Math.min(15, mcN), tf: Math.min(5, tfN),
      term: Math.min(4, termN), calc: Math.min(3, calcN), short: Math.min(2, shortN),
      points: { mc: 2, tf: 2, term: 4, calc: 10, short: 7 }, seconds: 5400
    };

    var plan = Array.isArray(raw.plan) && raw.plan.length ? raw.plan : chapters.slice(0, 7).map(function (c, i) {
      return { day: i + 1, title: c.name, chapters: [c.ch], tasks: ['分章练习：' + c.short + ' 10 题', '复盘错题并过一遍闪卡'] };
    });

    return {
      id: sid,
      glyph: String(raw.glyph || name.charAt(0) || '题'),
      name: name,
      subtitle: String(raw.subtitle || ('自定义题库 · ' + chapters.length + ' 章 · ' + validQs.length + ' 题')),
      range: String(raw.range || ('自定义导入 · 共 ' + chapters.length + ' 章')),
      target: Number(raw.target) || 60,
      hero: raw.hero && typeof raw.hero === 'object' ? raw.hero : {
        title: name + ' · 专属刷题训练',
        desc: '已导入 ' + validQs.length + ' 道客观题、' + validSubjs.length + ' 道主观题与 ' + validCards.length + ' 张闪卡。'
      },
      exam: ex,
      chapters: chapters,
      weights: raw.weights && typeof raw.weights === 'object' ? raw.weights : undefined,
      plan: plan,
      questions: validQs,
      subjectives: validSubjs,
      cards: validCards,
      _custom: true
    };
  }

  function importBankFromObject(raw) {
    var subj = normalizeImportedSubject(raw);
    var customs = loadCustomSubjects().filter(function (x) { return x.id !== subj.id; });
    customs.push(subj);
    saveCustomSubjects(customs);
    refreshSubjects();
    S.bankModal = null;
    setSubject(subj.id);
    go('home');
    toast('已导入题库「' + subj.name + '」（' + subj.questions.length + ' 道客观题）');
    return subj;
  }

  function importBankFile() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var txt = String(fr.result || '').replace(/^\uFEFF/, '').trim();
          importBankFromObject(JSON.parse(txt));
        } catch (e) { toast('导入失败：' + (e.message || 'JSON 格式不正确')); }
      };
      fr.readAsText(f);
    };
    inp.click();
  }

  function removeCustomSubject(id) {
    var customs = loadCustomSubjects().filter(function (x) { return x.id !== id; });
    saveCustomSubjects(customs);
    refreshSubjects();
    if (S.subject === id && SUBJECTS.length) {
      setSubject(SUBJECTS[0].id);
      go('home');
    } else {
      render();
    }
    toast('已删除自定义题库');
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function defaultDB() {
    var t = new Date();
    var iso = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
    return {
      version: 3, startDate: iso, examDate: '',
      history: [], planDone: {}, exams: [], examDraft: null, practiceDraft: null, flashMark: {}
    };
  }
  function dbKey(id) { return DB_PREFIX + id; }

  var DB = null, D = null;

  function loadDB(id) {
    try {
      var raw = localStorage.getItem(dbKey(id));
      if (!raw && id === 'econ') raw = localStorage.getItem('econ-quiz-db-v2'); // 旧版进度迁移
      if (!raw) return defaultDB();
      var o = JSON.parse(raw), d = defaultDB();
      Object.keys(d).forEach(function (k) { if (!(k in o) || o[k] === undefined) o[k] = d[k]; });
      return o;
    } catch (e) { return defaultDB(); }
  }
  function save() {
    if (!S.subject || !DB) return;
    try { localStorage.setItem(dbKey(S.subject), JSON.stringify(DB)); } catch (e) {}
  }
  function resetDB() { DB = defaultDB(); S.practice = null; S.exam = null; S.flash = null; save(); }

  function setSubject(id) {
    if (S.exam && S.exam.phase !== 'result') saveDraft();
    stopTimer();
    var subj = findSubject(id) || SUBJECTS[0];
    if (!subj) return;
    S.subject = subj.id;
    D = subj;
    E.setChapters(chaptersMap(subj));
    E.setWeights(weightsOf(subj));
    E.setExamConfig(subj.exam || null);
    DB = loadDB(subj.id);
    S.practice = null; S.exam = null; S.flash = null;
    S.modal = null; S.wrongReveal = {}; S.wrongRevealAll = false; S.flashAll = false; S.flashCh = 0;
    S.setup.chapters = [];
    S.setup.status = 'active';
  }

  var STORAGE_OK = (function () {
    try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return true; }
    catch (e) { return false; }
  })();

  /* ================= 工具 ================= */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  // 轻量公式排版：把 x_{α/2}、L_XX、n^2、x^{2} 这类写法渲染成上下标（先转义再替换，安全）
  function rich(s) {
    return esc(s)
      .replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>')
      .replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>')
      .replace(/\^\(([^()]*)\)/g, '<sup>$1</sup>')
      .replace(/([A-Za-zα-ωχσμρΣ̄²])_([A-Za-z0-9]{1,3})(?![A-Za-z0-9])/g, '$1<sub>$2</sub>')
      .replace(/([A-Za-z0-9)])\^(-?[0-9]{1,2}|[a-z])(?![A-Za-z0-9])/g, '$1<sup>$2</sup>');
  }
  function view() { return $('#view'); }
  function pct(n) { return Math.round(n * 100); }
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }
  function planDaysCount() { return (D && D.plan && D.plan.length) || 10; }
  function todayNum() { return E.dayNumber(DB.startDate, null, planDaysCount()); }
  function daysToExam() {
    if (!DB.examDate) return null;
    var exam = new Date(DB.examDate + 'T00:00:00');
    if (isNaN(exam.getTime())) return null;
    var t = new Date(); t = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    return Math.round((exam - t) / 86400000);
  }
  function chapters() {
    return (D && D.chapters && D.chapters.length) ? D.chapters : Object.keys(E.CHAPTERS).map(function (c) {
      return { ch: Number(c), name: E.CHAPTERS[c] };
    });
  }
  function activeChapters() {
    return chapters().filter(function (c) { return !c.archived; });
  }
  function metaBadgesHTML(item) {
    if (!item) return '';
    var badges = [];
    if (item.source) badges.push('<span class="chip sm">来源：' + esc(item.source) + '</span>');
    if (item.outlineCh) badges.push('<span class="chip sm accent">提纲：' + esc(item.outlineCh) + '</span>');
    if (item.level) {
      var lv = ({ 1: '基础', 2: '常规', 3: '综合' })[Number(item.level)] || ('Lv.' + item.level);
      badges.push('<span class="chip sm">难度：' + lv + '</span>');
    }
    if (item.status) {
      var stMap = {
        priority: { t: '高频优先', c: 'ok' },
        active: { t: '核心在练', c: '' },
        archived: { t: '已归档', c: 'warn' }
      };
      var st = stMap[item.status];
      if (st) badges.push('<span class="chip sm' + (st.c ? ' ' + st.c : '') + '">' + st.t + '</span>');
    }
    return badges.length ? '<div class="meta-badges">' + badges.join('') + '</div>' : '';
  }
  function chName(ch) {
    var f = chapters().filter(function (c) { return Number(c.ch) === Number(ch); })[0];
    return f ? f.name : ('第' + ch + '章');
  }
  function chShort(ch) {
    var f = chapters().filter(function (c) { return Number(c.ch) === Number(ch); })[0];
    return f && f.short ? f.short : ('第' + ch + '章');
  }
  function allQuestions() { return (D && D.questions) || []; }
  function findQ(id) { return allQuestions().filter(function (q) { return q.id === id; })[0] || null; }
  function allSubjectives() { return (D && D.subjectives) || []; }
  function findSubj(id) { return allSubjectives().filter(function (s) { return s.id === id; })[0] || null; }
  function currentWrongs() { return E.deriveWrong(DB.history).filter(function (h) { return findQ(h.qid); }); }

  function openModal(cfg) { S.modal = cfg; render(); }
  function closeModal() { if (!S.modal) return; S.modal = null; render(); }
  function renderModal() {
    if (!S.modal) return '';
    var m = S.modal;
    return '<div class="modal-mask" data-act="modal-backdrop">' +
      '<div class="modal-card" role="dialog" aria-modal="true">' +
      '<h3>' + esc(m.title || '请确认') + '</h3>' +
      '<p>' + esc(m.body || '') + '</p>' +
      '<div class="modal-actions">' +
      '<button class="btn" data-act="modal-cancel">' + esc(m.cancelText || '取消') + '</button>' +
      '<button class="btn ' + (m.okCls || 'primary') + '" data-act="modal-ok">' + esc(m.okText || '确定') + '</button>' +
      '</div></div></div>';
  }
  function renderBankModal() {
    if (!S.bankModal) return '';
    var tab = S.bankModal === 'paste' ? 'paste' : 'prompt';
    var h = '<div class="modal-mask" data-act="bank-modal-backdrop">' +
      '<div class="modal-card wide" role="dialog" aria-modal="true" aria-label="导入题库与获取生成 Prompt">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:10px">' +
      '<h3 style="margin:0">导入自定义题库（JSON）</h3>' +
      '<button class="icon-btn" data-act="close-bank-modal" aria-label="关闭">✕</button></div>' +
      '<div class="seg-tabs">' +
      '<button class="seg-tab' + (tab === 'prompt' ? ' active' : '') + '" data-act="bank-modal-tab" data-tab="prompt">获取 AI 生成 Prompt</button>' +
      '<button class="seg-tab' + (tab === 'paste' ? ' active' : '') + '" data-act="bank-modal-tab" data-tab="paste">直接粘贴 / 上传 JSON</button>' +
      '</div>';
    if (tab === 'prompt') {
      h += '<ol class="prompt-steps">' +
        '<li>点击下方 <b>复制 Prompt</b>，发给任意网页端 AI（ChatGPT / Gemini / DeepSeek / Kimi），并附上你的 PPT 或复习提纲。</li>' +
        '<li>AI 会返回标准 JSON 题库；把结果保存为 <code>.json</code> 文件，或切到「直接粘贴」一键导入。</li>' +
        '<li>导入后的题库保存在当前浏览器，支持刷题、错题本、闪卡与全真模考。</li></ol>' +
        '<textarea class="prompt-box" id="bank-prompt-text" readonly>' + esc(BANK_PROMPT) + '</textarea>' +
        '<div class="modal-actions">' +
        '<button class="btn" data-act="import-bank">上传 .json 文件</button>' +
        '<button class="btn primary" data-act="copy-prompt">一键复制 Prompt</button></div>';
    } else {
      h += '<p class="mt12">将网页端 AI 生成的 JSON 代码直接粘贴到下方（支持带 ```json 代码块包裹），或上传 <code>.json</code> 文件：</p>' +
        '<textarea class="prompt-box" id="bank-paste-text" placeholder="在此粘贴标准题库 JSON..."></textarea>' +
        '<div class="modal-actions">' +
        '<button class="btn" data-act="import-bank">选择 .json 文件</button>' +
        '<button class="btn primary" data-act="import-bank-paste">解析并导入题库</button></div>';
    }
    h += '</div></div>';
    return h;
  }

  /* ================= 路由 ================= */
  function href(route) {
    return '#/' + (S.subject || (SUBJECTS[0] && SUBJECTS[0].id) || 'econ') + '/' + route;
  }
  function go(route) {
    var target = href(route);
    if (location.hash !== target) { location.hash = target; return; }
    if (S.route !== route) S.prevRoute = S.route;
    S.route = route;
    render();
  }
  function parseHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var parts = h.split(/[?#]/)[0].split('/').filter(Boolean);
    var sid = null, view = 'home';
    if (parts.length && findSubject(parts[0]) && findSubject(parts[0]).id === parts[0]) {
      sid = parts[0]; view = parts[1] || 'home';
    } else {
      sid = S.subject || (SUBJECTS[0] && SUBJECTS[0].id);
      view = parts[0] || 'home';
    }
    return { sid: sid, view: view };
  }
  function examActive() {
    return S.route === 'exam' && S.exam && (S.exam.phase === 'obj' || S.exam.phase === 'subj');
  }
  function practiceActive() {
    return S.route === 'practice' && S.practice && S.practice.i < S.practice.qs.length;
  }
  function guardExamLeave(onProceed) {
    if (!examActive()) { onProceed(); return; }
    openModal({
      title: '离开模拟考',
      body: '进度已保存，确认退出？',
      cancelText: '继续考试',
      okText: '确认退出',
      onConfirm: function () {
        saveDraft(); stopTimer(); S.exam = null;
        onProceed();
      }
    });
  }
  function switchSubject(id) {
    if (!id || id === S.subject) { S.subjMenuOpen = false; go('home'); return; }
    guardExamLeave(function () {
      S.subjMenuOpen = false;
      setSubject(id);
      go('home');
    });
  }
  window.addEventListener('hashchange', function () {
    if (S.route === 'exam' && S.exam && S.exam.phase !== 'result') saveDraft();
    var r = parseHash();
    if (r.sid && r.sid !== S.subject) setSubject(r.sid);
    if (S.practice && S.practice.i >= S.practice.qs.length) S.practice = null;
    if (S.route !== r.view) S.prevRoute = S.route;
    S.route = r.view;
    S.subjMenuOpen = false;
    stopTimer();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  });

  function activeTab() {
    return TABS.filter(function (t) { return t.r === S.route; })[0] ? S.route : '';
  }
  function tabbar() {
    if (examActive()) return '';
    var active = activeTab();
    return '<nav class="tabbar"><div class="tabbar-in">' + TABS.map(function (t) {
      return '<a class="tab' + (t.r === active ? ' active' : '') + '" href="' + href(t.r) + '" data-nav-route="' + t.r + '"' +
        (t.r === 'practice' ? ' data-act="nav-practice"' : '') + '>' +
        '<span class="ti">' + navIcon(t.r) + '</span><span>' + t.t + '</span></a>';
    }).join('') + '</div></nav>';
  }
  function subjectBar() {
    if (examActive() || practiceActive()) return '';
    return '<div class="subject-bar"><div class="subject-bar-in">' + SUBJECTS.map(function (x) {
      return '<button class="subj-chip' + (x.id === S.subject ? ' active' : '') +
        '" data-act="switch-subject" data-sid="' + esc(x.id) + '">' +
        '<span class="sg">' + esc(x.glyph || '') + '</span><span>' + esc(x.name) + '</span></button>';
    }).join('') +
      '<button class="subj-add-btn" data-act="open-bank-modal" title="导入 JSON 题库或获取 AI 生成 Prompt">+ 导入题库</button>' +
      '</div></div>';
  }

  function navTabs() {
    var active = activeTab();
    return '<nav class="nav-tabs" aria-label="主导航">' + TABS.map(function (t) {
      return '<a class="nav-tab' + (t.r === active ? ' active' : '') + '" href="' + href(t.r) + '" data-nav-route="' + t.r + '"' +
        (t.r === 'practice' ? ' data-act="nav-practice"' : '') + '>' +
        '<span class="nav-icon">' + navIcon(t.r) + '</span><span>' + t.t + '</span></a>';
    }).join('') + '</nav>';
  }
  // 顶部「预估得分」胶囊：有模考取最近一次，否则需达到最低样本与章节门槛才折算
  function estScoreInfo() {
    var st = E.statsFromHistory(DB.history);
    var res = E.estimateScore(st, DB.exams, activeChapters().length);
    var cls = '';
    if (res.val !== null) cls = res.val >= 60 ? ' passing' : (res.val >= 50 ? ' warning' : ' danger');
    res.cls = cls;
    return res;
  }

  function topbar(title, back) {
    if (examActive()) {
      return '<header class="exam-shell-bar"><div class="exam-shell-in">' +
        '<button class="btn sm" data-act="exam-exit">‹ 退出考试</button>' +
        '<span class="exam-shell-title">' + esc(curSubject().name || '模拟考试') + ' · 全真模考</span>' +
        '<button class="icon-btn" data-act="theme" aria-label="切换深色模式" title="切换深浅色">' + themeIcon() + '</button>' +
        '</div></header>';
    }
    var inPractice = practiceActive();
    var est = estScoreInfo();
    var last = (DB.exams || []).slice(-1)[0];
    var pillTitle = est.source === 'exam'
      ? (last
        ? ('最近模考：客观 ' + Math.round(last.objScore) + '/' + last.objMax + ' + 主观自评 ' + Math.round(last.subScore) + '/' + last.subMax + '（自评可能高估，仅供参考）')
        : '按最近一次全真模考成绩展示（含主观自评，仅供参考）')
      : (est.source === 'practice'
        ? ('基于 ' + est.attempts + ' 题与 ' + est.covered + '/' + est.totalChapters + ' 章覆盖率保守折算（未含主观题）')
        : ('样本不足：做满 ' + est.minAttempts + ' 题且覆盖 ' + est.minCh + ' 章（或完成 1 次模考）后显示'));
    var subj = curSubject();
    var mobileSubj = '<div class="subj-dropdown-wrap">' +
      '<button class="subj-trigger" data-act="subj-menu-toggle" aria-expanded="' + (S.subjMenuOpen ? 'true' : 'false') + '" aria-label="切换科目">' +
        '<span class="logo-sm">' + esc(subj.glyph || '训') + '</span>' +
        '<span>' + esc(subj.name || '期末训练') + '</span>' +
        (SUBJECTS.length > 1 ? '<span class="chev">▾</span>' : '') +
      '</button>' +
      (S.subjMenuOpen
        ? '<div class="subj-menu" role="menu">' + SUBJECTS.map(function (x) {
            return '<button class="subj-menu-item' + (x.id === S.subject ? ' active' : '') +
              '" data-act="subj-menu-pick" data-sid="' + esc(x.id) + '" role="menuitem">' +
              '<span class="sg">' + esc(x.glyph || '') + '</span><span>' + esc(x.name) + '</span></button>';
          }).join('') +
          '<button class="subj-menu-item" data-act="open-bank-modal" role="menuitem" style="color:var(--primary);border-top:1px solid var(--border);margin-top:4px;padding-top:10px">' +
          '<span class="sg">+</span><span>导入题库 / 获取 Prompt</span></button></div>'
        : '') +
      '</div>';

    return '<header class="topbar"><div class="topbar-in">' +
      (back ? '<button class="icon-btn" data-act="back" aria-label="返回" title="返回">‹</button>' : '') +
      (inPractice
        ? '<button class="btn sm" data-act="practice-reset">‹ 结束练习</button><span class="grow" style="font-weight:700">' + esc(subj.name || '') + ' · 练习中</span>'
        : '<button class="brand" data-act="go-home" title="回到首页">' +
            '<span class="logo">' + esc(subj.glyph || '训') + '</span>' +
            '<span class="bt"><strong>' + esc(subj.name || '期末训练') + '</strong>' +
            '<small>' + esc(subj.subtitle || '') + '</small></span>' +
          '</button>' + mobileSubj + navTabs()) +
      '<div class="topbar-actions">' +
        (!inPractice && est.val !== null
          ? '<div class="est-score-pill' + est.cls + '" title="' + esc(pillTitle) + '">' +
              '<span class="pill-label">预估得分</span><strong>' + est.val + '</strong>' +
            '</div>'
          : '') +
        (!inPractice ? '<button class="icon-btn" data-act="go-settings" aria-label="设置与导出" title="设置与导出">' + settingsIcon() + '</button>' : '') +
        '<button class="icon-btn" data-act="theme" aria-label="切换深色模式" title="切换深浅色">' + themeIcon() + '</button>' +
      '</div>' +
      '</div></header>';
  }

  function render() {
    var r = S.route;
    if (!D) { view().innerHTML = noData(); return; }
    document.body.classList.toggle('in-exam', examActive());
    var html = '';
    var back = ['home', 'practice', 'exam', 'cards', 'stats'].indexOf(r) < 0;
    var titles = {
      home: '期末通关训练', practice: '分章练习', exam: '模拟考试',
      cards: '名词闪卡', stats: '学习统计', wrong: '错题本', plan: planDaysCount() + ' 天打卡', settings: '设置'
    };
    if (r === 'practice' && S.practice) titles.practice = '练习中';
    if (r === 'exam' && S.exam) {
      titles.exam = S.exam.phase === 'result' ? '模拟考成绩' : (S.exam.phase === 'grade' ? '主观题自评' : '模拟考进行中');
    }

    html += topbar(titles[r] || '期末通关训练', back);
    html += subjectBar();
    html += '<main class="main-container" id="view">';
    if (back) {
      html += '<div class="section-header" style="margin-top:2px"><div>' +
        '<h2>' + esc(titles[r] || '') + '</h2>' +
        '<div class="section-sub">' + esc(subTitleOf(r)) + '</div></div></div>';
    } else {
      var ph = pageHeadFor(r);
      if (ph) html += ph;
    }
    switch (r) {
      case 'home': html += viewHome(); break;
      case 'practice': html += viewPractice(); break;
      case 'exam': html += viewExam(); break;
      case 'cards': html += viewCards(); break;
      case 'stats': html += viewStats(); break;
      case 'wrong': html += viewWrong(); break;
      case 'plan': html += viewPlan(); break;
      case 'settings': html += viewSettings(); break;
      default: html += viewHome();
    }
    html += '</main>';
    html += tabbar();
    html += '<div class="toast" id="toast"></div>';
    html += renderModal();
    html += renderBankModal();
    document.getElementById('app').innerHTML = html;
    document.title = (curSubject().name || '期末训练站') + ' · 期末通关训练';

    if (r === 'exam' && S.exam && (S.exam.phase === 'obj' || S.exam.phase === 'subj')) startTimer();
  }

  // 标签页的标题区（有会话时由题目/考试自己的头部接管）
  function pageHeadFor(r) {
    if (r === 'home') return null;
    if (r === 'practice' && S.practice) return null;
    if (r === 'exam' && S.exam) return null;
    var ex = E.EXAM, pts = ex.points || {};
    var exTotal = ex.mc * (pts.mc || 2) + ex.tf * (pts.tf || 2) + ex.term * (pts.term || 4) +
      ex.calc * (pts.calc || 10) + ex.short * (pts.short || 7);
    var examDesc = ex.mc + ' 单选 + ' + ex.tf + ' 判断 + ' + ex.term + ' 名词 + ' +
      ex.calc + ' 计算 + ' + ex.short + ' 简答 · ' + Math.round(ex.seconds / 60) + ' 分钟 · 满分 ' + exTotal;
    var meta = {
      practice: ['分章练习', '可多选章节与题型，每题作答后立即判分并显示解析'],
      exam: ['模拟考试', examDesc],
      cards: ['名词闪卡', '先看名词回忆定义，翻面核对；不熟的会在下一轮优先出现'],
      stats: ['学习统计', '各章正确率、薄弱考点与下一步建议']
    }[r];
    if (!meta) return null;
    return '<div class="section-header" style="margin-top:2px"><div>' +
      '<h2>' + esc(meta[0]) + '</h2>' +
      '<div class="section-sub">' + esc(meta[1]) + '</div></div></div>';
  }

  function subTitleOf(r) {
    return ({
      wrong: '做错的题会自动进来，答对一次即移出',
      plan: '按天打勾，漏一天不要紧，别连着漏',
      settings: '考试日期、外观、进度导出与导入'
    })[r] || '';
  }

  function noData() {
    return '<main class="main-container" id="view"><div class="card"><h3>题库还没加载</h3>' +
      '<p class="muted mt8">请确认 <code>data/*.js</code> 与 <code>index.html</code> 路径完整，或重新生成题库。</p>' +
      '</div></main>';
  }

  /* ================= 首页 ================= */
  function todayAnswered() {
    var d = new Date(), t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return (DB.history || []).filter(function (h) { return (h.ts || 0) >= t0; }).length;
  }

  function statCard(label, value, unit, sub, colorCls) {
    return '<div class="stat-card"><div class="stat-label">' + esc(label) + '</div>' +
      '<div class="stat-value"><strong class="' + (colorCls || '') + '">' + esc(value) + '</strong>' +
      (unit ? '<span>' + esc(unit) + '</span>' : '') + '</div>' +
      '<div class="stat-sub">' + esc(sub) + '</div></div>';
  }

  function featureCard(href, iconCls, icon, title, desc, foot) {
    return '<a class="feature-card" href="' + href + '">' +
      '<div class="feature-icon ' + iconCls + '">' + icon + '</div>' +
      '<div class="feature-title">' + esc(title) + '</div>' +
      '<div class="feature-desc">' + esc(desc) + '</div>' +
      '<div class="feature-foot"><span>' + esc(foot) + '</span><span class="arrow">→</span></div></a>';
  }

  function viewHome() {
    var st = E.statsFromHistory(DB.history);
    var day = todayNum();
    var plan = planOfDay(day);
    var prog = E.planProgress(D.plan, DB.planDone);
    var wrongN = currentWrongs().length;
    var totalQ = allQuestions().filter(function (q) { return E.matchStatus(q, 'active'); }).length;
    var totalSub = allSubjectives().filter(function (s) { return E.matchStatus(s, 'active'); }).length;
    var cardN = (D.cards || []).length;
    var last = (DB.exams || []).slice(-1)[0];
    var est = estScoreInfo();
    var hasScore = est.val !== null;
    var scoreText = hasScore ? String(est.val) : '--';
    var scoreBarW = hasScore ? E.clamp(est.val, 0, 100) : 0;
    var ratePct = pct(st.total.rate);
    var enoughTotal = st.total.attempts >= 3;
    var rateText = enoughTotal ? (ratePct + '%') : '样本不足';
    var todayN = todayAnswered();
    var rateCls = !enoughTotal ? 'c-primary'
      : (st.total.rate >= 0.75 ? 'c-jade' : (st.total.rate >= 0.6 ? 'c-amber' : 'c-vermilion'));

    var h = '';
    if (!STORAGE_OK) {
      h += '<div class="card tight" style="border-color:var(--amber);background:var(--amber-soft);margin-bottom:14px">' +
        '<div class="hint" style="color:var(--amber)"><b>⚠ 当前浏览器禁用了本地存储</b>，答题记录无法保存。' +
        '请改用 Chrome / Edge 打开，或通过服务器地址访问。</div></div>';
    }

    /* ---------- Hero ---------- */
    var subj = curSubject(), hero = subj.hero || {};
    var chCount = activeChapters().length;
    var planDays = planDaysCount();
    var exMin = Math.round((E.EXAM.seconds || 5400) / 60);
    var heroBullet1 = '客观题 ' + totalQ + ' · 主观题 ' + totalSub + ' · 闪卡 ' + cardN;
    var heroBullet2 = subj.id === 'econ'
      ? '先拿计算与名词 46 分，客观题拿稳 32 分即可稳过'
      : (subj.id === 'statistics'
        ? '聚焦参数估计、假设检验与回归计算，先拿稳高频基础分'
        : '重点突破分布律、期望方差与条件概率，短练查漏补缺');
    h += '<div class="hero-banner" data-glyph="' + esc(subj.glyph || '训') + '">';
    h += '<div class="hero-main">';
    h += '<div class="hero-kicker">✦ ' + esc(subj.range || (chCount + ' 章')) + '</div>';
    h += '<h1 class="hero-title">' + esc(hero.title || '拿下必得分，稳过 60 毫不费力') + '</h1>';
    h += '<ul class="hero-bullets"><li>' + esc(heroBullet1) + '</li><li>' + esc(heroBullet2) + '</li></ul>';
    h += '<div class="hero-cta-row">' +
      '<button class="btn btn-lg btn-hero-white" data-act="today-practice">⚡ 开始今日 10 题训练</button>' +
      '<a class="hero-link" href="' + href('exam') + '">◈ ' + exMin + ' 分钟全真模考 →</a>' +
      '</div></div>';

    h += '<div class="hero-stat">';
    if (!hasScore) {
      var needQ = Math.max(0, est.minAttempts - est.attempts);
      var emptyMsg = needQ > 0
        ? ('再做 ' + needQ + ' 题（覆盖 ' + est.minCh + ' 章）即可出预估分')
        : ('已做 ' + est.attempts + ' 题，覆盖满 ' + est.minCh + ' 章即可出预估分（当前 ' + est.covered + '/' + est.minCh + '）');
      h += '<div class="hero-stat-head"><span>当前水平</span><span>样本 ' + est.attempts + ' 题</span></div>' +
        '<div class="hero-empty-state">' +
        '<div class="hero-empty-msg">' + esc(emptyMsg) + '</div>' +
        '<a class="btn sm btn-hero-white" href="' + href('practice') + '">去做题 →</a>' +
        '</div>';
    } else {
      var heroHeadLeft = est.source === 'exam' ? '最近模考成绩（含自评）' : '预估水平（练习折算）';
      var heroFoot = last
        ? ('客观 ' + Math.round(last.objScore) + '/' + last.objMax + ' · 主观自评 ' + Math.round(last.subScore) + '/' + last.subMax + '（自评可能高估，仅供参考）')
        : ('基于 ' + est.attempts + ' 题 · 覆盖 ' + est.covered + '/' + est.totalChapters + ' 章（未含主观题）');
      h += '<div class="hero-stat-head"><span>' + heroHeadLeft + '</span>' +
        '<span>正确率 <b>' + rateText + '</b></span></div>' +
        '<div class="hero-stat-value"><strong>' + scoreText + '</strong><span>/ 100 分</span></div>' +
        '<div class="hero-track"><i style="width:' + scoreBarW + '%"></i>' +
        '<span class="mark m-left" style="left:60%"><span>60 及格</span></span>' +
        '<span class="mark m-right" style="left:70%"><span>70 稳过</span></span></div>' +
        '<div class="hero-stat-foot">' + heroFoot + '</div>';
    }
    h += '</div></div>';

    /* ---------- 进度概览 ---------- */
    var allZero = todayN === 0 && st.total.attempts === 0 && wrongN === 0 && prog.finished === 0;
    if (allZero) {
      h += '<div class="kpi-zero-bar mt16">' +
        '<span class="kpi-zero-text">今日 0/10 题 · 打卡 0/' + prog.total + ' 项</span>' +
        '<div class="bar"><i style="width:0%"></i></div>' +
        '<a class="btn ghost sm" href="' + href('practice') + '">开始第一组 →</a>' +
        '</div>';
    } else {
      h += '<div class="stat-grid mt16">';
      h += statCard('今日刷题', todayN, '题', '建议每日 10–20 题保持手感', 'c-primary');
      h += statCard('累计正确率', enoughTotal ? ratePct : '样本不足', enoughTotal ? '%' : '',
        enoughTotal ? (st.total.attempts + ' 题样本 · 目标 75%+') : ('已做 ' + st.total.attempts + ' 题 · 满 3 题计算'), rateCls);
      h += statCard('待消灭错题', wrongN, '题', wrongN ? '答对一次即移出错题本' : '错题本已清空', wrongN ? 'c-vermilion' : 'c-jade');
      h += statCard(planDays + ' 天打卡', prog.finished + '/' + prog.total, '', '今天是第 ' + day + ' 天', 'c-primary');
      h += '</div>';
    }

    /* ---------- 今日任务 ---------- */
    if (plan) {
      h += '<div class="card mt16"><div class="card-head"><h3>今日任务 · 第 ' + day + ' 天</h3>' +
        '<span class="sub">' + esc(plan.title) + '</span></div>';
      h += planTasksHTML(plan, true);
      h += '<div class="row mt12"><a class="btn ghost" href="' + href('plan') + '">查看全部 ' + planDays + ' 天 ›</a></div></div>';
    }

    /* ---------- 三步提分方案 ---------- */
    var stepSub = subj.id === 'probability'
      ? '6 天短周期冲刺：按「高频刷题 → 清错复盘 → 闪卡记忆」快速拉齐短板'
      : (subj.id === 'statistics'
        ? '10 天稳步过关：先练抽样与检验核心题，再清错题、背公式与概念'
        : '10 天节奏备考：按「短练 → 清错 → 背诵」循环，先把基础分拿稳');
    h += '<div class="section-header"><div><h2>' + planDays + ' 天三步提分方案</h2>' +
      '<div class="section-sub">' + esc(stepSub) + '</div></div>' +
      '<a class="link-more" href="' + href('plan') + '">' + planDays + ' 天计划 →</a></div>';
    h += '<div class="feature-grid">' +
      featureCard(href('practice'), 'blue', '⚡', '每日 10 题 · 智能提分',
        '优先抽取你的错题与薄弱章节，答完立即判分看解析，10 分钟高效刷完一组。', '立即开练') +
      featureCard(href('wrong'), 'red', '⚑', '错题歼灭战（' + wrongN + ' 题待清）',
        '50 分涨到 60 分最快的办法就是把错题刷熟：答对一次即移出错题本。', '进入错题本') +
      featureCard(href('cards'), 'green', '✦', '名词闪卡速记',
        cardN + ' 个核心概念做成闪卡，通勤排队翻几张，考前过 3 遍稳拿概念分。', '背诵高频名词') +
      '</div>';

    /* ---------- 章节掌握度诊断 ---------- */
    h += '<div class="section-header"><div><h2>' + chCount + ' 章掌握度诊断</h2>' +
      '<div class="section-sub">一眼找出拉分模块，每章满 3 题后点亮掌握度</div></div>' +
      '<a class="link-more" href="' + href('stats') + '">完整统计 →</a></div>';
    h += '<div class="card">';
    chapters().forEach(function (c) {
      var cs = st.byCh[c.ch] || { attempts: 0, correct: 0, rate: 0 };
      if (c.archived && !cs.attempts) return;
      h += chBar(c.ch, cs);
    });
    h += '<div class="hint mt8">每章至少做 3 题才会计算掌握度；低于 60% 的章节会标红，优先补它。</div></div>';

    return h;
  }

  function chBar(ch, s) {
    if (!s.attempts) {
      return '<div class="ch-row untested"><div class="name" title="' + esc(chName(ch)) + '">' + esc(chShort(ch)) + '</div>' +
        '<span class="chip sm untested-chip">未测</span></div>';
    }
    var enough = s.attempts >= 3;
    if (!enough) {
      return '<div class="ch-row untested"><div class="name" title="' + esc(chName(ch)) + '">' + esc(chShort(ch)) + '</div>' +
        '<span class="chip sm untested-chip">样本不足（' + s.correct + '/' + s.attempts + '）</span></div>';
    }
    var cls = s.rate >= 0.75 ? 'ok' : (s.rate < 0.6 ? 'bad' : '');
    var w = pct(s.rate);
    return '<div class="ch-row"><div class="name" title="' + esc(chName(ch)) + '">' + esc(chShort(ch)) + '</div>' +
      '<div class="bar ' + cls + '"><i style="width:' + w + '%"></i></div>' +
      '<div class="pct">' + w + '%</div></div>';
  }

  function planTasksHTML(plan, interactive) {
    var h = '<div>';
    (plan.tasks || []).forEach(function (t, i) {
      var key = plan.day + '-' + i;
      var on = !!DB.planDone[key];
      h += '<label class="task"><input type="checkbox" data-act="plan-toggle" data-key="' + key + '"' +
        (on ? ' checked' : '') + '><span>' + esc(t) + '</span></label>';
    });
    h += '</div>';
    return h;
  }

  function planOfDay(day) {
    var list = (D && D.plan) || [];
    return list.filter(function (d) { return Number(d.day) === Number(day); })[0] || list[list.length - 1] || null;
  }

  function autoCheckTodayPlan(kind, count) {
    if (!DB || !D) return;
    if (kind === 'practice' && (count || 0) < 5) return;
    var day = todayNum();
    var plan = planOfDay(day);
    if (!plan || !Array.isArray(plan.tasks)) return;
    var matched = [];
    plan.tasks.forEach(function (t, i) {
      var key = plan.day + '-' + i;
      if (DB.planDone[key]) return;
      var text = String(t);
      var hit = false;
      if (kind === 'practice') hit = text.indexOf('分章练习') >= 0;
      else if (kind === 'cards') hit = text.indexOf('闪卡') >= 0;
      else if (kind === 'wrong') hit = text.indexOf('错题') >= 0 && (text.indexOf('重做') >= 0 || text.indexOf('回炉') >= 0);
      else if (kind === 'exam') hit = text.indexOf('模拟考') >= 0;
      if (hit) {
        DB.planDone[key] = true;
        matched.push(text);
      }
    });
    if (matched.length) {
      save();
      toast('已自动打卡：「' + matched[0] + '」' + (matched.length > 1 ? (' 等 ' + matched.length + ' 项') : ''));
    }
  }

  function startTodayPractice() {
    var day = todayNum();
    var plan = planOfDay(day);
    var chs = plan && plan.chapters ? plan.chapters : [];
    launchPractice({ chapters: chs, types: ['mc', 'tf'], count: 10, status: 'active', title: '今日训练' });
  }

  /* ================= 练习 ================= */
  function savePracticeDraft() {
    if (!DB) return;
    if (!S.practice || S.practice.i >= S.practice.qs.length) {
      DB.practiceDraft = null;
      save();
      return;
    }
    var P = S.practice;
    if (P.kind === 'subj') {
      DB.practiceDraft = {
        kind: 'subj',
        qids: P.qs.map(function (s) { return s.id; }),
        i: P.i,
        answers: P.answers || {},
        scores: P.scores || {},
        revealed: P.revealed || {},
        start: P.start,
        title: P.title || '主观题练习',
        chapters: P.chapters || [],
        types: P.types || ['term', 'calc', 'short'],
        count: P.count === undefined ? P.qs.length : P.count,
        status: P.status || 'active'
      };
    } else {
      DB.practiceDraft = {
        kind: 'obj',
        qids: P.qs.map(function (q) { return q.id; }),
        i: P.i,
        resp: P.resp || {},
        graded: P.graded || {},
        okMap: P.okMap || {},
        start: P.start,
        title: P.title || '练习',
        chapters: P.chapters || [],
        types: P.types || ['mc', 'tf'],
        count: P.count || P.qs.length,
        status: P.status || 'active'
      };
    }
    save();
  }

  function clearPracticeDraft() {
    if (!DB) return;
    DB.practiceDraft = null;
    save();
  }

  function restorePracticeDraft() {
    var d = DB && DB.practiceDraft;
    if (!d || !Array.isArray(d.qids) || !d.qids.length) return false;
    if (d.kind === 'subj') {
      var subs = d.qids.map(findSubj).filter(Boolean);
      if (!subs.length || d.i >= subs.length) { clearPracticeDraft(); return false; }
      S.practice = {
        kind: 'subj',
        qs: subs,
        i: E.clamp(Number(d.i) || 0, 0, subs.length - 1),
        answers: d.answers || {},
        scores: d.scores || {},
        revealed: d.revealed || {},
        start: d.start || Date.now(),
        title: d.title || '主观题练习',
        chapters: d.chapters || [],
        types: d.types || ['term', 'calc', 'short'],
        count: d.count === undefined ? subs.length : d.count,
        status: d.status || 'active'
      };
      return true;
    }
    var qs = d.qids.map(findQ).filter(Boolean);
    if (!qs.length || d.i >= qs.length) { clearPracticeDraft(); return false; }
    S.practice = {
      kind: 'obj',
      qs: qs,
      i: E.clamp(Number(d.i) || 0, 0, qs.length - 1),
      resp: d.resp || {},
      graded: d.graded || {},
      okMap: d.okMap || {},
      focusI: null,
      start: d.start || Date.now(),
      title: d.title || '练习',
      chapters: d.chapters || [],
      types: d.types || ['mc', 'tf'],
      count: d.count || qs.length,
      status: d.status || 'active'
    };
    return true;
  }

  function launchPractice(opt) {
    var stMode = opt.status || 'active';
    var qs = E.pickPractice(D, {
      chapters: opt.chapters, types: opt.types, count: opt.count, status: stMode,
      history: DB.history, preferWrong: opt.preferWrong, seed: Date.now()
    });
    if (!qs.length) { toast('没有符合条件的题目'); return; }
    S.practice = {
      kind: 'obj',
      qs: qs, i: 0, resp: {}, graded: {}, okMap: {}, focusI: null, start: Date.now(),
      title: opt.title || '练习',
      chapters: (opt.chapters || []).slice(),
      types: (opt.types || ['mc', 'tf']).slice(),
      count: opt.count || qs.length,
      status: stMode
    };
    savePracticeDraft();
    go('practice');
  }

  function launchSubjPractice(opt) {
    var stMode = opt.status || 'active';
    var qs = E.pickSubjectives(D, {
      chapters: opt.chapters, types: opt.types, count: opt.count, status: stMode, seed: Date.now()
    });
    if (!qs.length) { toast('没有符合条件的主观题'); return; }
    S.practice = {
      kind: 'subj',
      qs: qs, i: 0, answers: {}, scores: {}, revealed: {}, start: Date.now(),
      title: opt.title || '主观题练习',
      chapters: (opt.chapters || []).slice(),
      types: (opt.types || ['term', 'calc', 'short']).slice(),
      count: opt.count === undefined ? 5 : opt.count,
      status: stMode
    };
    savePracticeDraft();
    go('practice');
  }

  function viewPractice() {
    if (!S.practice) return practiceSetup();
    var P = S.practice;
    if (P.kind === 'subj') {
      if (P.i >= P.qs.length) return subjPracticeResult();
      return viewSubjPractice();
    }
    if (P.i >= P.qs.length) return practiceResult();
    var q = P.qs[P.i];
    var graded = P.resp[q.id] !== undefined && P.graded[q.id];
    var picked = P.resp[q.id];

    var h = '<div class="qwrap">';
    var pctDone = P.qs.length ? Math.round(((P.i + (graded ? 1 : 0)) / P.qs.length) * 100) : 0;
    h += '<div class="progress-head">' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pctDone + '%"></div></div>' +
      '<span class="progress-num">' + (P.i + 1) + ' / ' + P.qs.length + '</span></div>';
    h += '<div class="qmeta"><span class="chip accent">' + esc(chShort(q.ch)) + '</span>' +
      '<span class="chip">' + (q.type === 'mc' ? '单选' : '判断') + '</span></div>';

    h += '<div class="qstem">' + rich(q.stem) + '</div>';

    h += '<div class="opts">';
    if (q.type === 'mc') {
      var activeIdx = picked !== undefined ? Number(picked) : P.focusI;
      (q.options || []).forEach(function (op, i) {
        var cls = 'opt';
        if (graded) {
          if (i === Number(q.answer)) cls += ' right';
          else if (i === Number(picked)) cls += ' wrong';
        } else if (activeIdx !== null && activeIdx !== undefined && i === Number(activeIdx)) cls += ' sel';
        h += '<button class="' + cls + '" data-act="pick" data-i="' + i + '"' + (graded ? ' disabled' : '') + '>' +
          '<span class="mk">' + E.letter(i) + '</span><span>' + rich(op) + '</span></button>';
      });
    } else {
      [true, false].forEach(function (v) {
        var cls = 'opt';
        if (graded) {
          if (v === E.toBool(q.answer)) cls += ' right';
          else if (v === E.toBool(picked)) cls += ' wrong';
        } else if (v === E.toBool(picked)) cls += ' sel';
        h += '<button class="' + cls + '" data-act="pick" data-tf="' + v + '"' + (graded ? ' disabled' : '') + '>' +
          '<span class="mk">' + (v ? '√' : '×') + '</span><span>' + (v ? '正确' : '错误') + '</span></button>';
      });
    }
    h += '</div>';

    if (graded) {
      var ok = E.isCorrect(q, picked);
      var tagChip = q.tag ? '<span class="chip sm accent">' + esc(q.tag) + '</span>' : '';
      var badges = metaBadgesHTML(q);
      var tagsRow = (tagChip || badges)
        ? ('<div class="meta-badges">' + tagChip + badges.replace(/^<div class="meta-badges">|<\/div>$/g, '') + '</div>')
        : '';
      h += '<div class="verdict ' + (ok ? 'ok' : 'bad') + '">' +
        '<div class="vt">' + (ok ? '✓ 答对了' : '✕ 答错了') + ' · 正确答案：' + rich(E.correctLabel(q)) + '</div>' +
        (q.explain ? '<div class="ex">' + rich(q.explain) + '</div>' : '') +
        tagsRow + '</div>';
      h += '<div class="actions"><button class="btn primary" data-act="next">' +
        (P.i === P.qs.length - 1 ? '看结果' : '下一题') + ' </button></div>';
    } else {
      var keyHint = q.type === 'mc'
        ? '提示：按 A–D / 1–4 直接作答，或 ↑/↓ / ←/→ 选选项 + Enter 确认。'
        : '提示：按 T / F、1 / 2 或 ← / → 作答，Enter / 空格 进入下一题。';
      h += '<div class="hint mt12">' + keyHint + '</div>';
    }
    h += '</div>';
    return h;
  }

  function scoreButtonsHTML(max, currentVal, actName) {
    var btns = [];
    for (var v = 0; v <= max; v++) {
      var on = currentVal !== undefined && Number(currentVal) === v;
      btns.push('<button class="score-btn' + (on ? ' sel' : '') + '" data-act="' + actName + '" data-v="' + v + '">' + v + '</button>');
    }
    return btns.join('');
  }

  function viewSubjPractice() {
    var P = S.practice, s = P.qs[P.i];
    var ans = (P.answers && P.answers[s.id]) || '';
    var shown = P.revealed && P.revealed[s.id];
    var h = '<div class="qwrap">';
    var subPct = P.qs.length ? Math.round(((P.i + (shown ? 1 : 0)) / P.qs.length) * 100) : 0;
    h += '<div class="progress-head">' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + subPct + '%"></div></div>' +
      '<span class="progress-num">' + (P.i + 1) + ' / ' + P.qs.length + '</span></div>';
    h += '<div class="qmeta"><span class="chip accent">' + esc(chShort(s.ch)) + '</span>' +
      '<span class="chip">' + typeName(s.type) + '</span>' +
      '<span class="chip sm">' + s.max + ' 分</span></div>';
    h += '<div class="qstem">' + rich(s.stem) + '</div>';
    h += '<textarea class="self-box" data-act="practice-subj-input" placeholder="先自己写出解题要点或计算步骤，再对照参考答案自评">' + esc(ans) + '</textarea>';
    if (!shown) {
      h += '<div class="actions">' +
        '<button class="btn" data-act="practice-subj-prev"' + (P.i === 0 ? ' disabled' : '') + '>上一题</button>' +
        '<button class="btn primary" data-act="practice-reveal-subj">查看参考答案 · 自评</button></div>';
    } else {
      h += '<div class="model"><span class="h">参考答案</span>' + rich(s.model || '') +
        (s.points && s.points.length ? '<ul class="points">' + s.points.map(function (p) {
          return '<li>' + rich(p) + '</li>';
        }).join('') + '</ul>' : '') + metaBadgesHTML(s) + '</div>';
      var got = P.scores[s.id];
      h += '<div class="score-row"><span class="lb">逐分自评（满分 ' + s.max + ' 分）：' +
        (got === undefined ? '未评' : ('<b>' + got + ' 分</b>')) + '</span>' +
        scoreButtonsHTML(s.max, got, 'practice-subj-score') + '</div>';
      h += '<div class="actions">' +
        '<button class="btn" data-act="practice-subj-prev"' + (P.i === 0 ? ' disabled' : '') + '>上一题</button>' +
        '<button class="btn primary" data-act="practice-subj-next"' + (got === undefined ? ' disabled' : '') + '>' +
        (P.i === P.qs.length - 1 ? '看结果' : '下一题') + '</button></div>';
    }
    h += '</div>';
    return h;
  }

  function subjPracticeResult() {
    var P = S.practice;
    var total = P.qs.length, got = 0, max = 0;
    P.qs.forEach(function (s) {
      max += s.max || 0;
      if (P.scores[s.id] !== undefined) got += Number(P.scores[s.id]) || 0;
    });
    var rate = max ? got / max : 0;
    var secs = Math.round(((P.finishedAt || Date.now()) - P.start) / 1000);
    var cls = rate >= 0.8 ? 'ok' : (rate >= 0.6 ? 'mid' : 'bad');

    var h = '<div class="stack">';
    h += '<div class="score-hero"><div class="n ' + cls + '">' + Math.round(got) +
      '<span style="font-size:20px"> / ' + max + '</span></div>' +
      '<div class="l">主观题练习 ' + total + ' 题 · 得分率 ' + pct(rate) + '% · 用时 ' + E.fmtClock(secs) + '</div></div>';
    h += '<div class="kv">' +
      '<div class="cell"><b>' + total + '</b><span>题量</span></div>' +
      '<div class="cell"><b>' + Math.round(got) + ' / ' + max + '</b><span>自评得分</span></div>' +
      '<div class="cell"><b>' + pct(rate) + '%</b><span>得分率</span></div>' +
      '<div class="cell"><b>' + E.fmtClock(secs) + '</b><span>用时</span></div></div>';
    h += '<button class="btn primary lg wide" data-act="practice-again">再来一组</button>';
    h += '<div class="row"><button class="btn grow" data-act="practice-reset">重选章节</button>' +
      '<a class="btn grow" href="' + href('exam') + '">去模拟考</a>' +
      '<button class="btn grow" data-act="practice-home">回首页</button></div>';
    h += '</div>';
    return h;
  }

  function practiceSetup() {
    var stMode = S.setup.status || 'active';
    var visibleChs = stMode === 'all' ? chapters() : activeChapters();
    var validChSet = {};
    visibleChs.forEach(function (c) { validChSet[Number(c.ch)] = 1; });
    var chs = (S.setup.chapters || []).filter(function (c) { return !!validChSet[Number(c)]; });
    S.setup.chapters = chs;
    var objTotal = allQuestions().filter(function (q) { return E.matchStatus(q, stMode); }).length;
    var subjTotal = allSubjectives().filter(function (s) { return E.matchStatus(s, stMode); }).length;
    var activeObjTotal = allQuestions().filter(function (q) { return E.matchStatus(q, 'active'); }).length;
    var activeSubjTotal = allSubjectives().filter(function (s) { return E.matchStatus(s, 'active'); }).length;
    var h = '<div class="stack">';
    var pd = DB.practiceDraft;
    if (pd && Array.isArray(pd.qids) && pd.qids.length && pd.i < pd.qids.length) {
      var answeredN = pd.kind === 'subj'
        ? Object.keys(pd.scores || {}).length
        : Object.keys(pd.resp || {}).length;
      h += '<div class="card tight" style="border-color:var(--primary);background:var(--primary-soft)">' +
        '<div class="row"><div class="grow"><strong>有未完成的练习</strong>' +
        '<div class="hint">已答 ' + answeredN + ' / ' + pd.qids.length + ' 题（' + esc(pd.title || '练习') + '）</div></div>' +
        '<button class="btn primary sm" data-act="resume-practice">继续练习</button>' +
        '<button class="btn danger sm" data-act="discard-practice">放弃</button></div></div>';
    }

    h += '<div class="seg-tabs">' +
      '<button class="seg-tab' + (S.setup.mode === 'obj' ? ' active' : '') + '" data-act="setup-mode" data-mode="obj">客观题（' + activeObjTotal + ' 题）</button>' +
      '<button class="seg-tab' + (S.setup.mode === 'subj' ? ' active' : '') + '" data-act="setup-mode" data-mode="subj">主观题（' + activeSubjTotal + ' 题）</button>' +
      '</div>';

    h += '<div class="card"><div class="filter-group"><div class="filter-label">训练范围<span>默认聚焦提纲核心与优先题</span></div>' +
      '<div class="chips">' +
      [['active', '核心在练（默认）'], ['priority', '高频优先'], ['all', '全部（含归档）']].map(function (st) {
        return '<button class="chip-pick' + (stMode === st[0] ? ' on' : '') + '" data-act="pick-status" data-status="' + st[0] + '">' + st[1] + '</button>';
      }).join('') + '</div></div>';

    h += '<div class="filter-group"><div class="filter-label">选择章节<span>可多选，不选=全部</span></div>' +
      '<div class="chips">' + visibleChs.map(function (c) {
        var on = chs.indexOf(Number(c.ch)) >= 0;
        return '<button class="chip-pick' + (on ? ' on' : '') + '" data-act="pick-ch" data-ch="' + c.ch + '">' +
          esc(chShort(c.ch)) + '</button>';
      }).join('') + '</div></div>';

    if (S.setup.mode === 'subj') {
      var subPoolN = allSubjectives().filter(function (s) {
        return (!chs.length || chs.indexOf(Number(s.ch)) >= 0) &&
          S.setup.subTypes.indexOf(s.type) >= 0 &&
          E.matchStatus(s, stMode);
      }).length;
      h += '<div class="filter-group"><div class="filter-label">主观题型与数量<span>当前符合 ' + subPoolN + ' 题</span></div>' +
        '<div class="chips">' +
        [['term', '名词解释'], ['calc', '计算题'], ['short', '简答题']].map(function (t) {
          var on = S.setup.subTypes.indexOf(t[0]) >= 0;
          return '<button class="chip-pick' + (on ? ' on' : '') + '" data-act="pick-subtype" data-type="' + t[0] + '">' + t[1] + '</button>';
        }).join('') + '</div>' +
        '<div class="chips mt12">' + [[5, '5 题'], [10, '10 题'], ['all', '全部（' + subPoolN + ' 题）']].map(function (n) {
          return '<button class="chip-pick' + (S.setup.subCount === n[0] ? ' on' : '') + '" data-act="pick-subcount" data-n="' + n[0] + '">' + n[1] + '</button>';
        }).join('') + '</div></div></div>';

      var subPlanN = S.setup.subCount === 'all' ? subPoolN : Math.min(subPoolN, S.setup.subCount);
      var subBtnLabel = subPoolN === 0
        ? '当前筛选无符合主观题'
        : ('开始主观题练习（' + subPlanN + ' 题）');
      h += '<div class="sticky-cta">' +
        '<button class="btn primary lg wide" data-act="start-subj-practice"' + (subPoolN === 0 ? ' disabled' : '') + '>' + subBtnLabel + '</button>' +
        '</div>';
    } else {
      var objPoolN = allQuestions().filter(function (q) {
        return (!chs.length || chs.indexOf(Number(q.ch)) >= 0) &&
          S.setup.types.indexOf(q.type) >= 0 &&
          E.matchStatus(q, stMode);
      }).length;
      h += '<div class="filter-group"><div class="filter-label">题型与数量<span>当前符合 ' + objPoolN + ' 题</span></div>' +
        '<div class="chips">' +
        [['mc', '单选题'], ['tf', '判断题']].map(function (t) {
          var on = S.setup.types.indexOf(t[0]) >= 0;
          return '<button class="chip-pick' + (on ? ' on' : '') + '" data-act="pick-type" data-type="' + t[0] + '">' + t[1] + '</button>';
        }).join('') + '</div>' +
        '<div class="chips mt12">' + [10, 15, 20, 30].map(function (n) {
          return '<button class="chip-pick' + (S.setup.count === n ? ' on' : '') + '" data-act="pick-count" data-n="' + n + '">' + n + ' 题</button>';
        }).join('') + '</div></div></div>';

      var objPlanN = Math.min(objPoolN, S.setup.count);
      var objBtnLabel = objPoolN === 0
        ? '当前筛选无符合题目'
        : ('开始练习（' + objPlanN + ' 题）');
      var wrongN = currentWrongs().length;
      h += '<div class="sticky-cta">' +
        '<button class="btn primary lg wide" data-act="start-practice"' + (objPoolN === 0 ? ' disabled' : '') + '>' + objBtnLabel + '</button>' +
        (wrongN ? '<button class="btn wide" data-act="start-wrong">只练错题（' + wrongN + ' 题）</button>' : '') +
        '</div>';
    }
    h += '</div>';
    return h;
  }

  function practiceResult() {
    var P = S.practice;
    var okMap = P.okMap || {};
    var total = P.qs.length, correct = 0;
    var tags = {};
    P.qs.forEach(function (q) {
      if (okMap[q.id]) correct++;
      if (!okMap[q.id] && q.tag) tags[q.tag] = (tags[q.tag] || 0) + 1;
    });
    var rate = total ? correct / total : 0;
    var secs = Math.round(((P.finishedAt || Date.now()) - P.start) / 1000);
    var weakList = Object.keys(tags).sort(function (a, b) { return tags[b] - tags[a]; }).slice(0, 5);
    var cls = rate >= 0.8 ? 'ok' : (rate >= 0.6 ? 'mid' : 'bad');

    var h = '<div class="stack">';
    h += '<div class="score-hero"><div class="n ' + cls + '">' + pct(rate) + '<span style="font-size:20px">%</span></div>' +
      '<div class="l">答对 ' + correct + ' / ' + total + ' 题 · 用时 ' + E.fmtClock(secs) + '</div></div>';

    h += '<div class="kv">' +
      '<div class="cell"><b>' + total + '</b><span>题量</span></div>' +
      '<div class="cell"><b style="color:var(--jade)">' + correct + '</b><span>答对</span></div>' +
      '<div class="cell"><b style="color:var(--vermilion)">' + (total - correct) + '</b><span>答错</span></div>' +
      '<div class="cell"><b>' + E.fmtClock(total ? secs / total : 0) + '</b><span>平均每题</span></div></div>';

    if (weakList.length) {
      h += '<div class="card"><div class="card-head"><h3>本次薄弱考点</h3><span class="sub">建议重点回看</span></div>' +
        '<div class="list">' + weakList.map(function (t) {
          return '<div class="item"><div class="txt"><div class="stem">' + esc(t) + '</div>' +
            '<div class="meta">错 ' + tags[t] + ' 题</div></div></div>';
        }).join('') + '</div></div>';
    }

    h += '<button class="btn primary lg wide" data-act="practice-again">再来一组</button>';
    h += '<div class="row"><button class="btn grow" data-act="practice-reset">重选章节</button>' +
      '<a class="btn grow" href="' + href('wrong') + '">看错题本</a>' +
      '<button class="btn grow" data-act="practice-home">回首页</button></div>';
    h += '</div>';
    return h;
  }

  function answerPractice(resp) {
    var P = S.practice;
    var q = P.qs[P.i];
    if (P.resp[q.id] !== undefined) return;
    P.resp[q.id] = resp;
    var ok = E.isCorrect(q, resp);
    P.graded[q.id] = true;
    P.okMap = P.okMap || {};
    P.okMap[q.id] = ok;
    DB.history.push({ qid: q.id, ch: q.ch, tag: q.tag || '', ok: ok, ts: Date.now(), mode: 'practice' });
    if (DB.history.length > 5000) DB.history = DB.history.slice(-3000);
    savePracticeDraft();
    render();
  }

  function nextPractice() {
    var P = S.practice;
    if (!P) return;
    P.i++;
    P.focusI = null;
    if (P.i >= P.qs.length) {
      P.finishedAt = Date.now();
      clearPracticeDraft();
      autoCheckTodayPlan(P.title === '错题重做' ? 'wrong' : 'practice', P.qs.length);
    } else {
      savePracticeDraft();
    }
    render();
  }

  function bindKeys() {
    if (S._keysBound) return;
    S._keysBound = true;
    document.addEventListener('keydown', function (e) {
      if (S.modal) {
        if (e.key === 'Escape') { closeModal(); e.preventDefault(); }
        else if (e.key === 'Enter') {
          var okBtn = $('.modal-card [data-act="modal-ok"]');
          if (okBtn) { okBtn.click(); e.preventDefault(); }
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (S.route === 'practice' && S.practice && S.practice.kind !== 'subj') {
        if (!$('.qstem')) return;
        var P = S.practice;
        if (P.i >= P.qs.length) return;
        var q = P.qs[P.i];
        var graded = P.graded[q.id];
        var k = e.key.toLowerCase();
        if (!graded) {
          if (q.type === 'mc' && ['a', 'b', 'c', 'd'].indexOf(k) >= 0) {
            answerPractice(['a', 'b', 'c', 'd'].indexOf(k)); e.preventDefault();
          } else if (q.type === 'mc' && ['1', '2', '3', '4'].indexOf(k) >= 0) {
            answerPractice(Number(k) - 1); e.preventDefault();
          } else if (q.type === 'mc' && (e.key === 'ArrowDown' || e.key === 'ArrowRight')) {
            var optN = (q.options || []).length || 4;
            P.focusI = (P.focusI === null || P.focusI === undefined) ? 0 : (P.focusI + 1) % optN;
            render(); e.preventDefault();
          } else if (q.type === 'mc' && (e.key === 'ArrowUp' || e.key === 'ArrowLeft')) {
            var optN2 = (q.options || []).length || 4;
            P.focusI = (P.focusI === null || P.focusI === undefined) ? optN2 - 1 : (P.focusI - 1 + optN2) % optN2;
            render(); e.preventDefault();
          } else if (q.type === 'mc' && (e.key === 'Enter' || e.key === ' ') && P.focusI !== null && P.focusI !== undefined) {
            answerPractice(P.focusI); e.preventDefault();
          } else if (q.type === 'tf' && (k === 't' || k === '1' || e.key === 'ArrowLeft')) {
            answerPractice(true); e.preventDefault();
          } else if (q.type === 'tf' && (k === 'f' || k === '2' || e.key === 'ArrowRight')) {
            answerPractice(false); e.preventDefault();
          }
        } else if (e.key === 'Enter' || e.key === ' ') {
          nextPractice(); e.preventDefault();
        }
        return;
      }

      if (S.route === 'cards' && S.flash) {
        var F = S.flash;
        if (F.i >= F.deck.length) return;
        if (e.key === ' ' || e.key === 'Enter') {
          F.flipped = !F.flipped;
          render();
          e.preventDefault();
        } else if (F.flipped && (e.key === 'ArrowLeft' || e.key === '1')) {
          markCard(false);
          e.preventDefault();
        } else if (F.flipped && (e.key === 'ArrowRight' || e.key === '2')) {
          markCard(true);
          e.preventDefault();
        }
        return;
      }

      if (S.route === 'exam' && S.exam && S.exam.phase === 'obj') {
        var X = S.exam;
        var eq = X.objective[X.objI];
        if (!eq) return;
        var ek = e.key.toLowerCase();
        if (eq.type === 'mc' && ['a', 'b', 'c', 'd'].indexOf(ek) >= 0) {
          var idxMc = ['a', 'b', 'c', 'd'].indexOf(ek);
          if (idxMc < (eq.options || []).length) {
            X.resp[eq.id] = idxMc; saveDraft(); render(); e.preventDefault();
          }
        } else if (eq.type === 'mc' && ['1', '2', '3', '4'].indexOf(ek) >= 0) {
          var idxN = Number(ek) - 1;
          if (idxN < (eq.options || []).length) {
            X.resp[eq.id] = idxN; saveDraft(); render(); e.preventDefault();
          }
        } else if (eq.type === 'tf' && (ek === 't' || ek === '1')) {
          X.resp[eq.id] = true; saveDraft(); render(); e.preventDefault();
        } else if (eq.type === 'tf' && (ek === 'f' || ek === '2')) {
          X.resp[eq.id] = false; saveDraft(); render(); e.preventDefault();
        } else if (e.key === 'ArrowLeft' && X.objI > 0) {
          X.objI--; saveDraft(); render(); e.preventDefault();
        } else if ((e.key === 'ArrowRight' || e.key === 'Enter') && X.objI < X.objective.length - 1) {
          X.objI++; saveDraft(); render(); e.preventDefault();
        }
      }
    });
  }

  /* ================= 模拟考 ================= */
  function startExam() {
    var ex = E.buildExam(D);
    S.exam = {
      phase: 'obj', objI: 0, subjI: 0, gradeI: 0,
      objective: ex.objective, subjectives: ex.subjectives,
      resp: {}, answers: {}, scores: {}, started: Date.now(),
      deadline: Date.now() + E.EXAM.seconds * 1000, usedSec: null
    };
    saveDraft();
    go('exam');
  }

  function saveDraft() {
    if (!DB) return;
    if (!S.exam) { DB.examDraft = null; save(); return; }
    if (S.exam.phase === 'result') { DB.examDraft = null; save(); return; }
    var remainingMs = S.exam.phase === 'grade' ? 0 : Math.max(0, (S.exam.deadline || 0) - Date.now());
    DB.examDraft = {
      phase: S.exam.phase, objI: S.exam.objI, subjI: S.exam.subjI, gradeI: S.exam.gradeI || 0,
      objective: S.exam.objective, subjectives: S.exam.subjectives,
      resp: S.exam.resp, answers: S.exam.answers, scores: S.exam.scores,
      started: S.exam.started, deadline: S.exam.deadline,
      remainingMs: remainingMs, usedSec: S.exam.usedSec
    };
    save();
  }

  function resumeExam() {
    var d = DB.examDraft;
    if (!d) return;
    if (d.phase === 'grade') {
      S.exam = {
        phase: 'grade', objI: d.objI || 0, subjI: d.subjI || 0, gradeI: d.gradeI || 0,
        objective: d.objective, subjectives: d.subjectives,
        resp: d.resp || {}, answers: d.answers || {}, scores: d.scores || {},
        started: d.started, deadline: Date.now(), usedSec: typeof d.usedSec === 'number' ? d.usedSec : (E.EXAM.seconds || 5400)
      };
      saveDraft();
      go('exam');
      return;
    }
    var rem = typeof d.remainingMs === 'number'
      ? d.remainingMs
      : Math.max(0, (d.deadline || 0) - Date.now());
    if (rem <= 0) {
      toast('上次模拟考已超时，请选择进入自评或放弃');
      render();
      return;
    }
    S.exam = {
      phase: d.phase, objI: d.objI, subjI: d.subjI, gradeI: d.gradeI || 0,
      objective: d.objective, subjectives: d.subjectives,
      resp: d.resp || {}, answers: d.answers || {}, scores: d.scores || {},
      started: d.started, deadline: Date.now() + rem, usedSec: null
    };
    saveDraft();
    go('exam');
  }

  function enterExamGrade(usedOverride) {
    var X = S.exam;
    if (!X) return;
    stopTimer();
    var totalSec = E.EXAM.seconds || 5400;
    if (typeof usedOverride === 'number') {
      X.usedSec = E.clamp(usedOverride, 0, totalSec);
    } else {
      var leftSec = X.deadline ? Math.max(0, Math.round((X.deadline - Date.now()) / 1000)) : 0;
      X.usedSec = E.clamp(totalSec - leftSec, 0, totalSec);
    }
    X.phase = 'grade';
    X.gradeI = 0;
    saveDraft();
    render();
  }

  function viewExam() {
    if (!S.exam) return examIntro();
    if (S.exam.phase === 'result') return examResult();
    if (S.exam.phase === 'obj') return examObjective();
    if (S.exam.phase === 'subj') return examSubjective();
    return examGrade();
  }

  function examIntro() {
    var draft = DB.examDraft;
    var ex = E.EXAM, pts = ex.points || {};
    var mcPts = pts.mc || 2, tfPts = pts.tf || 2, termPts = pts.term || 4, calcPts = pts.calc || 10, shortPts = pts.short || 7;
    var objMax = ex.mc * mcPts + ex.tf * tfPts;
    var subMax = ex.term * termPts + ex.calc * calcPts + ex.short * shortPts;
    var totalMax = objMax + subMax;
    var mins = Math.round((ex.seconds || 5400) / 60);

    var h = '<div class="stack">';
    h += '<div class="card"><div class="card-head"><h3>模拟考结构</h3><span class="sub">满分 ' + totalMax + ' 分 · 限时 ' + mins + ' 分钟</span></div>' +
      '<div class="list">' +
      examRow('一、单项选择题', ex.mc + ' 题 × ' + mcPts + ' 分', (ex.mc * mcPts) + ' 分', '自动判分') +
      examRow('二、判断题', ex.tf + ' 题 × ' + tfPts + ' 分', (ex.tf * tfPts) + ' 分', '自动判分') +
      examRow('三、名词解释', ex.term + ' 题 × ' + termPts + ' 分', (ex.term * termPts) + ' 分', '交卷后对照自评') +
      examRow('四、计算题', ex.calc + ' 题 × ' + calcPts + ' 分', (ex.calc * calcPts) + ' 分', '交卷后对照自评') +
      examRow('五、简答题', ex.short + ' 题 × ' + shortPts + ' 分', (ex.short * shortPts) + ' 分', '交卷后对照自评') +
      '</div></div>';
    h += '<div class="card tight"><div class="hint">计时作答期间不可看参考答案；点击「结束答题 · 交卷自评」停表后，再对照得分点对主观题逐分自评。中途可随时「暂停保存」。</div></div>';
    if (draft) {
      if (draft.phase === 'grade') {
        h += '<button class="btn primary lg wide" data-act="resume-exam">继续上次待自评的考试（已完成作答）</button>' +
          '<button class="btn wide danger" data-act="discard-exam">放弃上次考试</button>';
      } else {
        var rem = typeof draft.remainingMs === 'number'
          ? draft.remainingMs
          : Math.max(0, (draft.deadline || 0) - Date.now());
        if (rem > 0) {
          h += '<button class="btn primary lg wide" data-act="resume-exam">继续上次未完成的考试（剩余 ' + E.fmtClock(Math.round(rem / 1000)) + '）</button>' +
            '<button class="btn wide danger" data-act="discard-exam">放弃上次考试</button>';
        } else {
          h += '<div class="card tight" style="border-color:var(--amber);background:var(--amber-soft)">' +
            '<div class="hint" style="color:var(--amber)"><b>上次模拟考已超时</b>，你可以直接进入主观题自评并出分，或放弃后重新开考。</div></div>' +
            '<button class="btn primary lg wide" data-act="submit-expired-exam">进入主观题自评并交卷</button>' +
            '<button class="btn wide danger" data-act="discard-exam">放弃上次考试</button>';
        }
      }
    } else {
      h += '<button class="btn primary lg wide" data-act="start-exam">开始模拟考</button>';
    }
    h += '</div>';
    return h;
  }

  function examRow(a, b, c, d) {
    return '<div class="item"><div class="txt"><div class="stem">' + esc(a) + '</div>' +
      '<div class="meta"><span>' + esc(b) + '</span><span>' + esc(c) + '</span><span>' + esc(d) + '</span></div></div></div>';
  }

  function examObjective() {
    var X = S.exam, q = X.objective[X.objI];
    var picked = X.resp[q.id];
    var h = '<div class="qwrap">';
    h += '<div class="exam-head"><div class="grow"><div class="hint">客观题 ' + (X.objI + 1) + ' / ' + X.objective.length + '（点题号可跳题）</div>' +
      '<div class="dots dots-nav">' + X.objective.map(function (x, i) {
        var cls = (i === X.objI ? ' cur' : (X.resp[x.id] !== undefined ? ' ok' : ''));
        return '<button type="button" class="dot-btn' + cls + '" data-act="ex-jump" data-i="' + i + '" title="第 ' + (i + 1) + ' 题" aria-label="第 ' + (i + 1) + ' 题">' + (i + 1) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="exam-head-right"><div class="timer" id="timer">--:--</div>' +
      '<button class="btn sm" data-act="pause-exam">暂停保存</button></div></div>';

    h += '<div class="qmeta"><span class="chip accent">' + esc(chShort(q.ch)) + '</span>' +
      '<span class="chip">' + (q.type === 'mc' ? '单选' : '判断') + '</span>' +
      '<span class="counter">' + (X.objI + 1) + ' / ' + X.objective.length + '</span></div>';
    h += '<div class="qstem">' + rich(q.stem) + '</div>';
    h += '<div class="opts">';
    if (q.type === 'mc') {
      (q.options || []).forEach(function (op, i) {
        h += '<button class="opt' + (i === Number(picked) ? ' sel' : '') + '" data-act="ex-pick" data-i="' + i + '">' +
          '<span class="mk">' + E.letter(i) + '</span><span>' + rich(op) + '</span></button>';
      });
    } else {
      [true, false].forEach(function (v) {
        h += '<button class="opt' + (v === E.toBool(picked) ? ' sel' : '') + '" data-act="ex-pick" data-tf="' + v + '">' +
          '<span class="mk">' + (v ? '√' : '×') + '</span><span>' + (v ? '正确' : '错误') + '</span></button>';
      });
    }
    h += '</div>';
    h += '<div class="actions">' +
      '<button class="btn" data-act="ex-prev"' + (X.objI === 0 ? ' disabled' : '') + '>上一题</button>' +
      '<button class="btn primary" data-act="ex-next">' + (X.objI === X.objective.length - 1 ? '进入主观题' : '下一题') + '</button></div>';
    h += '<div class="hint mt12">考试模式不显示对错，交卷后统一判分；支持按 A–D / T–F 作答、← / → 切题，可点击「暂停保存」随时中断。</div>';
    h += '</div>';
    return h;
  }

  function examSubjective() {
    var X = S.exam, s = X.subjectives[X.subjI];
    var ans = X.answers[s.id] || '';
    var h = '<div class="qwrap">';
    h += '<div class="exam-head"><div class="grow"><div class="hint">主观题作答 ' + (X.subjI + 1) + ' / ' + X.subjectives.length + '（点题号可跳题）</div>' +
      '<div class="dots dots-nav subj-grid">' + X.subjectives.map(function (x, i) {
        var answered = (X.answers[x.id] || '').trim().length > 0;
        var cls = (i === X.subjI ? ' cur' : (answered ? ' ok' : ''));
        return '<button type="button" class="dot-btn' + cls + '" data-act="subj-jump" data-i="' + i + '" title="第 ' + (i + 1) + ' 题" aria-label="第 ' + (i + 1) + ' 题">' + (i + 1) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="exam-head-right"><div class="timer" id="timer">--:--</div>' +
      '<button class="btn sm" data-act="pause-exam">暂停保存</button></div></div>';

    h += '<div class="qmeta"><span class="chip accent">' + esc(chShort(s.ch)) + '</span>' +
      '<span class="chip">' + typeName(s.type) + '</span>' +
      '<span class="chip sm">' + s.max + ' 分</span></div>';
    h += '<div class="qstem">' + rich(s.stem) + '</div>';
    h += '<textarea class="self-box" data-act="subj-input" placeholder="在这里写下你的解答思路或计算步骤（提交答卷后统一对照参考答案逐分自评）">' + esc(ans) + '</textarea>';
    h += '<div class="actions">' +
      (X.subjI === 0
        ? '<button class="btn" data-act="subj-to-obj">返回检查客观题</button>'
        : '<button class="btn" data-act="subj-prev">上一题</button>') +
      '<button class="btn primary" data-act="subj-next">' +
      (X.subjI === X.subjectives.length - 1 ? '结束答题 · 交卷自评' : '下一题') + '</button></div>';
    h += '<div class="hint mt12">计时作答阶段不可查看参考答案；点击「结束答题 · 交卷自评」停表后即可逐分自评。</div>';
    h += '</div>';
    return h;
  }

  function examGrade() {
    var X = S.exam;
    var gi = E.clamp(X.gradeI || 0, 0, Math.max(0, X.subjectives.length - 1));
    X.gradeI = gi;
    var s = X.subjectives[gi];
    var ans = (X.answers[s.id] || '').trim();
    var got = X.scores[s.id];

    var h = '<div class="qwrap">';
    h += '<div class="exam-head"><div class="grow"><div class="hint">交卷自评 ' + (gi + 1) + ' / ' + X.subjectives.length + '（点题号可跳题）</div>' +
      '<div class="dots dots-nav">' + X.subjectives.map(function (x, i) {
        var cls = (i === gi ? ' cur' : (X.scores[x.id] !== undefined ? ' ok' : ''));
        return '<button type="button" class="dot-btn' + cls + '" data-act="grade-jump" data-i="' + i + '" title="第 ' + (i + 1) + ' 题" aria-label="第 ' + (i + 1) + ' 题">' + (i + 1) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="exam-head-right"><span class="phase-badge">计时已停 · 用时 ' + E.fmtClock(X.usedSec || 0) + '</span></div></div>';

    h += '<div class="qmeta"><span class="chip accent">' + esc(chShort(s.ch)) + '</span>' +
      '<span class="chip">' + typeName(s.type) + '</span>' +
      '<span class="chip sm">' + s.max + ' 分</span></div>';
    h += '<div class="qstem">' + rich(s.stem) + '</div>';
    h += '<div class="card tight"><div class="hint"><b>你的作答：</b>' +
      (ans ? esc(ans) : '（未填写文字作答，若已在草稿纸完成请对照下方得分点自评）') + '</div></div>';
    h += '<div class="model"><span class="h">参考答案与得分点</span>' + rich(s.model || '') +
      (s.points && s.points.length ? '<ul class="points">' + s.points.map(function (p) {
        return '<li>' + rich(p) + '</li>';
      }).join('') + '</ul>' : '') + metaBadgesHTML(s) + '</div>';
    h += '<div class="score-row"><span class="lb">逐分自评（满分 ' + s.max + ' 分）：' +
      (got === undefined ? '未评' : ('<b>' + got + ' 分</b>')) + '</span>' +
      scoreButtonsHTML(s.max, got, 'subj-score') + '</div>';
    h += '<div class="actions">' +
      '<button class="btn ghost" data-act="grade-prev"' + (gi === 0 ? ' disabled' : '') + '>上一题</button>' +
      '<button class="btn primary" data-act="grade-next"' + (got === undefined ? ' disabled' : '') + '>' +
      (gi === X.subjectives.length - 1 ? '提交成绩' : '下一题') + '</button></div>';
    h += '</div>';
    return h;
  }

  function typeName(t) {
    return { term: '名词解释', calc: '计算题', short: '简答题' }[t] || t;
  }

  function examResult() {
    var X = S.exam;
    var r = E.scoreExam(X, { resp: X.resp, scores: X.scores });
    var g = E.gradeOf(r.total);
    var h = '<div class="stack">';
    h += '<div class="score-hero"><div class="n ' + g.cls + '">' + Math.round(r.total) +
      '<span style="font-size:18px;font-weight:600"> / ' + r.max + '</span></div>' +
      '<div class="l">' + g.label + ' · ' + esc(g.tip) + '</div></div>';

    var usedSec = typeof X.usedSec === 'number' ? X.usedSec : Math.round((X.deadline - X.started) / 1000);
    h += '<div class="kv">' +
      '<div class="cell"><b>' + r.objScore + ' / ' + r.objMax + '</b><span>客观题（自动）</span></div>' +
      '<div class="cell"><b>' + Math.round(r.subScore) + ' / ' + r.subMax + '</b><span>主观题（自评）</span></div>' +
      '<div class="cell"><b>' + r.objCorrect + ' / ' + r.objTotal + '</b><span>客观题答对</span></div>' +
      '<div class="cell"><b>' + E.fmtClock(usedSec) + '</b><span>用时</span></div></div>';
    h += '<div class="hint" style="text-align:center">注：主观题为对照得分点自评，可能高估，成绩仅供参考。</div>';

    // 章节得分
    h += '<div class="card"><div class="card-head"><h3>章节得分（客观题）</h3></div>';
    Object.keys(r.byCh).map(function (k) { return r.byCh[k]; })
      .sort(function (a, b) { return a.ch - b.ch; })
      .forEach(function (c) {
        var rate = c.total ? c.correct / c.total : 0;
        h += '<div class="ch-row"><div class="name">' + esc(chShort(c.ch)) + '</div>' +
          '<div class="bar ' + (rate >= 0.75 ? 'ok' : (rate < 0.6 ? 'bad' : '')) + '"><i style="width:' + pct(rate) + '%"></i></div>' +
          '<div class="pct">' + c.correct + '/' + c.total + '</div></div>';
      });
    h += '</div>';

    // 错题明细
    var wrongs = r.details.filter(function (d) { return !d.ok; });
    if (wrongs.length) {
      h += '<div class="card"><div class="card-head"><h3>客观题错题（' + wrongs.length + '）</h3>' +
        '<span class="sub">已自动加入错题本</span></div><div class="list">';
      wrongs.forEach(function (d) {
        var q = findQ(d.id);
        if (!q) return;
        h += '<div class="item full"><div class="txt"><div class="stem">' + rich(q.stem) + '</div>' +
          '<div class="meta"><span class="chip sm">' + esc(chShort(q.ch)) + '</span>' +
          '<span>你的答案：' + esc(answerText(q, X.resp[q.id])) + '</span>' +
          '<span style="color:var(--jade)">正确：' + rich(E.correctLabel(q)) + '</span></div>' +
          (q.explain ? '<div class="hint mt8">' + rich(q.explain) + '</div>' : '') + metaBadgesHTML(q) + '</div></div>';
      });
      h += '</div></div>';
    }

    h += '<button class="btn primary lg wide" data-act="exam-again">再考一次</button>';
    h += '<div class="row"><a class="btn grow" href="' + href('wrong') + '">看错题本</a>' +
      '<a class="btn grow" href="' + href('stats') + '">看统计</a></div>';
    h += '</div>';
    return h;
  }

  function answerText(q, resp) {
    if (resp === undefined || resp === null) return '未作答';
    if (q.type === 'mc') return E.letter(Number(resp)) + '. ' + ((q.options || [])[Number(resp)] || '');
    var b = E.toBool(resp);
    return b === null ? '未作答' : (b ? '正确 √' : '错误 ×');
  }

  function finishExam() {
    var X = S.exam;
    stopTimer();
    var totalSec = E.EXAM.seconds || 5400;
    if (typeof X.usedSec !== 'number') {
      var leftSec = X.deadline ? Math.max(0, Math.round((X.deadline - Date.now()) / 1000)) : 0;
      X.usedSec = E.clamp(totalSec - leftSec, 0, totalSec);
    }
    var r = E.scoreExam(X, { resp: X.resp, scores: X.scores });
    // 客观题写入历史
    (X.objective || []).forEach(function (q) {
      DB.history.push({
        qid: q.id, ch: q.ch, tag: q.tag || '',
        ok: E.isCorrect(q, X.resp[q.id]), ts: Date.now(), mode: 'exam'
      });
    });
    if (DB.history.length > 5000) DB.history = DB.history.slice(-3000);
    DB.exams.push({
      ts: Date.now(), total: r.total, max: r.max,
      objScore: r.objScore, objMax: r.objMax,
      subScore: r.subScore, subMax: r.subMax
    });
    if (DB.exams.length > 50) DB.exams = DB.exams.slice(-50);
    DB.examDraft = null;
    X.phase = 'result';
    autoCheckTodayPlan('exam', 1);
    save();
    go('exam');
    render();
  }

  /* ================= 计时 ================= */
  function startTimer() {
    stopTimer();
    updateTimer();
    S.timer = setInterval(updateTimer, 1000);
  }
  function stopTimer() {
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
  }
  function updateTimer() {
    var el = $('#timer');
    if (!el || !S.exam) return;
    var left = Math.max(0, Math.round((S.exam.deadline - Date.now()) / 1000));
    el.textContent = E.fmtClock(left);
    el.className = 'timer' + (left <= 180 ? ' danger' : (left <= 600 ? ' warn' : ''));
    if (left <= 0) {
      stopTimer();
      if (S.exam.phase === 'obj' || S.exam.phase === 'subj') {
        toast('时间到，计时已停止，请对照参考答案完成主观题自评');
        enterExamGrade(E.EXAM.seconds || 5400);
      }
    }
  }

  /* ================= 错题本 ================= */
  function viewWrong() {
    var wrongs = currentWrongs();
    var h = '<div class="stack">';
    h += '<div class="card tight"><div class="row"><div class="grow">' +
      '<div class="stat-value"><strong class="c-vermilion">' + wrongs.length + '</strong><span>题待清</span></div>' +
      '<div class="hint">默认隐藏答案防剧透，答对一次即移出错题本</div></div>' +
      (wrongs.length
        ? '<button class="btn sm" data-act="wrong-toggle-all">' + (S.wrongRevealAll ? '全部隐藏' : '全部显示答案') + '</button>' +
          '<button class="btn primary" data-act="redo-wrong">重做错题</button>'
        : '') +
      '</div></div>';

    if (!wrongs.length) {
      h += '<div class="empty"><span class="e">🎉</span>错题本是空的——继续保持！<br>' +
        '<span class="hint">做错的题会自动出现在这里。</span></div>';
      return h;
    }

    var byCh = {};
    wrongs.forEach(function (w) { (byCh[w.ch] = byCh[w.ch] || []).push(w); });
    Object.keys(byCh).sort(function (a, b) { return a - b; }).forEach(function (ch) {
      h += '<div class="card"><div class="card-head"><h3>' + esc(chShort(ch)) + '</h3>' +
        '<span class="sub">' + byCh[ch].length + ' 题</span></div><div class="list">';
      byCh[ch].forEach(function (w) {
        var q = findQ(w.qid);
        var revealed = S.wrongRevealAll || !!S.wrongReveal[q.id];
        h += '<div class="item full"><div class="txt"><div class="stem">' + rich(q.stem) + '</div>' +
          '<div class="meta"><span class="chip sm">' + (q.type === 'mc' ? '单选' : '判断') + '</span>' +
          '<button class="btn ghost sm" data-act="wrong-toggle-one" data-qid="' + esc(q.id) + '">' +
          (revealed ? '收起答案' : '查看答案') + '</button></div>';
        if (revealed) {
          h += '<div class="wrong-ans-box">' +
            (q.type === 'mc' && q.options && q.options.length
              ? '<div class="hint" style="margin-bottom:6px">' + q.options.map(function (op, oi) {
                  return rich(E.letter(oi) + '. ' + op);
                }).join('<br>') + '</div>'
              : '') +
            (q.tag ? '<span class="chip sm" style="margin-right:6px">' + esc(q.tag) + '</span>' : '') +
            '<span style="color:var(--jade);font-weight:600">正确：' + rich(E.correctLabel(q)) + '</span>' +
            (q.explain ? '<div class="hint mt8">' + rich(q.explain) + '</div>' : '') + metaBadgesHTML(q) + '</div>';
        }
        h += '</div></div>';
      });
      h += '</div></div>';
    });
    return h;
  }

  /* ================= 闪卡 ================= */
  function markCard(known) {
    var F = S.flash;
    if (!F || F.i >= F.deck.length) return;
    var card = F.deck[F.i];
    if (known) { F.known++; DB.flashMark[card.id + ':' + card.front] = 1; }
    else { F.unknown++; delete DB.flashMark[card.id + ':' + card.front]; }
    F.i++; F.flipped = false;
    if (F.i >= F.deck.length) autoCheckTodayPlan('cards', F.deck.length);
    save(); render();
  }

  function viewCards() {
    var allCards = (D.cards || []);
    if (!allCards.length) return '<div class="empty"><span class="e">🃏</span>暂无闪卡数据</div>';
    var chFilter = Number(S.flashCh) || 0;
    var cards = chFilter ? allCards.filter(function (c) { return Number(c.ch) === chFilter; }) : allCards;
    if (!cards.length) { chFilter = 0; S.flashCh = 0; cards = allCards; }
    var due = cards.filter(function (c) { return !DB.flashMark[c.id + ':' + c.front]; });
    var knownTotal = cards.length - due.length;
    var allDone = due.length === 0;
    var activePool = allDone ? cards : due;
    if (!S.flash) {
      var deck = E.shuffle(activePool, E.mulberry32(Date.now()));
      if (!S.flashAll) deck = deck.slice(0, CARD_LIMIT);
      S.flash = { deck: deck, i: 0, flipped: false, known: 0, unknown: 0 };
    }
    var F = S.flash;
    if (F.i >= F.deck.length) return flashResult();
    var c = F.deck[F.i];

    var h = '<div class="stack">';
    var cardChs = chapters().filter(function (chObj) {
      return allCards.some(function (x) { return Number(x.ch) === Number(chObj.ch); });
    });
    if (cardChs.length > 1) {
      h += '<div class="chips">' +
        '<button class="chip-pick' + (!chFilter ? ' on' : '') + '" data-act="cards-ch" data-ch="0">全部（' + allCards.length + '）</button>' +
        cardChs.map(function (chObj) {
          var on = Number(chObj.ch) === chFilter;
          return '<button class="chip-pick' + (on ? ' on' : '') + '" data-act="cards-ch" data-ch="' + chObj.ch + '">' +
            esc(chShort(chObj.ch)) + '</button>';
        }).join('') + '</div>';
    }
    if (cards.length > CARD_LIMIT || knownTotal > 0) {
      h += '<div class="row">' +
        (cards.length > CARD_LIMIT
          ? '<div class="seg-tabs grow">' +
            '<button class="seg-tab' + (!S.flashAll ? ' active' : '') + '" data-act="cards-mode" data-all="0">每轮 ' + CARD_LIMIT + ' 张</button>' +
            '<button class="seg-tab' + (S.flashAll ? ' active' : '') + '" data-act="cards-mode" data-all="1">' +
            (allDone ? '全部复习' : '全部待背') + '（' + activePool.length + ' 张）</button></div>'
          : '<div class="grow"></div>') +
        (knownTotal > 0
          ? '<button class="btn ghost sm" data-act="cards-reset">重置记忆（' + knownTotal + '）</button>'
          : '') +
        '</div>';
    }
    if (allDone) {
      h += '<div class="hint">当前范围名词已全部记住，已切换为复习模式。</div>';
    }
    h += '<div class="row"><div class="grow"><div class="section-title" style="margin:0">' + esc(chShort(c.ch)) +
      '<span class="hint">本轮 ' + (F.i + 1) + '/' + F.deck.length + ' · 当前范围共 ' + cards.length + ' 张（已记住 ' + knownTotal + '/' + cards.length + '）</span></div>' +
      '<div class="bar mt8"><i style="width:' + pct(F.i / F.deck.length) + '%"></i></div></div>' +
      '<span class="chip ok">会 ' + F.known + '</span><span class="chip bad">不会 ' + F.unknown + '</span></div>';

    h += '<div class="flash-stage"><div class="flash' + (F.flipped ? ' flipped' : '') + '" data-act="flip" role="button" tabindex="0" aria-label="' + (F.flipped ? '点击返回正面' : '点击查看定义') + '">' +
      (!F.flipped
        ? '<div class="face"><div class="fp">名词</div><div class="fw">' + rich(c.front) + '</div>' +
          '<div class="tip">点击卡片查看定义 · 空格翻面</div></div>'
        : '<div class="face back"><div class="fp">定义</div><div class="fb">' + rich(c.back) + '</div>' +
          '<div class="tip">点击返回正面</div></div>') +
      '</div></div>';

    if (F.flipped) {
      h += '<div class="row"><button class="btn grow warn-solid" data-act="card-no">还不熟</button>' +
        '<button class="btn grow primary" data-act="card-yes">记住了</button></div>';
    } else {
      h += '<button class="btn primary wide" data-act="flip">翻面看定义</button>';
    }
    h += '<div class="hint center">「还不熟」的名词会在下一轮优先出现。快捷键：空格翻面 · 翻面后 ← / 1 不熟，→ / 2 记住。</div>';
    h += '</div>';
    return h;
  }

  function flashResult() {
    var F = S.flash;
    var h = '<div class="stack">';
    h += '<div class="score-hero"><div class="n ok">' + F.deck.length + '</div>' +
      '<div class="l">本轮过完 ' + F.deck.length + ' 张 · 记住 ' + F.known + ' 张 · 不熟 ' + F.unknown + ' 张</div></div>';
    h += '<button class="btn primary lg wide" data-act="cards-again">再来一轮</button>';
    h += '<a class="btn wide" href="' + href('home') + '">回首页</a>';
    h += '</div>';
    return h;
  }

  /* ================= 统计 ================= */
  function viewStats() {
    var st = E.statsFromHistory(DB.history);
    var weakC = E.weakChapters(st, 3, 0.75);
    var weakT = E.weakTags(st, 8);
    var prog = E.planProgress(D.plan, DB.planDone);
    var wrongN = currentWrongs().length;
    var planDays = planDaysCount();

    var enoughTotal = st.total.attempts >= 3;
    var h = '<div class="stack">';
    h += '<div class="kv">' +
      '<div class="cell"><b>' + st.total.attempts + '</b><span>累计答题</span></div>' +
      '<div class="cell">' + (enoughTotal ? '<b>' + pct(st.total.rate) + '%</b>' : '<b class="sm-txt">样本不足</b>') + '<span>总正确率</span></div>' +
      '<div class="cell"><b>' + wrongN + '</b><span>错题待清</span></div>' +
      '<div class="cell"><b>' + (DB.exams || []).length + '</b><span>模拟考次数</span></div></div>';

    // 诊断建议（可点击直达卡片）
    var advice = [];
    if (st.total.attempts < 20) {
      advice.push({ text: '再做 ' + (20 - st.total.attempts) + ' 题（满 20 题）即可更准地识别薄弱章节', act: 'advice-practice-20', cta: '去练习 20 题 →' });
    }
    if (weakC.length) {
      advice.push({
        text: '最薄弱：' + weakC.map(function (c) { return chShort(c.ch) + '（' + pct(c.rate) + '%）'; }).join('、'),
        act: 'advice-practice-ch', ch: weakC[0].ch, cta: '专练这一章 →'
      });
    } else if (st.total.attempts >= 20) {
      advice.push({ text: '已测章节正确率都在 75% 及以上，建议来一次全真模拟考检验综合能力', href: href('exam'), cta: '去模拟考 →' });
    }
    if (weakT.length) {
      var topWeak = weakT.slice(0, 3);
      var allSmall = topWeak.every(function (t) { return t.attempts <= 3; });
      advice.push({
        text: '高频失分考点：' + topWeak.map(function (t) { return t.tag; }).join('、') + (allSmall ? '（样本较少）' : ''),
        href: wrongN ? href('wrong') : href('practice'), cta: wrongN ? '清错题 →' : '去巩固 →'
      });
    }
    if (prog.rate < 0.3) {
      advice.push({ text: '打卡进度 ' + pct(prog.rate) + '%，按 D' + Math.min(planDays, todayNum()) + ' 的任务推进', href: href('plan'), cta: '去打卡 →' });
    }
    if (!advice.length) {
      advice.push({ text: '状态不错，保持每天 10 题 + 每周一次模拟考', act: 'advice-practice-20', cta: '继续刷题 →' });
    }

    h += '<div class="card"><div class="card-head"><h3>下一步建议</h3></div><div class="list">' +
      advice.map(function (a) {
        if (a.act) {
          return '<button type="button" class="advice-card" data-act="' + a.act + '"' + (a.ch ? ' data-ch="' + a.ch + '"' : '') + '>' +
            '<span>' + esc(a.text) + '</span><span class="advice-cta">' + esc(a.cta) + '</span></button>';
        }
        return '<a class="advice-card" href="' + a.href + '"><span>' + esc(a.text) + '</span><span class="advice-cta">' + esc(a.cta) + '</span></a>';
      }).join('') +
      '</div></div>';

    // 章节
    h += '<div class="card"><div class="card-head"><h3>各章正确率</h3><span class="sub">题数少于 3 不计算</span></div>';
    chapters().forEach(function (c) {
      var s = st.byCh[c.ch] || { attempts: 0, correct: 0, rate: 0 };
      if (c.archived && !s.attempts) return;
      var m = E.masteryLabel(s.rate, s.attempts);
      var enough = s.attempts >= 3;
      h += '<div class="ch-row"><div class="name">' + esc(chShort(c.ch)) + '</div>' +
        '<div class="bar ' + (!enough ? 'muted' : (s.rate >= 0.75 ? 'ok' : (s.rate < 0.6 ? 'bad' : ''))) + '">' +
        '<i style="width:' + (enough ? pct(s.rate) : 0) + '%"></i></div>' +
        '<div class="pct">' + (s.attempts ? s.correct + '/' + s.attempts : '—') + '</div></div>' +
        '<div class="hint" style="margin:-2px 0 6px 2px">' + esc(m.text) +
        (enough ? (' · ' + pct(s.rate) + '%') : '') + '</div>';
    });
    h += '</div>';

    // 薄弱考点
    if (weakT.length) {
      h += '<div class="card"><div class="card-head"><h3>薄弱考点 TOP' + weakT.length + '</h3></div><div class="list">';
      weakT.forEach(function (t) {
        h += '<div class="item"><div class="txt"><div class="stem">' + esc(t.tag) + '</div>' +
          '<div class="meta"><span>' + esc(chShort(t.ch)) + '</span><span>答对 ' + t.correct + '/' + t.attempts +
          '（' + pct(t.rate) + '%）' + (t.attempts <= 3 ? ' · 样本较少' : '') + '</span></div></div></div>';
      });
      h += '</div></div>';
    }

    // 模拟考历史
    if ((DB.exams || []).length) {
      h += '<div class="card"><div class="card-head"><h3>模拟考成绩</h3><span class="sub">含主观自评，仅供参考</span></div><div class="list">';
      (DB.exams || []).slice().reverse().slice(0, 8).forEach(function (x) {
        var g = E.gradeOf(x.total);
        h += '<div class="item"><div class="txt"><div class="stem">' + Math.round(x.total) + ' / ' + x.max +
          ' <span class="chip ' + (g.cls === 'ok' ? 'ok' : g.cls === 'mid' ? 'warn' : 'bad') + ' sm">' + g.label + '</span></div>' +
          '<div class="meta"><span>' + esc(fmtDate(x.ts)) + '</span>' +
          '<span>客观 ' + Math.round(x.objScore) + '/' + x.objMax + '</span>' +
          '<span>主观自评 ' + Math.round(x.subScore) + '/' + x.subMax + '</span></div></div></div>';
      });
      h += '</div></div>';
    }

    // 打卡
    h += '<div class="card"><div class="card-head"><h3>' + planDays + ' 天打卡</h3><span class="sub">' + prog.finished + '/' + prog.total + ' 项</span></div>' +
      '<div class="bar"><i style="width:' + pct(prog.rate) + '%"></i></div>' +
      '<a class="btn primary wide mt12" href="' + href('plan') + '">去打卡（第 ' + todayNum() + ' 天）</a></div>';

    h += '</div>';
    return h;
  }

  function fmtDate(ts) {
    var d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  /* ================= 打卡 ================= */
  function viewPlan() {
    var day = todayNum();
    var prog = E.planProgress(D.plan, DB.planDone);
    var h = '<div class="stack">';
    h += '<div class="card tight"><div class="row"><div class="grow">' +
      '<div class="section-title" style="margin:0">总进度 <span class="hint">' + prog.finished + '/' + prog.total + '</span></div>' +
      '<div class="bar mt8"><i style="width:' + pct(prog.rate) + '%"></i></div></div>' +
      '<span class="chip accent">今天是第 ' + day + ' 天</span></div></div>';

    h += '<div class="hint">开始日期：' + esc(DB.startDate) + '（可在设置里改）。按天打勾，漏一天不要紧，别连着漏。</div>';

    (D.plan || []).forEach(function (p) {
      var isToday = Number(p.day) === day;
      var done = prog.days.filter(function (d) { return d.day === p.day; })[0];
      h += '<div class="day' + (isToday ? ' today' : '') + (done && done.complete ? ' done' : '') + '">' +
        '<div class="day-head"><span class="d">D' + p.day + '</span><span class="t">' + esc(p.title) + '</span>' +
        (isToday ? '<span class="chip accent sm">今天</span>' : '') +
        (done && done.complete ? '<span class="chip ok sm">完成</span>' : '') + '</div>' +
        planTasksHTML(p, true) + '</div>';
    });
    return h;
  }

  /* ================= 设置 ================= */
  function viewSettings() {
    var h = '<div class="stack">';
    h += '<div class="card"><div class="card-head"><h3>考试信息</h3></div>' +
      '<div class="field"><label>开始复习日期（决定"今天是第几天"）</label>' +
      '<input class="input" type="date" data-act="set-start" value="' + esc(DB.startDate) + '"></div>' +
      '<div class="field"><label>考试日期（决定倒计时，可留空）</label>' +
      '<input class="input" type="date" data-act="set-exam" value="' + esc(DB.examDate) + '"></div>' +
      '<div class="hint">当前：第 ' + todayNum() + ' 天' + (daysToExam() !== null ? '，距考试 ' + daysToExam() + ' 天' : '') + '</div>' +
      '</div>';

    h += '<div class="card"><div class="card-head"><h3>外观</h3></div><div class="chips">' +
      [['auto', '跟随系统'], ['light', '浅色'], ['dark', '深色']].map(function (t) {
        return '<button class="chip-pick' + (UI.theme === t[0] ? ' on' : '') + '" data-act="set-theme" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div></div>';

    var customs = loadCustomSubjects();
    h += '<div class="card"><div class="card-head"><h3>自定义题库（JSON 导入）</h3><span class="sub">支持任意学科扩展</span></div>' +
      '<div class="row"><button class="btn primary grow" data-act="import-bank">导入 JSON 题库</button>' +
      '<button class="btn grow" data-act="open-bank-modal">获取题库生成 Prompt</button></div>' +
      '<div class="hint mt8">不懂本地 Agent 也能用：点击「获取题库生成 Prompt」，把课程提纲发给网页端 AI 即可生成标准 JSON 题库并一键导入。</div>';
    if (customs.length) {
      h += '<div class="list mt12">' + customs.map(function (cs) {
        return '<div class="item"><div class="txt"><div class="stem">' + esc(cs.name) + '</div>' +
          '<div class="meta"><span>客观 ' + (cs.questions || []).length + ' 题</span>' +
          '<span>主观 ' + (cs.subjectives || []).length + ' 题</span>' +
          '<span>闪卡 ' + (cs.cards || []).length + ' 张</span></div></div>' +
          '<button class="btn sm" data-act="switch-subject" data-sid="' + esc(cs.id) + '">切换</button>' +
          '<button class="btn danger sm" data-act="remove-custom-subject" data-sid="' + esc(cs.id) + '">删除</button></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    h += '<div class="card"><div class="card-head"><h3>数据</h3><span class="sub">进度只存在这台电脑的浏览器里</span></div>' +
      '<div class="row"><button class="btn grow" data-act="export">导出进度</button>' +
      '<button class="btn grow" data-act="import">导入进度</button></div>' +
      '<div class="hint mt8">换设备或换浏览器时，先导出再导入，进度不会丢。</div></div>';

    h += '<div class="card"><div class="card-head"><h3>危险操作</h3></div>' +
      '<button class="btn danger wide" data-act="reset-all">清空全部进度（不可恢复）</button></div>';

    h += '<div class="card tight"><div class="hint">题库版本 ' + esc((D.meta && D.meta.version) || 'v1') +
      ' · 共 ' + allQuestions().length + ' 道客观题、' + ((D.subjectives || []).length) + ' 道主观题、' +
      ((D.cards || []).length) + ' 张闪卡。<br>本页面完全离线运行，不联网、不上传任何数据。</div></div>';
    h += '</div>';
    return h;
  }

  function exportData() {
    var payload = E.clone(DB);
    payload.subject = S.subject;
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = (curSubject().name || S.subject) + '复习进度_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出进度文件');
  }

  function applyImportedDB(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) { toast('导入失败：文件格式不对'); return; }
    var merged = defaultDB();
    if (typeof o.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.startDate)) merged.startDate = o.startDate;
    if (typeof o.examDate === 'string') merged.examDate = o.examDate;
    if (Array.isArray(o.history)) merged.history = o.history.filter(function (h) { return h && typeof h === 'object' && h.qid; });
    if (Array.isArray(o.exams)) merged.exams = o.exams.filter(function (x) { return x && typeof x === 'object' && typeof x.total === 'number'; });
    if (o.planDone && typeof o.planDone === 'object' && !Array.isArray(o.planDone)) merged.planDone = o.planDone;
    if (o.flashMark && typeof o.flashMark === 'object' && !Array.isArray(o.flashMark)) merged.flashMark = o.flashMark;
    if (o.examDraft && typeof o.examDraft === 'object') merged.examDraft = o.examDraft;
    if (o.practiceDraft && typeof o.practiceDraft === 'object') merged.practiceDraft = o.practiceDraft;
    DB = merged;
    S.practice = null; S.exam = null; S.flash = null;
    save(); toast('导入成功'); render();
  }

  function importData() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var o = JSON.parse(String(fr.result));
          if (!o || !Array.isArray(o.history)) throw new Error('不是有效的进度文件');
          if (o.subject && o.subject !== S.subject) {
            var srcSubj = SUBJECTS.filter(function (s) { return s.id === o.subject; })[0];
            var srcName = (srcSubj && srcSubj.name) ? srcSubj.name : o.subject;
            openModal({
              title: '跨科目导入确认',
              body: '这份备份来自「' + srcName + '」，确定导入到当前科目「' + (curSubject().name || S.subject) + '」吗？',
              okText: '确认导入',
              onConfirm: function () { applyImportedDB(o); }
            });
            return;
          }
          applyImportedDB(o);
        } catch (e) { toast('导入失败：文件格式不对'); }
      };
      fr.readAsText(f);
    };
    inp.click();
  }

  /* ================= 交互分发 ================= */
  document.addEventListener('click', function (ev) {
    if (S.subjMenuOpen && (!ev.target.closest || !ev.target.closest('.subj-dropdown-wrap'))) {
      S.subjMenuOpen = false;
      var menu = $('.subj-menu');
      if (menu) menu.remove();
      var trig = $('.subj-trigger');
      if (trig) trig.setAttribute('aria-expanded', 'false');
    }
    var navEl = ev.target.closest ? ev.target.closest('[data-nav-route]') : null;
    if (navEl && examActive()) {
      ev.preventDefault();
      var nextRoute = navEl.getAttribute('data-nav-route');
      if (nextRoute && nextRoute !== 'exam') guardExamLeave(function () { go(nextRoute); });
      return;
    }
    var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');

    switch (act) {
      /* 弹窗 */
      case 'modal-backdrop': if (ev.target === el) closeModal(); return;
      case 'modal-cancel': closeModal(); return;
      case 'modal-ok': {
        var fn = S.modal && S.modal.onConfirm;
        S.modal = null;
        if (fn) fn();
        else render();
        return;
      }
      case 'open-bank-modal':
        S.subjMenuOpen = false;
        S.bankModal = 'prompt';
        render(); return;
      case 'close-bank-modal':
        S.bankModal = null; render(); return;
      case 'bank-modal-backdrop':
        if (ev.target === el) { S.bankModal = null; render(); } return;
      case 'bank-modal-tab':
        S.bankModal = el.getAttribute('data-tab') === 'paste' ? 'paste' : 'prompt';
        render(); return;
      case 'copy-prompt': {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(BANK_PROMPT).then(function () {
            toast('已复制题库生成 Prompt');
          }, function () {
            var ta = $('#bank-prompt-text');
            if (ta) { ta.select(); document.execCommand('copy'); toast('已复制题库生成 Prompt'); }
          });
        } else {
          var ta2 = $('#bank-prompt-text');
          if (ta2) { ta2.select(); document.execCommand('copy'); toast('已复制题库生成 Prompt'); }
        }
        return;
      }
      case 'import-bank': importBankFile(); return;
      case 'import-bank-paste': {
        var ta3 = $('#bank-paste-text');
        var rawTxt = (ta3 ? ta3.value : '').trim();
        if (!rawTxt) { toast('请先粘贴 JSON 内容'); return; }
        rawTxt = rawTxt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        try {
          importBankFromObject(JSON.parse(rawTxt));
        } catch (e) { toast('解析失败：' + (e.message || 'JSON 格式有误')); }
        return;
      }
      case 'remove-custom-subject': {
        var delId = el.getAttribute('data-sid');
        var delSubj = findSubject(delId);
        openModal({
          title: '删除自定义题库',
          body: '确定删除「' + ((delSubj && delSubj.name) || delId) + '」吗？（仅移除自定义导入的题库，不影响内置科目）',
          okText: '确认删除',
          okCls: 'danger',
          onConfirm: function () { removeCustomSubject(delId); }
        });
        return;
      }

      /* 全局 */
      case 'theme': cycleTheme(); return;
      case 'go-settings': guardExamLeave(function () { go('settings'); }); return;
      case 'subj-menu-toggle':
        S.subjMenuOpen = !S.subjMenuOpen; render(); return;
      case 'subj-menu-pick':
        switchSubject(el.getAttribute('data-sid')); return;
      case 'exam-exit':
        guardExamLeave(function () { go('exam'); }); return;
      case 'go-home': guardExamLeave(function () { S.practice = null; go('home'); }); return;
      case 'back': guardExamLeave(function () { go(S.prevRoute && S.prevRoute !== S.route ? S.prevRoute : 'home'); }); return;
      case 'plan-toggle':
        var key = el.getAttribute('data-key');
        if (el.checked) DB.planDone[key] = true; else delete DB.planDone[key];
        save(); updatePlanBadges(); return;

      /* 首页 */
      case 'today-practice': startTodayPractice(); return;
      case 'advice-practice-20':
        launchPractice({ chapters: [], types: ['mc', 'tf'], count: 20, status: 'active' });
        return;
      case 'advice-practice-ch': {
        var ach = Number(el.getAttribute('data-ch'));
        launchPractice({ chapters: ach ? [ach] : [], types: ['mc', 'tf'], count: 10, status: 'active' });
        return;
      }
      case 'practice-home': S.practice = null; go('home'); return;
      case 'practice-reset': S.practice = null; render(); return;
      case 'nav-practice':
        if (S.practice && S.practice.i >= S.practice.qs.length) {
          S.practice = null;
          if (S.route === 'practice') { ev.preventDefault(); render(); }
        }
        return;

      /* 练习设置 */
      case 'setup-mode':
        S.setup.mode = el.getAttribute('data-mode') === 'subj' ? 'subj' : 'obj';
        render(); return;
      case 'pick-status': {
        var nextSt = el.getAttribute('data-status') || 'active';
        S.setup.status = (nextSt === 'priority' || nextSt === 'all') ? nextSt : 'active';
        render(); return;
      }
      case 'pick-ch': {
        var ch = Number(el.getAttribute('data-ch'));
        var idx = S.setup.chapters.indexOf(ch);
        if (idx >= 0) S.setup.chapters.splice(idx, 1); else S.setup.chapters.push(ch);
        render(); return;
      }
      case 'pick-type': {
        var t = el.getAttribute('data-type');
        var i2 = S.setup.types.indexOf(t);
        if (i2 >= 0) { if (S.setup.types.length > 1) S.setup.types.splice(i2, 1); }
        else S.setup.types.push(t);
        render(); return;
      }
      case 'pick-count':
        S.setup.count = Number(el.getAttribute('data-n'));
        render(); return;
      case 'pick-subtype': {
        var st = el.getAttribute('data-type');
        var i3 = S.setup.subTypes.indexOf(st);
        if (i3 >= 0) { if (S.setup.subTypes.length > 1) S.setup.subTypes.splice(i3, 1); }
        else S.setup.subTypes.push(st);
        render(); return;
      }
      case 'pick-subcount': {
        var rawN = el.getAttribute('data-n');
        S.setup.subCount = rawN === 'all' ? 'all' : Number(rawN);
        render(); return;
      }
      case 'start-practice':
        launchPractice({ chapters: S.setup.chapters, types: S.setup.types, count: S.setup.count, status: S.setup.status });
        return;
      case 'start-subj-practice':
        launchSubjPractice({ chapters: S.setup.chapters, types: S.setup.subTypes, count: S.setup.subCount, status: S.setup.status });
        return;
      case 'resume-practice':
        if (!restorePracticeDraft()) { toast('练习记录已失效'); render(); return; }
        go('practice'); return;
      case 'discard-practice':
        clearPracticeDraft(); render(); return;
      case 'start-wrong': {
        var wrongIds = currentWrongs().map(function (w) { return w.qid; });
        var qs = allQuestions().filter(function (q) { return wrongIds.indexOf(q.id) >= 0; });
        if (!qs.length) { toast('没有错题'); return; }
        S.practice = {
          kind: 'obj',
          qs: E.shuffle(qs).slice(0, 30), i: 0, resp: {}, graded: {}, okMap: {}, start: Date.now(),
          title: '错题重做', chapters: [], types: ['mc', 'tf'], count: Math.min(qs.length, 30)
        };
        savePracticeDraft();
        go('practice'); return;
      }

      /* 练习作答 */
      case 'pick': {
        if (!S.practice) return;
        var q = S.practice.qs[S.practice.i];
        if (S.practice.resp[q.id] !== undefined) return;
        var resp = el.hasAttribute('data-tf') ? (el.getAttribute('data-tf') === 'true') : Number(el.getAttribute('data-i'));
        answerPractice(resp); return;
      }
      case 'next': nextPractice(); return;
      case 'practice-reveal-subj': {
        if (!S.practice || S.practice.kind !== 'subj') return;
        S.practice.revealed = S.practice.revealed || {};
        S.practice.revealed[S.practice.qs[S.practice.i].id] = true;
        savePracticeDraft(); render(); return;
      }
      case 'practice-subj-score': {
        if (!S.practice || S.practice.kind !== 'subj') return;
        var psid = S.practice.qs[S.practice.i].id;
        S.practice.scores[psid] = Number(el.getAttribute('data-v'));
        savePracticeDraft(); render(); return;
      }
      case 'practice-subj-prev':
        if (!S.practice || S.practice.kind !== 'subj') return;
        S.practice.i = Math.max(0, S.practice.i - 1);
        savePracticeDraft(); render(); return;
      case 'practice-subj-next': {
        if (!S.practice || S.practice.kind !== 'subj') return;
        var SP = S.practice;
        SP.i++;
        if (SP.i >= SP.qs.length) {
          SP.finishedAt = Date.now();
          clearPracticeDraft();
          autoCheckTodayPlan('practice', SP.qs.length);
        } else {
          savePracticeDraft();
        }
        render(); return;
      }
      case 'practice-again': {
        var last = S.practice;
        S.practice = null;
        clearPracticeDraft();
        if (last && last.kind === 'subj') {
          launchSubjPractice({
            chapters: last.chapters || S.setup.chapters,
            types: last.types || S.setup.subTypes,
            count: last.count === undefined ? S.setup.subCount : last.count,
            status: last.status || S.setup.status
          });
        } else {
          launchPractice({
            chapters: last && last.chapters ? last.chapters : S.setup.chapters,
            types: last && last.types ? last.types : S.setup.types,
            count: last ? (last.count || last.qs.length) : 10,
            status: last && last.status ? last.status : S.setup.status
          });
        }
        return;
      }

      /* 模拟考 */
      case 'start-exam': {
        var mins = Math.round((E.EXAM.seconds || 5400) / 60);
        openModal({
          title: '开始全真模拟考',
          body: '本次模拟考限时 ' + mins + ' 分钟（客观题系统判分 + 主观题对照得分点自评），中途可随时点击「暂停保存」保留进度与剩余时间。',
          okText: '确认开考',
          onConfirm: function () { startExam(); }
        });
        return;
      }
      case 'resume-exam': resumeExam(); return;
      case 'submit-expired-exam': {
        var dd = DB.examDraft;
        if (!dd) return;
        S.exam = {
          phase: 'subj', objI: dd.objI || 0, subjI: dd.subjI || 0, gradeI: 0,
          objective: dd.objective, subjectives: dd.subjectives,
          resp: dd.resp || {}, answers: dd.answers || {}, scores: dd.scores || {},
          started: dd.started, deadline: Date.now(), usedSec: E.EXAM.seconds || 5400
        };
        enterExamGrade(E.EXAM.seconds || 5400);
        return;
      }
      case 'pause-exam':
        saveDraft(); stopTimer(); S.exam = null;
        toast('考试进度与剩余时间已保存'); render(); return;
      case 'discard-exam':
        openModal({
          title: '放弃未完成的考试',
          body: '放弃后本次模拟考作答记录将被清除，确定要放弃吗？',
          okText: '确认放弃',
          okCls: 'danger',
          onConfirm: function () { DB.examDraft = null; save(); render(); }
        });
        return;
      case 'ex-pick': {
        var X = S.exam; if (!X) return;
        var qq = X.objective[X.objI];
        X.resp[qq.id] = el.hasAttribute('data-tf') ? (el.getAttribute('data-tf') === 'true') : Number(el.getAttribute('data-i'));
        saveDraft(); render(); return;
      }
      case 'ex-jump': {
        var XJ = S.exam; if (!XJ) return;
        XJ.objI = E.clamp(Number(el.getAttribute('data-i')) || 0, 0, XJ.objective.length - 1);
        saveDraft(); render(); return;
      }
      case 'ex-prev': S.exam.objI = Math.max(0, S.exam.objI - 1); saveDraft(); render(); return;
      case 'ex-next': {
        var XX = S.exam;
        if (XX.objI === XX.objective.length - 1) {
          if (Object.keys(XX.resp).length < XX.objective.length) {
            openModal({
              title: '还有未作答的客观题',
              body: '还有 ' + (XX.objective.length - Object.keys(XX.resp).length) + ' 道客观题未作答，确定直接进入主观题吗？（也可点取消继续检查）',
              okText: '进入主观题',
              onConfirm: function () { XX.phase = 'subj'; saveDraft(); render(); }
            });
            return;
          }
          XX.phase = 'subj';
        } else XX.objI++;
        saveDraft(); render(); return;
      }
      case 'subj-to-obj':
        if (!S.exam) return;
        S.exam.phase = 'obj';
        saveDraft(); render(); return;
      case 'subj-jump': {
        var SJ = S.exam; if (!SJ) return;
        SJ.subjI = E.clamp(Number(el.getAttribute('data-i')) || 0, 0, SJ.subjectives.length - 1);
        saveDraft(); render(); return;
      }
      case 'subj-prev': S.exam.subjI = Math.max(0, S.exam.subjI - 1); saveDraft(); render(); return;
      case 'subj-next': {
        var XS = S.exam;
        if (XS.subjI === XS.subjectives.length - 1) {
          openModal({
            title: '结束答题并进入自评',
            body: '交卷后计时将立即停止，不可再修改客观题与主观题作答内容；接下来请对照参考答案完成主观题逐分自评。',
            okText: '确认交卷 · 开始自评',
            onConfirm: function () { enterExamGrade(); }
          });
          return;
        }
        XS.subjI++; saveDraft(); render();
        return;
      }
      case 'subj-score': {
        if (!S.exam) return;
        var gIdx = E.clamp(S.exam.gradeI || 0, 0, S.exam.subjectives.length - 1);
        var sid = S.exam.subjectives[gIdx].id;
        S.exam.scores[sid] = Number(el.getAttribute('data-v'));
        saveDraft(); render(); return;
      }
      case 'grade-jump': {
        var GJ = S.exam; if (!GJ) return;
        GJ.gradeI = E.clamp(Number(el.getAttribute('data-i')) || 0, 0, GJ.subjectives.length - 1);
        saveDraft(); render(); return;
      }
      case 'grade-prev':
        if (!S.exam) return;
        S.exam.gradeI = Math.max(0, (S.exam.gradeI || 0) - 1);
        saveDraft(); render(); return;
      case 'grade-next': {
        var XG = S.exam; if (!XG) return;
        var curG = E.clamp(XG.gradeI || 0, 0, XG.subjectives.length - 1);
        if (curG === XG.subjectives.length - 1) {
          var firstUnscored = -1;
          for (var ui = 0; ui < XG.subjectives.length; ui++) {
            if (XG.scores[XG.subjectives[ui].id] === undefined) { firstUnscored = ui; break; }
          }
          if (firstUnscored >= 0) {
            XG.gradeI = firstUnscored;
            toast('还有第 ' + (firstUnscored + 1) + ' 题未自评，请逐题打分');
            saveDraft(); render(); return;
          }
          finishExam();
        } else {
          XG.gradeI = curG + 1;
          saveDraft(); render();
        }
        return;
      }
      case 'exam-again':
        S.exam = null; DB.examDraft = null; save(); startExam(); return;

      /* 错题 */
      case 'wrong-toggle-one': {
        var wqid = el.getAttribute('data-qid');
        if (S.wrongReveal[wqid]) delete S.wrongReveal[wqid];
        else S.wrongReveal[wqid] = true;
        render(); return;
      }
      case 'wrong-toggle-all':
        S.wrongRevealAll = !S.wrongRevealAll;
        if (!S.wrongRevealAll) S.wrongReveal = {};
        render(); return;
      case 'redo-wrong': {
        var ids = currentWrongs().map(function (w) { return w.qid; });
        var pool = allQuestions().filter(function (q) { return ids.indexOf(q.id) >= 0; });
        if (!pool.length) { toast('没有错题'); return; }
        S.practice = {
          kind: 'obj',
          qs: E.shuffle(pool).slice(0, 30), i: 0, resp: {}, graded: {}, okMap: {}, start: Date.now(),
          title: '错题重做', chapters: [], types: ['mc', 'tf'], count: Math.min(pool.length, 30)
        };
        savePracticeDraft();
        go('practice'); return;
      }

      /* 闪卡 */
      case 'cards-ch':
        S.flashCh = Number(el.getAttribute('data-ch')) || 0;
        S.flash = null;
        render(); return;
      case 'cards-mode':
        S.flashAll = el.getAttribute('data-all') === '1';
        S.flash = null;
        render(); return;
      case 'cards-reset':
        openModal({
          title: '重置闪卡记忆',
          body: '确定清空当前科目的闪卡「已记住」标记并重新开始背诵吗？',
          okText: '确认重置',
          okCls: 'danger',
          onConfirm: function () { DB.flashMark = {}; S.flash = null; save(); toast('已重置闪卡记忆'); render(); }
        });
        return;
      case 'flip':
        if (!S.flash) return;
        S.flash.flipped = !S.flash.flipped;
        render(); return;
      case 'card-yes': markCard(true); return;
      case 'card-no': markCard(false); return;
      case 'cards-again': S.flash = null; render(); return;

      /* 设置 */
      case 'set-theme': UI.theme = el.getAttribute('data-v'); saveUI(); applyTheme(); render(); return;
      case 'switch-subject': switchSubject(el.getAttribute('data-sid')); return;
      case 'export': exportData(); return;
      case 'import': importData(); return;
      case 'reset-all':
        openModal({
          title: '清空全部进度',
          body: '确定清空当前科目的全部进度吗？答题记录、错题、打卡、模考成绩都会删除，且无法恢复。',
          okText: '确认清空',
          okCls: 'danger',
          onConfirm: function () { resetDB(); toast('已清空'); render(); }
        });
        return;
    }
  });

  document.addEventListener('input', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'subj-input') {
      if (!S.exam) return;
      var s = S.exam.subjectives[S.exam.subjI];
      S.exam.answers[s.id] = el.value;
      clearTimeout(el._t);
      el._t = setTimeout(saveDraft, 600);
      return;
    }
    if (act === 'practice-subj-input') {
      if (!S.practice || S.practice.kind !== 'subj') return;
      var ps = S.practice.qs[S.practice.i];
      S.practice.answers[ps.id] = el.value;
      clearTimeout(el._t);
      el._t = setTimeout(savePracticeDraft, 600);
      return;
    }
  });

  document.addEventListener('change', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'set-start') { DB.startDate = el.value; save(); render(); }
    if (act === 'set-exam') { DB.examDate = el.value; save(); render(); }
  });

  function updatePlanBadges() {
    // 打卡变化后只重画当前视图
    render();
  }

  var themeMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function effectiveTheme() {
    if (UI.theme === 'dark') return 'dark';
    if (UI.theme === 'light') return 'light';
    return (themeMQ && themeMQ.matches) ? 'dark' : 'light';
  }
  function cycleTheme() {
    UI.theme = effectiveTheme() === 'dark' ? 'light' : 'dark';
    saveUI(); applyTheme(); render();
    toast('外观：' + (UI.theme === 'dark' ? '深色' : '浅色'));
  }
  function applyTheme() {
    var root = document.documentElement;
    if (effectiveTheme() === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
  }
  if (themeMQ) {
    var onSysTheme = function () { if (UI.theme === 'auto') applyTheme(); };
    if (themeMQ.addEventListener) themeMQ.addEventListener('change', onSysTheme);
    else if (themeMQ.addListener) themeMQ.addListener(onSysTheme);
  }

  /* ================= 调试钩子（本地自测用） ================= */
  window.__quizDebug = {
    S: S,
    getDB: function () { return DB; },
    launchPractice: launchPractice,
    launchSubjPractice: launchSubjPractice,
    startExam: startExam,
    answerPractice: answerPractice,
    nextPractice: nextPractice,
    finishExam: finishExam,
    importBankFromObject: importBankFromObject,
    render: render,
    go: go
  };

  /* ================= 启动 ================= */
  function boot() {
    applyTheme();
    bindKeys();
    var r = parseHash();
    setSubject(r.sid);
    S.route = r.view || 'home';
    if (S.route === 'practice' && DB && DB.practiceDraft) restorePracticeDraft();
    render();
  }
  boot();
})();
