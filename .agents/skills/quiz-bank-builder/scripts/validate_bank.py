#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""通用题库 JSON 校验与静态 JS 编译脚本（无学科硬编码、无绝对路径依赖）。

用法：
  python3 validate_bank.py sample_data/sample_subject.json
  python3 validate_bank.py my_course.json --out-js path/to/quiz/data/my_course.js
"""

import argparse
import json
import os
import re
import sys

VALID_STATUS = {"active", "priority", "archived"}
VALID_SUBJ_TYPES = {"term", "calc", "short"}


def validate_bank(data):
    errors = []
    warnings = []

    if not isinstance(data, dict):
        return ["根节点必须是 JSON 对象（{ ... }）"], warnings

    sid = data.get("id")
    if not isinstance(sid, str) or not re.match(r"^[a-zA-Z0-9_-]{2,40}$", sid):
        errors.append("字段 id 必须是 2-40 位字母/数字/下划线/连字符")

    name = data.get("name")
    if not isinstance(name, str) or not name.strip():
        errors.append("字段 name（科目名称）不能为空")

    chapters = data.get("chapters")
    if not isinstance(chapters, list) or not chapters:
        errors.append("字段 chapters 必须是非空数组")
        ch_ids = set()
    else:
        ch_ids = set()
        for idx, c in enumerate(chapters):
            if not isinstance(c, dict) or not isinstance(c.get("ch"), int):
                errors.append(f"chapters[{idx}] 缺少整数 ch")
                continue
            if c["ch"] in ch_ids:
                errors.append(f"chapters 中章节号 {c['ch']} 重复")
            ch_ids.add(c["ch"])
            if not c.get("name"):
                errors.append(f"chapters[{idx}] 缺少 name")

    questions = data.get("questions")
    if not isinstance(questions, list) or not questions:
        errors.append("字段 questions 必须是非空数组")
    else:
        q_ids = set()
        for idx, q in enumerate(questions):
            loc = f"questions[{idx}]"
            if not isinstance(q, dict):
                errors.append(f"{loc} 不是对象")
                continue
            qid = q.get("id")
            if not isinstance(qid, str) or not qid.strip():
                errors.append(f"{loc} 缺少 id")
            elif qid in q_ids:
                errors.append(f"{loc} id 重复：{qid}")
            else:
                q_ids.add(qid)

            if ch_ids and q.get("ch") not in ch_ids:
                errors.append(f"{loc}({qid}) 的 ch={q.get('ch')} 不在 chapters 列表中")

            qtype = q.get("type")
            if qtype not in ("mc", "tf"):
                errors.append(f"{loc}({qid}) 的 type 必须是 'mc' 或 'tf'")
            elif qtype == "mc":
                opts = q.get("options")
                ans = q.get("answer")
                if not isinstance(opts, list) or len(opts) < 2:
                    errors.append(f"{loc}({qid}) 单选题 options 至少 2 项")
                elif not isinstance(ans, int) or isinstance(ans, bool) or not (0 <= ans < len(opts)):
                    errors.append(f"{loc}({qid}) 单选题 answer 必须是合法选项索引")
            else:
                if not isinstance(q.get("answer"), bool):
                    errors.append(f"{loc}({qid}) 判断题 answer 必须是 true 或 false")

            if not isinstance(q.get("stem"), str) or not q["stem"].strip():
                errors.append(f"{loc}({qid}) 缺少题干 stem")

            st = q.get("status")
            if st is not None and st not in VALID_STATUS:
                errors.append(f"{loc}({qid}) 的 status={st!r} 不合法，应为 {sorted(VALID_STATUS)}")
            if not q.get("explain"):
                warnings.append(f"{loc}({qid}) 缺少解析 explain")

    subjectives = data.get("subjectives", [])
    if not isinstance(subjectives, list):
        errors.append("字段 subjectives 必须是数组")
    else:
        s_ids = set()
        for idx, s in enumerate(subjectives):
            loc = f"subjectives[{idx}]"
            if not isinstance(s, dict):
                errors.append(f"{loc} 不是对象")
                continue
            sid_q = s.get("id")
            if not isinstance(sid_q, str) or not sid_q.strip():
                errors.append(f"{loc} 缺少 id")
            elif sid_q in s_ids:
                errors.append(f"{loc} id 重复：{sid_q}")
            else:
                s_ids.add(sid_q)
            if ch_ids and s.get("ch") not in ch_ids:
                errors.append(f"{loc}({sid_q}) 的 ch={s.get('ch')} 不在 chapters 列表中")
            if s.get("type") not in VALID_SUBJ_TYPES:
                errors.append(f"{loc}({sid_q}) 的 type 必须是 term / calc / short")
            if not isinstance(s.get("max"), (int, float)) or s["max"] <= 0:
                errors.append(f"{loc}({sid_q}) 缺少正数分值 max")
            if not s.get("stem") or not s.get("model"):
                errors.append(f"{loc}({sid_q}) 缺少 stem 或参考答案 model")

    cards = data.get("cards", [])
    if not isinstance(cards, list):
        errors.append("字段 cards 必须是数组")
    else:
        for idx, c in enumerate(cards):
            if not isinstance(c, dict) or not c.get("front") or not c.get("back"):
                errors.append(f"cards[{idx}] 缺少 front 或 back")

    return errors, warnings


def main():
    parser = argparse.ArgumentParser(description="校验标准题库 JSON 并可选编译为前端 data/*.js")
    parser.add_argument("input_json", help="输入的标准题库 JSON 路径")
    parser.add_argument("--out-js", help="可选：输出为前端可加载的 JS 文件路径")
    args = parser.parse_args()

    with open(args.input_json, "r", encoding="utf-8") as f:
        data = json.load(f)

    errors, warnings = validate_bank(data)
    q_n = len(data.get("questions", [])) if isinstance(data, dict) else 0
    s_n = len(data.get("subjectives", [])) if isinstance(data, dict) else 0
    c_n = len(data.get("cards", [])) if isinstance(data, dict) else 0
    ch_n = len(data.get("chapters", [])) if isinstance(data, dict) else 0

    print(f"科目：{data.get('name', '?')} ({data.get('id', '?')})")
    print(f"规模：{ch_n} 章 / 客观 {q_n} 题 / 主观 {s_n} 题 / 闪卡 {c_n} 张")

    if warnings:
        print(f"警告（{len(warnings)} 条，仅展示前 5 条）：")
        for w in warnings[:5]:
            print("  ⚠", w)

    if errors:
        print(f"校验失败（{len(errors)} 条错误）：", file=sys.stderr)
        for e in errors[:20]:
            print("  ✗", e, file=sys.stderr)
        sys.exit(1)

    print("✓ 校验通过，结构与字段 100% 兼容答题训练站。")

    if args.out_js:
        out_dir = os.path.dirname(os.path.abspath(args.out_js))
        os.makedirs(out_dir, exist_ok=True)
        payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        js = (
            f"/* {data.get('name', '')} · 科目数据（由 validate_bank.py 生成） */\n"
            "window.QUIZ_SUBJECTS = window.QUIZ_SUBJECTS || [];\n"
            f"window.QUIZ_SUBJECTS.push({payload});\n"
        )
        with open(args.out_js, "w", encoding="utf-8") as f:
            f.write(js)
        print(f"✓ 已编译输出：{args.out_js}")


if __name__ == "__main__":
    main()
