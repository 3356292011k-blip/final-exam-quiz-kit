# 期末答题训练站（离线多科目刷题前端）

一个**完全离线、免注册、支持一键导入自定义 JSON 题库**的期末备考刷题网站。默认内置一套脱敏的「计算机基础（示例）」题库，打开即可体验。

## 快速开始
- **本地打开**：双击 `index.html`（macOS 也可双击 `启动答题网站.command`），推荐 Chrome / Edge。
- **导入自己的课程题库**：点击顶栏 **「+ 导入题库」**（手机端在左上角科目下拉菜单内），复制内置 Prompt 发给任意网页端 AI（ChatGPT / Gemini / DeepSeek / Kimi），将返回的 JSON 直接粘贴或上传即可导入。
- **AI IDE 自动化提取**：完整说明见上一级目录的 `../README.md` 与 `../.agents/skills/quiz-bank-builder/SKILL.md`。

## 自测

```bash
node test_engine.js
python3 ../.agents/skills/quiz-bank-builder/scripts/validate_bank.py sample_data/sample_subject.json
```
