/* 引擎单元测试：node test_engine.js */
const assert = require('assert');
const E = require('./engine.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + ' → ' + e.message); }
}

/* ---------- 造一份合成数据 ---------- */
function mkPool(nPerCh) {
  const qs = [], subs = [];
  let k = 0;
  [1, 2, 3, 8, 9, 10].forEach(ch => {
    for (let i = 0; i < nPerCh; i++) {
      const type = i < Math.ceil(nPerCh * 0.68) ? 'mc' : 'tf';
      const id = 'q' + ch + '-' + String(i + 1).padStart(3, '0');
      if (type === 'mc') {
        qs.push({ id, ch, type, stem: '题干' + id, options: ['a', 'b', 'c', 'd'], answer: i % 4, explain: '解析', tag: 'T' + ch, level: 1 });
      } else {
        qs.push({ id, ch, type, stem: '题干' + id, answer: i % 2 === 0, explain: '解析', tag: 'T' + ch, level: 1 });
      }
      k++;
    }
    for (let j = 0; j < 5; j++) subs.push({ id: 's' + ch + '-' + j, ch, type: 'term', stem: '名词', max: 4, model: '答案', points: ['1'] });
    for (let j = 0; j < 3; j++) subs.push({ id: 'c' + ch + '-' + j, ch, type: 'calc', stem: '计算', max: 10, model: '步骤', points: ['1'] });
    for (let j = 0; j < 2; j++) subs.push({ id: 'h' + ch + '-' + j, ch, type: 'short', stem: '简答', max: 7, model: '要点', points: ['1'] });
  });
  return { questions: qs, subjectives: subs };
}
const DATA = mkPool(25);
// 引擎的章节/权重由外部注入（真实使用中由 app 按科目注入）
E.setChapters({ 1: 'a', 2: 'b', 3: 'c', 8: 'd', 9: 'e', 10: 'f' });
E.setWeights({ 1: 0.20, 2: 0.15, 3: 0.20, 8: 0.15, 9: 0.15, 10: 0.15 });
E.setExamConfig(null);

console.log('\n[1] 判分');
t('单选正确判定', () => {
  const q = { type: 'mc', answer: 2 };
  assert.strictEqual(E.isCorrect(q, 2), true);
  assert.strictEqual(E.isCorrect(q, '2'), true);
  assert.strictEqual(E.isCorrect(q, 1), false);
});
t('判断题四种输入都支持', () => {
  const q = { type: 'tf', answer: true };
  [true, 'true', 1, 'T'].forEach(v => assert.strictEqual(E.isCorrect(q, v), true, String(v)));
  [false, 'false', 0, 'F'].forEach(v => assert.strictEqual(E.isCorrect(q, v), false, String(v)));
});
t('未作答返回 false', () => {
  assert.strictEqual(E.isCorrect({ type: 'mc', answer: 0 }, null), false);
  assert.strictEqual(E.isCorrect({ type: 'mc', answer: 0 }, undefined), false);
  assert.strictEqual(E.isCorrect({ type: 'mc', answer: 0 }, ''), false);
});
t('正确答案的展示文本', () => {
  const q = { type: 'mc', answer: 1, options: ['甲', '乙', '丙', '丁'] };
  assert.ok(E.correctLabel(q).indexOf('B') === 0);
  assert.strictEqual(E.correctLabel({ type: 'tf', answer: false }).indexOf('×') > 0, true);
});

console.log('\n[2] 组卷配额');
t('quotas 总和等于 n', () => {
  [15, 5, 10, 30].forEach(n => {
    const q = E.quotas(n, E.DEFAULT_WEIGHTS);
    const s = Object.keys(q).reduce((a, k) => a + q[k], 0);
    assert.strictEqual(s, n, 'n=' + n);
  });
});
t('模拟考结构：15 单选 + 5 判断', () => {
  const ex = E.buildExam(DATA, 12345);
  const mc = ex.objective.filter(q => q.type === 'mc').length;
  const tf = ex.objective.filter(q => q.type === 'tf').length;
  assert.strictEqual(mc, 15);
  assert.strictEqual(tf, 5);
  assert.strictEqual(ex.objective.length, 20);
});
t('模拟考主观题：4 名词 + 3 计算 + 2 简答', () => {
  const ex = E.buildExam(DATA, 999);
  const by = {};
  ex.subjectives.forEach(s => (by[s.type] = (by[s.type] || 0) + 1));
  assert.strictEqual(by.term, 4, 'term');
  assert.strictEqual(by.calc, 3, 'calc');
  assert.strictEqual(by.short, 2, 'short');
});
t('同一 seed 组卷结果一致', () => {
  const a = E.buildExam(DATA, 7).objective.map(q => q.id).join(',');
  const b = E.buildExam(DATA, 7).objective.map(q => q.id).join(',');
  assert.strictEqual(a, b);
});
t('不同 seed 组卷结果不同', () => {
  const a = E.buildExam(DATA, 1).objective.map(q => q.id).join(',');
  const b = E.buildExam(DATA, 2).objective.map(q => q.id).join(',');
  assert.notStrictEqual(a, b);
});
t('组卷覆盖全部 6 章', () => {
  const ex = E.buildExam(DATA, 42);
  const chs = new Set(ex.objective.map(q => q.ch));
  assert.strictEqual(chs.size, 6);
});

console.log('\n[3] 考试计分');
t('客观题满分 40、主观题满分 60、总分 100', () => {
  const ex = E.buildExam(DATA, 5);
  const r = E.scoreExam(ex, { resp: {}, scores: {} });
  assert.strictEqual(r.objMax, 40);
  assert.strictEqual(r.subMax, 60);
  assert.strictEqual(r.max, 100);
  assert.strictEqual(r.total, 0);
});
t('全对得 100 分', () => {
  const ex = E.buildExam(DATA, 5);
  const resp = {}, scores = {};
  ex.objective.forEach(q => resp[q.id] = q.answer);
  ex.subjectives.forEach(s => scores[s.id] = s.max);
  const r = E.scoreExam(ex, { resp, scores });
  assert.strictEqual(r.objScore, 40);
  assert.strictEqual(r.subScore, 60);
  assert.strictEqual(r.total, 100);
});
t('主观题超分被截断', () => {
  const ex = E.buildExam(DATA, 5);
  const scores = {};
  ex.subjectives.forEach(s => scores[s.id] = 999);
  const r = E.scoreExam(ex, { resp: {}, scores });
  assert.strictEqual(r.subScore, 60);
});
t('章节得分汇总正确', () => {
  const ex = E.buildExam(DATA, 5);
  const resp = {};
  ex.objective.forEach((q, i) => { if (i < 10) resp[q.id] = q.answer; });
  const r = E.scoreExam(ex, { resp, scores: {} });
  const sum = Object.keys(r.byCh).reduce((a, k) => a + r.byCh[k].correct, 0);
  assert.strictEqual(sum, 10);
});

console.log('\n[4] 统计与错题');
t('按章节统计正确率', () => {
  const h = [
    { qid: 'a', ch: 1, tag: 'X', ok: true, ts: 1 },
    { qid: 'b', ch: 1, tag: 'X', ok: false, ts: 2 },
    { qid: 'c', ch: 2, tag: 'Y', ok: true, ts: 3 },
  ];
  const s = E.statsFromHistory(h);
  assert.strictEqual(s.byCh[1].attempts, 2);
  assert.strictEqual(s.byCh[1].correct, 1);
  assert.strictEqual(s.byCh[1].rate, 0.5);
  assert.strictEqual(s.total.attempts, 3);
  assert.strictEqual(s.total.rate, 2 / 3);
});
t('错题取最后一次作答结果', () => {
  const h = [
    { qid: 'a', ch: 1, ok: false, ts: 1 },
    { qid: 'a', ch: 1, ok: true, ts: 2 },
    { qid: 'b', ch: 1, ok: false, ts: 3 },
  ];
  const w = E.deriveWrong(h);
  assert.strictEqual(w.length, 1);
  assert.strictEqual(w[0].qid, 'b');
});
t('薄弱章节排序（仅统计 attempts>=3）', () => {
  const h = [];
  for (let i = 0; i < 4; i++) h.push({ qid: 'x' + i, ch: 3, ok: i < 3, ts: i });
  for (let i = 0; i < 4; i++) h.push({ qid: 'y' + i, ch: 1, ok: true, ts: i });
  h.push({ qid: 'z', ch: 9, ok: false, ts: 9 });
  const s = E.statsFromHistory(h);
  const w = E.weakChapters(s, 3);
  assert.strictEqual(w[0].ch, 3);
  assert.ok(w.every(x => x.attempts >= 3));
});
t('薄弱章节不把高正确率（91%/100%）判为薄弱', () => {
  const h = [];
  for (let i = 0; i < 11; i++) h.push({ qid: 'hi' + i, ch: 1, ok: i < 10, ts: i }); // 90.9%
  for (let i = 0; i < 4; i++) h.push({ qid: 'pf' + i, ch: 2, ok: true, ts: i });    // 100%
  const s = E.statsFromHistory(h);
  assert.strictEqual(E.weakChapters(s, 3, 0.75).length, 0);
  assert.strictEqual(E.weakChapters(s, 3).length, 0);
});
t('掌握度分级', () => {
  assert.strictEqual(E.masteryLabel(1, 10).key, 'master');
  assert.strictEqual(E.masteryLabel(0.5, 10).key, 'weak');
  assert.strictEqual(E.masteryLabel(1, 1).key, 'unknown');
});

console.log('\n[5] 练习选题');
t('按章节过滤', () => {
  const qs = E.pickPractice(DATA, { chapters: [3], types: ['mc', 'tf'], count: 10 });
  assert.strictEqual(qs.length, 10);
  assert.ok(qs.every(q => q.ch === 3));
});
t('按题型过滤', () => {
  const qs = E.pickPractice(DATA, { chapters: [], types: ['tf'], count: 5 });
  assert.ok(qs.every(q => q.type === 'tf'));
});
t('错题优先（preferWrong）', () => {
  const hist = DATA.questions.filter(q => q.ch === 1).slice(0, 3)
    .map(q => ({ qid: q.id, ch: 1, tag: q.tag, ok: false, ts: 1 }));
  const qs = E.pickPractice(DATA, { chapters: [1], types: ['mc', 'tf'], count: 5, history: hist, preferWrong: true });
  const hit = qs.filter(q => hist.some(h => h.qid === q.id)).length;
  assert.ok(hit >= 2, '错题命中 ' + hit);
});

console.log('\n[6] 其它');
t('倒计时格式', () => {
  assert.strictEqual(E.fmtClock(0), '00:00');
  assert.strictEqual(E.fmtClock(59), '00:59');
  assert.strictEqual(E.fmtClock(5400), '90:00');
  assert.strictEqual(E.fmtClock(-10), '00:00');
});
t('天数计算', () => {
  assert.strictEqual(E.dayNumber('2026-12-01', new Date('2026-12-01T10:00:00')), 1);
  assert.strictEqual(E.dayNumber('2026-12-01', new Date('2026-12-05T23:00:00')), 5);
  assert.strictEqual(E.dayNumber('2026-12-01', new Date('2026-12-30T10:00:00')), 10);
  assert.strictEqual(E.dayNumber('2026-12-01', new Date('2026-12-30T10:00:00'), 6), 6);
  assert.strictEqual(E.dayNumber('2026-12-01', new Date('2026-12-30T10:00:00'), 9), 9);
});
t('打卡进度', () => {
  const plan = [{ day: 1, tasks: ['a', 'b'] }, { day: 2, tasks: ['c'] }];
  const p = E.planProgress(plan, { '1-0': true, '2-0': true });
  assert.strictEqual(p.total, 3);
  assert.strictEqual(p.finished, 2);
  assert.strictEqual(p.days[0].complete, false);
  assert.strictEqual(p.days[1].complete, true);
});
t('成绩评价分档', () => {
  assert.strictEqual(E.gradeOf(100).label, '优秀');
  assert.strictEqual(E.gradeOf(82).label, '良好');
  assert.strictEqual(E.gradeOf(61).label, '及格');
  assert.strictEqual(E.gradeOf(50).label, '接近及格');
  assert.strictEqual(E.gradeOf(20).label, '需要加强');
});
t('预估分：仅做 1 章 10 题（9 对）不虚报 90 分，返回 null', () => {
  const h = [];
  for (let i = 0; i < 10; i++) h.push({ qid: 'q1-' + i, ch: 1, ok: i < 9, ts: i });
  const st = E.statsFromHistory(h);
  const est = E.estimateScore(st, [], 6);
  assert.strictEqual(est.val, null);
  assert.strictEqual(est.source, 'pending');
});
t('预估分：满 30 题且覆盖 >= 3 章时按覆盖率保守折算且 <= 85', () => {
  const h = [];
  for (let ch of [1, 2, 3]) {
    for (let i = 0; i < 10; i++) h.push({ qid: 'q' + ch + '-' + i, ch, ok: true, ts: i });
  }
  const st = E.statsFromHistory(h);
  const est = E.estimateScore(st, [], 6);
  assert.strictEqual(est.source, 'practice');
  assert.strictEqual(est.val, 80); // 100 * (0.6 + 0.4 * 0.5) = 80 <= 85
});
t('预估分：有模考记录优先取最近模考成绩', () => {
  const h = [];
  for (let i = 0; i < 10; i++) h.push({ qid: 'q1-' + i, ch: 1, ok: i < 9, ts: i });
  const st = E.statsFromHistory(h);
  const est = E.estimateScore(st, [{ total: 68.4 }], 6);
  assert.strictEqual(est.source, 'exam');
  assert.strictEqual(est.val, 68);
});
t('主观题抽题：按章节、题型和数量（含 all）筛选', () => {
  const s1 = E.pickSubjectives(DATA, { chapters: [1, 2], types: ['calc'], count: 4, seed: 1 });
  assert.strictEqual(s1.length, 4);
  assert.ok(s1.every(x => (x.ch === 1 || x.ch === 2) && x.type === 'calc'));
  const sAll = E.pickSubjectives(DATA, { chapters: [3], types: ['term', 'short'], count: 'all', seed: 1 });
  assert.strictEqual(sAll.length, 7); // 5 term + 2 short in DATA
});
t('训练状态过滤：active 排除 archived，priority 仅选优先，all 全含', () => {
  const mixed = {
    questions: [
      { id: 'm1', ch: 1, type: 'mc', stem: 'a', options: ['a','b','c','d'], answer: 0, status: 'active' },
      { id: 'm2', ch: 1, type: 'mc', stem: 'b', options: ['a','b','c','d'], answer: 0, status: 'priority' },
      { id: 'm3', ch: 1, type: 'mc', stem: 'c', options: ['a','b','c','d'], answer: 0, status: 'archived' }
    ],
    subjectives: [
      { id: 'ms1', ch: 1, type: 'calc', stem: 'sa', max: 10, model: 'm', points: ['1'], status: 'priority' },
      { id: 'ms2', ch: 1, type: 'calc', stem: 'sb', max: 10, model: 'm', points: ['1'], status: 'archived' }
    ]
  };
  const act = E.pickPractice(mixed, { chapters: [1], types: ['mc'], count: 10, status: 'active', seed: 1 });
  assert.deepStrictEqual(act.map(x => x.id).sort(), ['m1', 'm2']);
  const prio = E.pickPractice(mixed, { chapters: [1], types: ['mc'], count: 10, status: 'priority', seed: 1 });
  assert.deepStrictEqual(prio.map(x => x.id), ['m2']);
  const all = E.pickPractice(mixed, { chapters: [1], types: ['mc'], count: 10, status: 'all', seed: 1 });
  assert.strictEqual(all.length, 3);
  const subAct = E.pickSubjectives(mixed, { chapters: [1], types: ['calc'], count: 10, status: 'active', seed: 1 });
  assert.deepStrictEqual(subAct.map(x => x.id), ['ms1']);
});
t('quotas 跳过权重为 0 的章节', () => {
  const q = E.quotas(20, { 1: 0.5, 5: 0, 7: 0.5 });
  assert.strictEqual(q[5], undefined);
  assert.strictEqual(q[1] + q[7], 20);
});
t('buildExam 永不抽取 archived 题目且遵守 0 权重章节', () => {
  const d = JSON.parse(JSON.stringify(DATA));
  d.questions.forEach(q => { if (q.ch === 2) q.status = 'archived'; });
  d.subjectives.forEach(s => { if (s.ch === 2) s.status = 'archived'; });
  E.setWeights({ 1: 0.25, 2: 0, 3: 0.25, 8: 0.2, 9: 0.15, 10: 0.15 });
  const ex = E.buildExam(d, 77);
  assert.ok(ex.objective.every(q => q.status !== 'archived' && q.ch !== 2));
  assert.ok(ex.subjectives.every(s => s.status !== 'archived' && s.ch !== 2));
  E.setWeights({ 1: 0.20, 2: 0.15, 3: 0.20, 8: 0.15, 9: 0.15, 10: 0.15 });
});
t('pickPractice 在常规模式下对 priority 题目给予明显加权', () => {
  const qs = [];
  for (let i = 0; i < 10; i++) qs.push({ id: 'a' + i, ch: 1, type: 'mc', stem: 'a', options: ['1','2','3','4'], answer: 0, status: 'active' });
  for (let i = 0; i < 10; i++) qs.push({ id: 'p' + i, ch: 1, type: 'mc', stem: 'p', options: ['1','2','3','4'], answer: 0, status: 'priority' });
  let prioHits = 0;
  for (let s = 1; s <= 15; s++) {
    const picked = E.pickPractice({ questions: qs }, { chapters: [1], types: ['mc'], count: 6, seed: s });
    prioHits += picked.filter(x => x.status === 'priority').length;
  }
  assert.ok(prioHits > 45, '期望 priority 命中高于均等期望 45，实际 ' + prioHits);
});

console.log('\n[7] 真实数据（多科目）');
t('data/ 下每个科目数据都可解析且结构完整', () => {
  const fs = require('fs');
  const files = fs.readdirSync('./data').filter(f => f.endsWith('.js'));
  assert.ok(files.length >= 1);
  const subjects = [];
  files.forEach(f => {
    const src = fs.readFileSync('./data/' + f, 'utf8');
    const sandbox = { QUIZ_SUBJECTS: [] };
    new Function('window', src)(sandbox);
    subjects.push.apply(subjects, sandbox.QUIZ_SUBJECTS);
  });
  subjects.forEach(D => {
    assert.ok(D.id && D.name);
    assert.ok(D.chapters && D.chapters.length, D.id + ' 缺章节');
    assert.ok(D.plan && D.plan.length, D.id + ' 缺计划');
    D.questions.forEach(q => {
      assert.ok(q.id && q.stem, D.id + ' 题目缺字段');
      assert.ok(E.isCorrect(q, q.answer) === true, D.id + '/' + q.id + ' 自身答案判错');
      assert.ok(D.chapters.some(c => Number(c.ch) === Number(q.ch)), D.id + '/' + q.id + ' 章节不在列表');
    });
    D.subjectives.forEach(s => {
      assert.ok(s.id && s.stem && s.model);
      if (D.exam && D.exam.points && D.exam.points[s.type] !== undefined) {
        assert.strictEqual(s.max, D.exam.points[s.type], D.id + '/' + s.id + ' max 与 exam.points 不一致');
      }
    });
    E.setChapters(D.chapters.reduce((m, c) => (m[c.ch] = c.name, m), {}));
    E.setWeights(D.weights && Object.keys(D.weights).length ? D.weights : E.evenWeights(D.chapters));
    E.setExamConfig(D.exam || null);
    const ex = E.buildExam(D, 42);
    const sc = E.scoreExam(ex, { resp: {}, scores: {} });
    assert.strictEqual(sc.objMax, 40, D.id + ' 客观满分应为 40');
    assert.strictEqual(sc.subMax, 60, D.id + ' 主观满分应为 60');
    assert.strictEqual(sc.max, 100, D.id + ' 模考总满分应为 100');
    (D.cards || []).forEach(c => assert.ok(c.front && c.back));
    console.log('    → %s：%d 章 / 客观 %d / 主观 %d / 闪卡 %d',
      D.name, D.chapters.length, D.questions.length, D.subjectives.length, (D.cards || []).length);
  });
});

console.log('\n结果：%d 通过 / %d 失败\n', pass, fail);
process.exit(fail ? 1 : 0);
