# 网页端 AI 通用题库生成 Prompt

如果你没有安装本地 AI IDE（如 Antigravity / Cursor / Claude Code），可以直接复制下面这段 Prompt，连同你的 **课程复习提纲、PPT 文本或笔记** 一起发给 ChatGPT / Gemini / DeepSeek / Kimi，让它输出标准 JSON，再回到刷题网站一键导入即可。

---

```text
请你扮演一名高校期末备考命题专家，根据我提供的课程复习资料（提纲/PPT/笔记），为我生成一份可直接导入离线刷题网站的标准 JSON 题库。

【严格要求】
1. 只输出一个合法的 JSON 代码块（不要夹杂多余解释文字，也不要使用注释或尾随逗号）。
2. 题干严禁剧透答案或直接写出考点名；每道客观题都要写清解析（说明正确答案原因及干扰项错因）。
3. 公式上下标请用简洁纯文本写法，如 x_1、z_{0.025}、n^2、σ^2，网站会自动排版。
4. 单选题（type: "mc"）必须有 4 个选项，answer 为 0/1/2/3 整数索引；判断题（type: "tf"）answer 为 true 或 false。
5. 主观题 type 只能是 "term"（名词解释）、"calc"（计算题）、"short"（简答题），需给出 model（参考答案）与 points（得分点数组）。
6. 每道题请尽量附带 tag（考点）、level（1基础/2中等/3拔高）、source（来源）、outlineCh（对应提纲章节）、status（"priority"高频优先 或 "active"常规在练）。

【JSON 结构模板】
{
  "id": "my-course",
  "glyph": "课",
  "name": "课程名称",
  "subtitle": "期末冲刺 · 3 章 · 目标 60 分",
  "range": "教材或提纲范围",
  "target": 60,
  "hero": {
    "title": "先拿稳基础分，再攻高频计算",
    "desc": "基于本学期复习提纲整理的专属题库。"
  },
  "exam": {
    "mc": 10, "tf": 5, "term": 3, "calc": 2, "short": 2,
    "points": { "mc": 3, "tf": 2, "term": 4, "calc": 12, "short": 12 },
    "seconds": 5400
  },
  "chapters": [
    { "ch": 1, "name": "第1章完整名称", "short": "第1章 简称" }
  ],
  "plan": [
    { "day": 1, "title": "第1章过关", "chapters": [1], "tasks": ["分章练习：第1章 10 题", "闪卡背诵核心名词"] }
  ],
  "questions": [
    {
      "id": "q1-001", "ch": 1, "type": "mc",
      "stem": "题干内容（　）",
      "options": ["选项A", "选项B", "选项C", "选项D"],
      "answer": 0,
      "explain": "解析内容",
      "tag": "考点名", "level": 1, "source": "复习提纲", "outlineCh": "第1章", "status": "priority"
    },
    {
      "id": "q1-002", "ch": 1, "type": "tf",
      "stem": "判断题题干。",
      "answer": true,
      "explain": "解析内容",
      "tag": "考点名", "level": 1, "source": "复习提纲", "outlineCh": "第1章", "status": "active"
    }
  ],
  "subjectives": [
    {
      "id": "s1-001", "ch": 1, "type": "term", "max": 4,
      "stem": "名词解释：某概念",
      "model": "标准答案",
      "points": ["要点1（2分）", "要点2（2分）"],
      "tag": "核心概念", "level": 1, "source": "复习提纲", "outlineCh": "第1章", "status": "priority"
    }
  ],
  "cards": [
    { "id": "c1-001", "ch": 1, "front": "核心名词", "back": "准确定义" }
  ]
}

下面是我本门课的复习资料，请为每个章节生成足够数量的客观题（单选+判断）、主观题和名词闪卡：
（在此粘贴你的课程提纲 / PPT 文本 / 笔记）
```
