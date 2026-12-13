# 期末答题训练站 + 题库提取 Skill

一个**完全离线、免注册、支持多科目扩展**的期末备考刷题网站，配套一套可复用的 **AI 题库提取 Skill（`quiz-bank-builder`）**。支持分章刷题、主观题逐分自评、全真模拟考、错题本、名词闪卡与复习打卡，全部进度保存在本地浏览器。

---

## 目录导航

```text
.
├── README.md                                  # 本说明文档
├── .agents/skills/quiz-bank-builder/          # 题库提取 Skill（AI IDE 可自动识别）
│   ├── SKILL.md                               # 提取流程 + 学科口径配置模板
│   ├── templates/subject_config.md            # 学科口径填写模板
│   ├── templates/prompt_web_ai.md             # 网页端 AI 通用题库生成 Prompt
│   ├── scripts/validate_bank.py               # 标准 JSON 题库校验与编译脚本
│   └── sample_data/sample_subject.json        # 脱敏示例题库（计算机基础）
└── quiz/                                      # 纯静态答题网站前端（开箱即用）
    ├── index.html · styles.css · engine.js · app.js
    ├── data/sample_cs.js                      # 默认内置示例科目
    ├── sample_data/sample_subject.json        # 示例 JSON，可直接体验上传导入
    ├── test_engine.js                         # 引擎单元测试（node test_engine.js）
    └── 启动答题网站.command                     # macOS 双击启动器
```

---

## 用法一：懂 AI IDE 的用户（Antigravity / Cursor / Claude Code）

如果你使用支持 Agent Skills 的 AI IDE，可以让 AI 直接读取你的课件、提纲和手写笔记，自动完成**手写转写 → 考点对齐 → 校验入库**。

### 1. 准备课程资料
在项目下新建你的课程资料目录（例如 `./materials/你的课程名/`），把复习提纲、PPT/PDF、课后习题或手写笔记照片放进去。

### 2. 配置学科口径（推荐）
打开 `.agents/skills/quiz-bank-builder/templates/subject_config.md`，填好以下信息（尤其是容易与通用教材冲突的口径）：
- 考试题型与分值结构（如单选/判断/名词/计算/简答及限时）；
- 学科特殊约定（如统计学的四分位数公式口径、是否直接对比显著性水平等）；
- 本学期不考的章节（AI 会将其归档为 `archived` 而非硬删）。

### 3. 触发 Skill 自动生成/更新题库
在 AI IDE 对话框中直接输入类似指令：

> 请使用 `quiz-bank-builder` Skill，扫描 `./materials/我的课程/` 中的复习提纲、PPT 和手写笔记，先输出「待人工确认清单」与《题库更新计划》，我确认后再生成标准 JSON 题库。

### 4. 校验与载入
AI 生成 JSON 后，运行校验脚本确认字段 100% 兼容：

```bash
# 1) 仅校验 JSON 结构与字段合法性
python3 .agents/skills/quiz-bank-builder/scripts/validate_bank.py path/to/my_course.json

# 2) （可选）编译为静态 JS 放入 quiz/data/，并在 quiz/index.html 中引入
python3 .agents/skills/quiz-bank-builder/scripts/validate_bank.py path/to/my_course.json --out-js quiz/data/my_course.js
```

也可以跳过编译，直接打开网页点击 **「+ 导入题库」** 上传 JSON 文件即可开始刷题。

---

## 用法二：普通用户（零代码、直接刷题 + 网页端 AI 造题）

不懂命令行或本地 Agent 也能在 3 分钟内建好自己的期末刷题库：

### 1. 打开答题网站
- **在线版**：直接访问分享给你的在线链接（免安装，手机/电脑均可用）。
- **本地版**：进入 `quiz/`，双击 `index.html`（macOS 也可双击 `启动答题网站.command`），推荐用 Chrome / Edge 打开。首次打开内置了一套「计算机基础（示例）」可直接体验。

### 2. 用网页端 AI 生成专属题库
1. 点击网站顶栏的 **「+ 导入题库」**（手机端在左上角科目下拉菜单内，或进入 **设置 → 自定义题库**）。
2. 在弹窗中点击 **「一键复制 Prompt」**。
3. 打开任意网页端 AI（ChatGPT / Gemini / DeepSeek / Kimi），粘贴 Prompt 并附上你的课程提纲、PPT 文本或复习笔记。
4. AI 会输出一份标准 JSON 代码块。

### 3. 一键导入开始刷题
- **方式 A（推荐，最省事）**：在网站「导入自定义题库」弹窗切换到 **「直接粘贴 / 上传 JSON」**，把 AI 生成的代码直接粘贴进去，点击 **「解析并导入题库」**。
- **方式 B**：把 JSON 保存为 `.json` 文件后点击 **「上传 .json 文件」** 导入（也可以先上传 `quiz/sample_data/sample_subject.json` 体验导入流程）。

---

## 核心功能一览

- **分章刷题**：按章节、题型与训练状态（核心在练 / 高频优先 / 全部）筛选，答完即判分并展示解析与考点标签；支持键盘快捷键（`A-D` / `1-4` / `T-F` / 方向键 + `Enter`）。
- **主观题专项与逐分自评**：先写思路，再对照参考答案与得分点逐分打分。
- **全真模拟考**：全屏考试态隔离（防误点退出）、大字号倒计时、题号矩阵自由跳题、交卷停表后统一自评。
- **错题本与名词闪卡**：错题默认隐藏答案防剧透，答对一次移出；闪卡翻面前不渲染背面 DOM，标记「还不熟」会在下一轮优先出现。
- **隐私与数据**：所有刷题进度与自定义导入的题库仅保存在当前浏览器 `localStorage`，不上传服务器；换设备可在 **设置 → 导出/导入进度** 迁移。

## 自测命令

```bash
# 运行核心引擎单元测试
cd quiz && node test_engine.js

# 校验脱敏示例题库
python3 .agents/skills/quiz-bank-builder/scripts/validate_bank.py quiz/sample_data/sample_subject.json
```
