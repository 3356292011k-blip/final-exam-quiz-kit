/* 经济学原理 · 期末通关训练 — 纯逻辑引擎（可在 node 中单测） */
(function (root) {
  'use strict';

  // 科目无关：章节、组卷权重、考试结构都由外部注入
  var CHAPTERS = {};
  var WEIGHTS = {};
  var EXAM_DEFAULT = {
    mc: 15, tf: 5, term: 4, calc: 3, short: 2,
    points: { mc: 2, tf: 2, term: 4, calc: 10, short: 7 },
    seconds: 90 * 60
  };
  var EXAM = clone(EXAM_DEFAULT);

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function setChapters(map) { CHAPTERS = map || {}; }
  function setWeights(w) {
    WEIGHTS = {};
    if (w && Object.keys(w).length) {
      Object.keys(w).forEach(function (k) { WEIGHTS[k] = w[k]; });
    } else {
      var ks = Object.keys(CHAPTERS);
      ks.forEach(function (k) { WEIGHTS[k] = 1 / ks.length; });
    }
  }
  function setExamConfig(cfg) {
    EXAM = clone(EXAM_DEFAULT);
    if (cfg) {
      Object.keys(cfg).forEach(function (k) {
        if (k === 'points' && cfg.points) {
          Object.keys(cfg.points).forEach(function (p) { EXAM.points[p] = cfg.points[p]; });
        } else EXAM[k] = cfg[k];
      });
    }
    return EXAM;
  }
  function evenWeights(chapters) {
    var w = {}, n = (chapters || []).length || 1;
    (chapters || []).forEach(function (c) { w[Number(c.ch)] = 1 / n; });
    return w;
  }

  /* ---------- 基础工具 ---------- */
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function round1(n) { return Math.round(n * 10) / 10; }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    var r = rng || Math.random, a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(r() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function letter(i) { return ['A', 'B', 'C', 'D'][i] || '?'; }

  function fmtClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function dayNumber(startDateStr, now, maxDays) {
    if (!startDateStr) return 1;
    var start = new Date(startDateStr + 'T00:00:00');
    if (isNaN(start.getTime())) return 1;
    var today = now ? new Date(now) : new Date();
    var t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    var diff = Math.floor((t0 - start) / 86400000) + 1;
    var cap = (maxDays && maxDays > 0) ? maxDays : 10;
    return clamp(diff, 1, cap);
  }

  /* ---------- 判分 ---------- */
  function toBool(v) {
    if (v === true || v === 'true' || v === 1 || v === 'T' || v === '1') return true;
    if (v === false || v === 'false' || v === 0 || v === 'F' || v === '0') return false;
    return null;
  }

  function isCorrect(q, resp) {
    if (!q) return false;
    if (q.type === 'mc') {
      if (resp === null || resp === undefined || resp === '') return false;
      return Number(resp) === Number(q.answer);
    }
    if (q.type === 'tf') {
      var b = toBool(resp);
      if (b === null) return false;
      return b === toBool(q.answer);
    }
    return false;
  }

  function correctLabel(q) {
    if (q.type === 'mc') return letter(q.answer) + '. ' + (q.options || [])[q.answer];
    if (q.type === 'tf') return toBool(q.answer) ? '正确（√）' : '错误（×）';
    return '';
  }

  function matchStatus(item, statusMode) {
    if (!item) return false;
    if (statusMode === 'all') return true;
    if (statusMode === 'priority') return item.status === 'priority';
    return item.status !== 'archived';
  }

  /* ---------- 组卷：按章节权重抽题 ---------- */
  function quotas(n, weights) {
    weights = (weights && Object.keys(weights).length) ? weights : (Object.keys(WEIGHTS).length ? WEIGHTS : { 1: 1 });
    var chs = Object.keys(weights).map(Number).filter(function (c) { return Number(weights[c]) > 0; });
    if (!chs.length) chs = Object.keys(weights).map(Number);
    var total = chs.reduce(function (s, c) { return s + (Number(weights[c]) || 0); }, 0) || 1;
    var rows = chs.map(function (c) {
      var v = n * ((Number(weights[c]) || 0) / total);
      return { c: c, k: Math.floor(v), frac: v - Math.floor(v) };
    });
    var used = rows.reduce(function (s, r) { return s + r.k; }, 0);
    rows.sort(function (a, b) { return b.frac - a.frac; });
    var i = 0;
    while (rows.length && used < n) { rows[i % rows.length].k++; used++; i++; }
    var out = {};
    rows.forEach(function (r) { out[r.c] = r.k; });
    return out;
  }

  function groupByChapter(list) {
    var g = {};
    list.forEach(function (q) { (g[q.ch] = g[q.ch] || []).push(q); });
    return g;
  }

  function pickByQuota(pool, n, weights, seed) {
    var rng = mulberry32(seed || 20240601);
    var groups = groupByChapter(pool);
    var q = quotas(n, weights);
    var out = [];
    Object.keys(q).forEach(function (ch) {
      var k = q[ch];
      if (!k) return;
      var arr = shuffle(groups[ch] || [], rng);
      out = out.concat(arr.slice(0, k));
    });
    // 若某章不够，从全池补齐
    if (out.length < n) {
      var have = {};
      out.forEach(function (x) { have[x.id] = 1; });
      var rest = shuffle(pool.filter(function (x) { return !have[x.id]; }), rng);
      out = out.concat(rest.slice(0, n - out.length));
    }
    return shuffle(out, rng).slice(0, n);
  }

  function buildExam(data, seed) {
    var s = seed || Date.now();
    var objPool = (data.questions || []).filter(function (q) {
      return (q.type === 'mc' || q.type === 'tf') && matchStatus(q, 'active');
    });
    var mcPool = objPool.filter(function (q) { return q.type === 'mc'; });
    var tfPool = objPool.filter(function (q) { return q.type === 'tf'; });
    var subs = (data.subjectives || []).filter(function (x) { return matchStatus(x, 'active'); });

    var W = Object.keys(WEIGHTS).length ? WEIGHTS : { 1: 1 };
    var mc = pickByQuota(mcPool, EXAM.mc, W, s);
    var tf = pickByQuota(tfPool, EXAM.tf, W, s + 7);
    var objectQs = shuffle(mc, mulberry32(s + 11)).concat(shuffle(tf, mulberry32(s + 13)));

    var pick = function (type, n, salt) {
      return pickByQuota(subs.filter(function (x) { return x.type === type; }), n, W, s + salt);
    };
    var subjectives = pick('term', EXAM.term, 21)
      .concat(pick('calc', EXAM.calc, 23))
      .concat(pick('short', EXAM.short, 27));

    return { objective: objectQs, subjectives: subjectives, seed: s };
  }

  /* ---------- 练习选题 ---------- */
  function pickPractice(data, opt) {
    opt = opt || {};
    var chs = opt.chapters && opt.chapters.length ? opt.chapters : Object.keys(CHAPTERS).map(Number);
    var types = opt.types && opt.types.length ? opt.types : ['mc', 'tf'];
    var n = opt.count || 10;
    var hist = opt.history || [];
    var chSet = {};
    chs.forEach(function (c) { chSet[c] = 1; });
    var typeSet = {};
    types.forEach(function (t) { typeSet[t] = 1; });

    var pool = (data.questions || []).filter(function (q) {
      return chSet[q.ch] && typeSet[q.type] && matchStatus(q, opt.status);
    });

    // 统计每题历史：答错多的、从没做过的、高频优先题权重更高
    var seen = {};
    hist.forEach(function (h) {
      if (!h || !h.qid) return;
      var s = seen[h.qid] || (seen[h.qid] = { attempts: 0, wrong: 0, last: 0 });
      s.attempts++; if (!h.ok) s.wrong++;
      s.last = Math.max(s.last, h.ts || 0);
    });

    var rng = mulberry32(opt.seed || Date.now());
    var scored = pool.map(function (q) {
      var s = seen[q.id] || { attempts: 0, wrong: 0, last: 0 };
      var weight = 1 + s.wrong * 2.2 - Math.min(s.attempts, 4) * 0.28;
      if (s.attempts === 0) weight += 1.1;
      if (q.status === 'priority') weight += 0.9;
      if (opt.preferWrong && s.wrong > 0) weight += 3;
      return { q: q, w: Math.max(0.05, weight), r: rng() };
    });
    scored.sort(function (a, b) {
      if (opt.preferWrong) {
        var wa = seen[a.q.id] && seen[a.q.id].wrong > 0 ? 1 : 0;
        var wb = seen[b.q.id] && seen[b.q.id].wrong > 0 ? 1 : 0;
        if (wa !== wb) return wb - wa;   // 做错过的题优先
      }
      return (b.w / b.r) - (a.w / a.r);
    });
    return scored.slice(0, n).map(function (x) { return x.q; });
  }

  function pickSubjectives(data, opt) {
    opt = opt || {};
    var chs = opt.chapters && opt.chapters.length ? opt.chapters : Object.keys(CHAPTERS).map(Number);
    var types = opt.types && opt.types.length ? opt.types : ['term', 'calc', 'short'];
    var chSet = {}, typeSet = {};
    chs.forEach(function (c) { chSet[c] = 1; });
    types.forEach(function (t) { typeSet[t] = 1; });
    var pool = (data && data.subjectives ? data.subjectives : []).filter(function (s) {
      return (!chs.length || chSet[s.ch]) && typeSet[s.type] && matchStatus(s, opt.status);
    });
    var rng = mulberry32(opt.seed || Date.now());
    var prio = shuffle(pool.filter(function (s) { return s.status === 'priority'; }), rng);
    var rest = shuffle(pool.filter(function (s) { return s.status !== 'priority'; }), rng);
    var shuffled = prio.concat(rest);
    if (opt.count === 0 || opt.count === 'all') return shuffled;
    var n = opt.count || 5;
    return shuffled.slice(0, n);
  }

  function estimateScore(stats, exams, totalChapters) {
    var st = stats || { byCh: {}, total: { attempts: 0, rate: 0 } };
    var covered = Object.keys(st.byCh || {}).filter(function (k) {
      return st.byCh[k] && st.byCh[k].attempts >= 3;
    }).length;
    var totalCh = Math.max(1, totalChapters || Object.keys(CHAPTERS).length || 1);
    var minAttempts = 30;
    var minCh = Math.min(3, totalCh);
    var last = (exams || []).slice(-1)[0];
    var attempts = (st.total && st.total.attempts) || 0;
    if (last && typeof last.total === 'number') {
      return {
        val: Math.round(last.total),
        source: 'exam',
        attempts: attempts,
        minAttempts: minAttempts,
        covered: covered,
        minCh: minCh,
        totalChapters: totalCh
      };
    }
    if (attempts < minAttempts || covered < minCh) {
      return {
        val: null,
        source: 'pending',
        attempts: attempts,
        minAttempts: minAttempts,
        covered: covered,
        minCh: minCh,
        totalChapters: totalCh
      };
    }
    var coverage = Math.min(1, covered / totalCh);
    var rawRate = (st.total && st.total.rate) || 0;
    var val = Math.min(85, Math.round(rawRate * 100 * (0.6 + 0.4 * coverage)));
    return {
      val: val,
      source: 'practice',
      attempts: attempts,
      minAttempts: minAttempts,
      covered: covered,
      minCh: minCh,
      totalChapters: totalCh
    };
  }

  /* ---------- 统计 ---------- */
  function emptyStat() { return { attempts: 0, correct: 0, rate: 0, tags: {} }; }

  function statsFromHistory(history) {
    var byCh = {}, byTag = {}, total = { attempts: 0, correct: 0, rate: 0 };
    Object.keys(CHAPTERS).forEach(function (c) { byCh[c] = emptyStat(); });

    (history || []).forEach(function (h) {
      if (!h || !h.qid) return;
      var ch = Number(h.ch) || 0;
      if (!byCh[ch]) byCh[ch] = emptyStat();
      byCh[ch].attempts++; if (h.ok) byCh[ch].correct++;
      total.attempts++; if (h.ok) total.correct++;

      var tag = h.tag || (ch ? CHAPTERS[ch] : '未分类');
      if (!byTag[tag]) byTag[tag] = { tag: tag, ch: ch, attempts: 0, correct: 0, rate: 0 };
      byTag[tag].attempts++; if (h.ok) byTag[tag].correct++;
    });

    Object.keys(byCh).forEach(function (c) {
      var s = byCh[c]; s.rate = s.attempts ? s.correct / s.attempts : 0;
      s.ch = Number(c); s.name = CHAPTERS[c] || ('第' + c + '章');
    });
    Object.keys(byTag).forEach(function (k) {
      var s = byTag[k]; s.rate = s.attempts ? s.correct / s.attempts : 0;
    });
    total.rate = total.attempts ? total.correct / total.attempts : 0;
    return { byCh: byCh, byTag: byTag, total: total };
  }

  function masteryLabel(rate, attempts) {
    if (attempts < 3) return { key: 'unknown', text: '样本不足', cls: 'chip' };
    if (rate >= 0.9) return { key: 'master', text: '熟练', cls: 'chip ok' };
    if (rate >= 0.75) return { key: 'good', text: '良好', cls: 'chip ok' };
    if (rate >= 0.6) return { key: 'ok', text: '及格', cls: 'chip warn' };
    return { key: 'weak', text: '薄弱', cls: 'chip bad' };
  }

  function weakChapters(stats, limit, maxRate) {
    var ceiling = (typeof maxRate === 'number') ? maxRate : 0.8;
    var arr = Object.keys(stats.byCh).map(function (k) { return stats.byCh[k]; })
      .filter(function (s) { return s.attempts >= 3 && s.rate < ceiling; })
      .sort(function (a, b) { return a.rate - b.rate; });
    return arr.slice(0, limit || 3);
  }

  function weakTags(stats, limit) {
    return Object.keys(stats.byTag).map(function (k) { return stats.byTag[k]; })
      .filter(function (s) { return s.attempts >= 2 && s.rate < 0.75; })
      .sort(function (a, b) { return (a.rate - b.rate) || (b.attempts - a.attempts); })
      .slice(0, limit || 8);
  }

  // 从历史里推导当前错题（取每道题最后一次作答结果）
  function deriveWrong(history) {
    var last = {}, order = [];
    (history || []).forEach(function (h, i) {
      if (!h || !h.qid) return;
      if (!(h.qid in last)) order.push(h.qid);
      last[h.qid] = h;
    });
    var out = [];
    order.forEach(function (qid) {
      var h = last[qid];
      if (h && !h.ok) out.push(h);
    });
    return out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
  }

  /* ---------- 考试计分 ---------- */
  function scoreExam(exam, state) {
    var p = EXAM.points, objScore = 0, objMax = 0, objCorrect = 0;
    var details = [];
    (exam.objective || []).forEach(function (q) {
      var pts = p[q.type] || 2;
      objMax += pts;
      var ok = isCorrect(q, (state.resp || {})[q.id]);
      if (ok) { objScore += pts; objCorrect++; }
      details.push({ id: q.id, ch: q.ch, tag: q.tag, ok: ok, points: pts });
    });
    var subScore = 0, subMax = 0;
    (exam.subjectives || []).forEach(function (s) {
      var max = s.max || 0;
      subMax += max;
      var got = Number((state.scores || {})[s.id]);
      if (isFinite(got)) subScore += clamp(got, 0, max);
    });
    var byCh = {};
    details.forEach(function (d) {
      var c = d.ch;
      if (!byCh[c]) byCh[c] = { ch: c, correct: 0, total: 0, points: 0, max: 0 };
      byCh[c].total++; byCh[c].max += d.points;
      if (d.ok) { byCh[c].correct++; byCh[c].points += d.points; }
    });
    return {
      objScore: objScore, objMax: objMax, objCorrect: objCorrect,
      objTotal: (exam.objective || []).length,
      subScore: subScore, subMax: subMax,
      total: objScore + subScore, max: objMax + subMax,
      details: details, byCh: byCh
    };
  }

  /* ---------- 打卡 ---------- */
  function planProgress(plan, done) {
    done = done || {};
    var total = 0, finished = 0, days = [];
    (plan || []).forEach(function (d) {
      var tasks = d.tasks || [];
      var cnt = 0;
      tasks.forEach(function (t, i) {
        total++;
        if (done[d.day + '-' + i]) { cnt++; finished++; }
      });
      days.push({ day: d.day, title: d.title, done: cnt, total: tasks.length, complete: cnt === tasks.length && tasks.length > 0 });
    });
    return { total: total, finished: finished, rate: total ? finished / total : 0, days: days };
  }

  /* ---------- 成绩评价 ---------- */
  function gradeOf(score) {
    if (score >= 90) return { label: '优秀', cls: 'ok', tip: '这个分数已经很稳了，保持手感即可。' };
    if (score >= 80) return { label: '良好', cls: 'ok', tip: '主干扎实，重点补最弱的那 1 章。' };
    if (score >= 60) return { label: '及格', cls: 'mid', tip: '已经过线，把错题再刷一遍能上 70+。' };
    if (score >= 45) return { label: '接近及格', cls: 'mid', tip: '只差一点：优先背名词解释和公式，见效最快。' };
    return { label: '需要加强', cls: 'bad', tip: '回到《考点速记》每章只读「一句话主线 + 必会图形 + 高频简答」。' };
  }

  var Engine = {
    get CHAPTERS() { return CHAPTERS; },
    get EXAM() { return EXAM; },
    setChapters: setChapters, setWeights: setWeights, setExamConfig: setExamConfig,
    evenWeights: evenWeights, clone: clone,
    clamp: clamp, round1: round1, mulberry32: mulberry32, shuffle: shuffle,
    letter: letter, fmtClock: fmtClock, dayNumber: dayNumber,
    isCorrect: isCorrect, correctLabel: correctLabel, toBool: toBool, matchStatus: matchStatus,
    buildExam: buildExam, pickPractice: pickPractice, pickSubjectives: pickSubjectives, quotas: quotas,
    estimateScore: estimateScore, statsFromHistory: statsFromHistory, masteryLabel: masteryLabel,
    weakChapters: weakChapters, weakTags: weakTags, deriveWrong: deriveWrong,
    scoreExam: scoreExam, planProgress: planProgress, gradeOf: gradeOf
  };

  root.Engine = Engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
