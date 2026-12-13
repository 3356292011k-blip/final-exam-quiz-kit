---
name: quiz-bank-builder
description: 从课程 PPT、复习提纲、习题集与手写笔记中提取、校准并生成标准化期末刷题题库（JSON / JS），适配离线多科目答题训练站。
---

# 题库提取与更新 Skill（Quiz Bank Builder）

本 Skill 用于指导 AI Agent 将用户的原始复习资料（PDF / PPT / Word / Markdown / 手写笔记图片）整理为**结构标准、考点对齐、无剧透、可直接导入刷题网站**的题库文件。

## 适用场景

- 首次为某门课程建立题库（客观题 + 主观题 + 名词闪卡 + 复习计划）。
- 已有基于 PPT 的旧题库，新增了复习提纲、习题或手写笔记，需要按新提纲增补高频题并归档超纲题。
- 需要校验外部 JSON 题库是否符合答题训练站的数据契约，并编译为静态 `.js` 数据文件。

## 硬性原则

1. **原始资料只读**：严禁修改、覆盖或删除用户的原始课件、提纲、手写照片或历史作答记录。
2. **模糊手写绝不猜测**：遇到手写字迹模糊、公式下标不清、数据残缺或口径有歧义处，必须单独列入「待人工确认清单」，由用户确认后再入库。
3. **防剧透原则**：题干不得包含考点标签或答案暗示；`tag`、`source`、`outlineCh`、`level`、`status` 仅在判分/翻面后展示。
4. **公式排版规范**：行内上下标统一使用轻量格式（如 `z_{0.025}`、`E_d`、`x^2`、`χ²_{α/2}(n−1)`），前端 `rich()` 会自动渲染为标准 `<sub>` / `<sup>`。

---

## 学科口径配置区（可按课程替换）

> 使用前请复制 `templates/subject_config.md` 或在此处补充当前学科的专属口径。不同教材/老师对同一概念的约定可能不同，务必先对齐口径再出题。

```yaml
subject_id: "demo-cs"                 # 唯一英文标识（字母/数字/连字符）
subject_name: "课程名称"               # 展示名，如：数据结构、统计学
glyph: "课"                           # 顶栏单字徽标
target_score: 60                      # 目标及格分
plan_days: 7                          # 打卡复习天数（如 6 / 7 / 10）

# 模考卷面结构（总分建议为 100）
exam:
  mc: 15                              # 单选题数
  tf: 5                               # 判断题数
  term: 4                             # 名词解释题数
  calc: 3                             # 计算/应用题数
  short: 2                            # 简答题数
  points: { mc: 2, tf: 2, term: 4, calc: 10, short: 7 }
  seconds: 5400                       # 限时（秒），5400 = 90 分钟

# 学科特定口径（按需填写，避免与教材/老师冲突）
conventions:
  - "示例1（统计学）：四分位数位置按复习提纲采用 (n+1)/4 而非 np"
  - "示例2（经济学）：需求价格弹性默认取正值 E_d = -(dQ/dP)·(P/Q)"
  - "示例3（通用）：不在本学期考试提纲内的章节标记 archived: true，权重设为 0"
```

---

## 标准执行流程（先分析、确认后再写文件）

### 第一步：资料盘点与手写转写
1. 扫描用户指定的资料目录（使用相对路径，如 `./materials/<课程名>/`），列出新增文件清单（PPT / PDF / 习题 / 提纲 / 手写图片）。
2. 提取各章节的核心考点、题型要求与例题；如包含手写件或扫描件，逐页转写并将字迹模糊、公式不清、多口径歧义项汇总为 **「待人工确认清单」**。

### 第二步：新旧对比与有效性筛选
1. 对照「最新复习提纲」与「现有题库（如有）」：
   - 标出提纲重点覆盖但题库缺失的考点与题型（新题标记 `status: "priority"`）。
   - 标出超纲或低效重复题，建议标记 `status: "archived"`（而非直接物理删除），并在对应章节设置 `archived: true`、权重 `0`。
2. 向用户输出 **《题库更新计划》**（包含章节结构、新增题量、口径确认项与待人工确认清单），等用户确认后再生成题库。

### 第三步：生成标准题库并校验
1. 输出标准 JSON 文件（结构见下方 Schema，可参考 `sample_data/sample_subject.json`）。
2. 每道题必须包含完整的 5 维训练元数据：
   - `source`：题目来源（如 `"复习提纲"` / `"课后习题"` / `"手写笔记"`）
   - `outlineCh`：对应的提纲章节名（如 `"第1章·绪论"`）
   - `tag`：核心考点（判分后展示，用于薄弱考点统计）
   - `level`：难度（`1` 基础 / `2` 中等 / `3` 拔高）
   - `status`：训练状态（`"priority"` 高频优先 / `"active"` 核心在练 / `"archived"` 已归档）
3. 运行内置校验脚本确保 0 报错：

```bash
# 仅校验 JSON 题库结构与字段合法性
python3 .agents/skills/quiz-bank-builder/scripts/validate_bank.py path/to/your_subject.json

# 校验并编译为前端静态科目文件（供托管/离线打包使用）
python3 .agents/skills/quiz-bank-builder/scripts/validate_bank.py path/to/your_subject.json --out-js path/to/quiz/data/your_subject.js
```

4. 若用户直接在浏览器中使用，可将生成的 `.json` 文件通过网站 **「设置 → 导入自定义题库（JSON）」** 或顶栏 **「+ 导入题库」** 一键载入，无需修改网站源码。

---

## 标准 JSON 题库 Schema 速查

```json
{
  "id": "demo-cs",
  "glyph": "计",
  "name": "计算机基础（示例）",
  "subtitle": "3 章 · 12 客观 + 3 主观 · 6 闪卡",
  "range": "示例教材 · 第 1–3 章",
  "target": 60,
  "hero": {
    "title": "先拿稳基础概念，再攻核心计算",
    "desc": "涵盖 3 章核心考点与解析，适合快速熟悉刷题站流程。"
  },
  "exam": {
    "mc": 4, "tf": 2, "term": 1, "calc": 1, "short": 1,
    "points": { "mc": 5, "tf": 5, "term": 20, "calc": 30, "short": 20 },
    "seconds": 1800
  },
  "chapters": [
    { "ch": 1, "name": "计算机系统基础", "short": "第1章 系统基础" }
  ],
  "weights": { "1": 1 },
  "plan": [
    { "day": 1, "title": "第 1 章基础突破", "chapters": [1], "tasks": ["分章练习：第 1 章 10 题", "闪卡过一遍核心名词"] }
  ],
  "questions": [
    {
      "id": "q1-001", "ch": 1, "type": "mc",
      "stem": "题干内容（不含答案剧透）",
      "options": ["选项A", "选项B", "选项C", "选项D"],
      "answer": 0,
      "explain": "简明解析，说明正确原因及常见干扰项错在哪。",
      "tag": "考点标签", "level": 1,
      "source": "复习提纲", "outlineCh": "第1章·计算机系统基础", "status": "priority"
    },
    {
      "id": "q1-002", "ch": 1, "type": "tf",
      "stem": "判断题题干。",
      "answer": true,
      "explain": "判断依据与纠错说明。",
      "tag": "考点标签", "level": 1,
      "source": "课后习题", "outlineCh": "第1章·计算机系统基础", "status": "active"
    }
  ],
  "subjectives": [
    {
      "id": "s1-001", "ch": 1, "type": "term", "max": 4,
      "stem": "名词解释：某核心概念",
      "model": "标准参考答案文本。",
      "points": ["得分点1（2分）", "得分点2（2分）"],
      "tag": "核心概念", "level": 1,
      "source": "复习提纲", "outlineCh": "第1章·计算机系统基础", "status": "priority"
    }
  ],
  "cards": [
    { "id": "c1-001", "ch": 1, "front": "核心名词", "back": "准确、精炼的定义与记忆要点。" }
  ]
}
```
