#!/usr/bin/env node
/**
 * standards-check —— 平台无关的 AGENTS.md 规则检查器
 *
 * 分层设计（关键：通用与本机不耦合）：
 *   通用规则：<本脚本目录>/rules.json            ← 不含绝对路径，可随开源发布
  *   本机规则：$STANDARDS_LOCAL 或 ./coding-standards.local.json  ← 含本机路径，不入库
 *   加载时本机规则追加在通用规则之后；同 id 时本机覆盖通用。
 *
 * 三种运行模式：
 *   --cmd "<命令>"        检查单条命令
 *   --session <路径>      检查一次会话
 *   --all [根目录]        扫全部历史
 *
 * 退出码：0 无违规 / 1 有违规 / 2 参数或配置错误
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');

// ─────────────────────────────────────────────────────────────
// 规则加载（分层）
// ─────────────────────────────────────────────────────────────

function readJson(p) {
  const raw = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

/** 通用规则：与脚本同目录的 rules.json。 */
function commonRulesPath() {
  return path.join(__dirname, 'rules.json');
}

/** 本机规则：环境变量优先，其次项目内的 coding-standards.local.json。 */
function localRulesCandidates() {
  const out = [];
  if (process.env.STANDARDS_LOCAL) out.push(process.env.STANDARDS_LOCAL);
  out.push(path.join(process.cwd(), 'coding-standards.local.json'));
  return out;
}

function loadRules() {
  const sources = [];
  const merged = new Map();

  // 1. 通用
  const cp = commonRulesPath();
  try {
    const cfg = readJson(cp);
    sources.push({ path: cp, count: (cfg.rules || []).length, kind: 'common' });
    for (const r of cfg.rules || []) merged.set(r.id, r);
  } catch {
    /* 通用规则缺失不致命 */
  }

  // 2. 本机（覆盖同 id）
  for (const lp of localRulesCandidates()) {
    if (!fs.existsSync(lp)) continue;
    try {
      const cfg = readJson(lp);
      sources.push({ path: lp, count: (cfg.rules || []).length, kind: 'local' });
      for (const r of cfg.rules || []) merged.set(r.id, r);
    } catch (e) {
      sources.push({ path: lp, error: String(e.message || e), kind: 'local' });
    }
    break; // 只用第一个存在的
  }

  if (!merged.size) {
    // 兜底：内置最小规则
    for (const r of DEFAULT_RULES) merged.set(r.id, r);
    sources.push({ path: '(内置默认)', count: DEFAULT_RULES.length, kind: 'builtin' });
  }

  return { rules: { version: 2, rules: [...merged.values()] }, sources };
}

const DEFAULT_RULES = [
  {
    id: 'blind-sleep',
    name: '禁止盲等',
    kind: 'blindSleep',
    enabled: true,
    minSeconds: 10,
    message:
      '检测到 Start-Sleep ≥ {n}s 且前后没有可观测检查。改成可观测轮询，或后台任务 + job_output(wait:true)。',
  },
];

// ─────────────────────────────────────────────────────────────
// 判定原语（纯函数）
// ─────────────────────────────────────────────────────────────

const OBSERVE_RE =
  /(Get-ChildItem|Test-Path|Measure-Object|\.Count|Get-Process|Test-NetConnection|Get-Content|Wait-FileCount|Wait-FileStable|Wait-ProcessExit|job_output|tail\s|\bls\s|\bstat\s)/i;

/**
 * 判定命令里是否含「无观测的纯等待」，返回等待秒数（0 = 不是盲等）。
 *
 * 支持的形式（2026-12-07 扩充）：
 *   Start-Sleep -Seconds 15 / Start-Sleep 15      PowerShell
 *   sleep 15                                       bash
 *   ping -n 10 127.0.0.1                          Windows「ping 次数」常被用作等待
 *   timeout /t 20                                  Windows timeout
 *   timeout 20                                    单独出现才算；带后续命令是 Linux 的 timeout 命令
 *
 * 明确不算等待：
 *   timeout 30 curl ...    Linux timeout 命令（限时执行，不是等待）
 *   ping -c 10 host        Linux ping 计数（正常探测）
 *   Wait-* 系列             项目自带的可观测轮询工具
 */
function blindSleepSeconds(command, minSeconds = 10) {
  const cmd = String(command ?? '');
  // 项目自带的可观测轮询工具，直接放行
  if (/Wait-(Until|FileCount|FileStable|ProcessExit)/i.test(cmd)) return 0;

  // 每种形式：正则 + 把捕获值换算成秒。（2026-12-07：sleep 支持 s/m/h/d 单位，必须换算）
  const patterns = [
    // PowerShell Start-Sleep -Seconds N / Start-Sleep N
    { re: /Start-Sleep\s+(?:-Seconds\s+)?(\d+)/i, toSec: (v) => v },
    // bash sleep N / sleep 15s / sleep 2m / sleep 1h（coreutils 支持单位后缀）
    // 前锚 (?:^|[;&|]\s*) 已能避开 sleepInMs 这类标识符，不需要再限制尾部
    {
      re: /(?:^|[;&|]\s*)sleep\s+(\d+)([smhd])?(?=\s|$|;|\||&)/i,
      toSec: (v, unit) => {
        const mult = { s: 1, m: 60, h: 3600, d: 86400 }[(unit || 's').toLowerCase()] || 1;
        return v * mult;
      },
    },
    // Windows ping -n N（次数，约 1 秒/包）。-n 是 Windows 专有；Linux 用 -c，不算等待
    { re: /ping\s+-n\s+(\d+)/i, toSec: (v) => v },
    // Windows timeout /t N
    { re: /timeout\s+\/t\s+(\d+)/i, toSec: (v) => v },
    // 裸 timeout N：只有「timeout + 数字 + 行尾/分隔符/重定向」才算等待。
    // 后面跟命令（timeout 30 curl ...）是 Linux 的限时执行，不是等待。
    // 允许重定向尾巴：>NUL / 2>NUL / 2>&1 / >/dev/null（脚本里 timeout 必带这些）
    {
      re: /(?:^|[;&|]\s*)timeout\s+(\d+)\s*(?=$|[;&|]|[12]?>>?|[12]?>&)/i,
      toSec: (v) => v,
    },
  ];

  // 取所有匹配里的最大等待秒数（而非第一个）。
  // 原来的「首个命中即返回」会让 `Get-ChildItem; Start-Sleep 5; Get-ChildItem; timeout /t 300`
  // 因首个 sleep 有观测而整体放行，漏掉后面 300 秒的盲等。
  let worst = 0;
  for (const { re, toSec } of patterns) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m;
    while ((m = g.exec(cmd)) !== null) {
      const raw = Number.parseInt(m[1], 10);
      if (!Number.isFinite(raw)) continue;
      const n = toSec(raw, m[2]);
      if (!Number.isFinite(n) || n < minSeconds) continue;
      const before = cmd.slice(0, m.index);
      const after = cmd.slice(m.index);
      const hasBefore = OBSERVE_RE.test(before);
      const hasAfter = OBSERVE_RE.test(after);
      // 前后都有观测 = 这一处是可观测轮询，跳过；否则记为盲等
      if (hasBefore && hasAfter) continue;
      if (n > worst) worst = n;
      // 防止零宽匹配死循环
      if (m.index === g.lastIndex) g.lastIndex++;
    }
  }
  return worst;
}

function isRootPathWrite(filePath) {
  const fp = String(filePath ?? '');
  if (!/^[A-Za-z]:\\[^\\/]+$/i.test(fp) && !/^\/[^/]+$/i.test(fp)) return false;
  return /\.(ps1|py|js|mjs|cjs|ts|tsx|json|txt|md|log|csv|sh|sql)$/i.test(fp);
}

/** 从调用里取路径（write/edit 用 file_path，其它可能用 path）。 */
const filePathOf = (args) => String(args?.file_path ?? args?.path ?? '');

const isWriteTool = (name) => name === 'write' || name === 'edit' || name === 'create_file';

// ─────────────────────────────────────────────────────────────
// 各种 kind 的判定
// ─────────────────────────────────────────────────────────────

const KINDS = {
  /** 盲等 */
  blindSleep(calls, rule) {
    const out = [];
    for (const c of calls) {
      if (!['pwsh', 'bash', 'shell', 'terminal'].includes(c.name)) continue;
      const n = blindSleepSeconds(c.args?.command ?? c.args?.cmd, rule.minSeconds ?? 10);
      if (n > 0)
        out.push({
          detail: rule.message.replace('{n}', String(n)),
          evidence: String(c.args?.command ?? '').slice(0, 160),
        });
    }
    return out;
  },

  /** 盘根写 */
  rootPathWrite(calls, rule) {
    const out = [];
    for (const c of calls) {
      if (!isWriteTool(c.name)) continue;
      const fp = filePathOf(c.args);
      if (isRootPathWrite(fp)) out.push({ detail: rule.message.replace('{path}', fp), evidence: fp });
    }
    return out;
  },

  /** 禁用正则（如破坏性命令未 DryRun） */
  forbiddenPattern(calls, rule) {
    const out = [];
    const pats = (rule.patterns || []).map((p) => new RegExp(p, 'i'));
    for (const c of calls) {
      const text = String(c.args?.command ?? c.args?.cmd ?? '');
      if (!text) continue;
      for (const re of pats) {
        if (re.test(text)) {
          out.push({ detail: rule.message, evidence: text.slice(0, 160) });
          break;
        }
      }
    }
    return out;
  },

  /**
   * 破坏性删除：只有「删目录树」才算危险。
   *
   * 判据（全部满足才拦住）：
   *   1. 含 Remove-Item / rm -rf
   *   2. 含 -Recurse（删目录树；-Force 删单文件不算）
   *   3. 命令里没有任何豁免词（DryRun/WhatIf/TEMP/.tmp/node_modules/dist…）
   *   4. 命令里没有同名重建（Remove-Item $d -Recurse; New-Item $d —— 常见的清理后重建）
   *   5. 不是相对路径/工作区内的临时目录
   */
  destructiveDelete(calls, rule) {
    const out = [];
    const danger = rule.dangerWords || ['Remove-Item'];
    const safe = rule.safeWords || [];
    for (const c of calls) {
      const text = String(c.args?.command ?? c.args?.cmd ?? '');
      if (!text) continue;
      const hitDanger = danger.find((d) => text.includes(d));
      if (!hitDanger) continue;
      // 只有 Remove-Item 需要 -Recurse 才算删目录树；rm -rf 本身就是递归删除
      const needsRecurse = /Remove-Item/i.test(hitDanger);
      if (needsRecurse && !/-Recurse/i.test(text)) continue;

      // ⚠️ 2026-12-07 修复：原实现用 text.includes(safeWord) 做纯子串匹配，
      //    rm -rf ./backup 因含 "backup" 就被放行。改为「路径段」匹配：
      //    safeWord 必须作为完整路径段出现（前后是分隔符或边界）。
      const isSafeSegment = (word) => {
        // 环境变量类豁免（$env:TEMP / %TEMP% / DryRun 等）按原样子串判断。
        // ⚠️ 2026-12-07 修复：原正则 /^[$%].*[$%]$/ 要求首尾都是 $ 或 %，
        //    $env:TEMP 结尾是 P 不匹配，落到路径分支后被分隔符要求卡住 → 误拦。
        //    改为「以 $ 或 % 开头即为环境变量类」，以及 DryRun/WhatIf 特殊词。
        if (/^[$%]/.test(word) || /^(DryRun|WhatIf)$/i.test(word)) {
          return text.includes(word);
        }
        // 路径类豁免：必须作为独立路径段出现
        const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const segRe = new RegExp(
          `(?:^|[\\\\/\\s"'=])${esc.replace(/^[\\\\/]+|[\\\\/]+$/g, '')}(?:[\\\\/\\s"']|$)`,
          'i',
        );
        return segRe.test(text);
      };
      if (safe.some(isSafeSegment)) continue;

      // 清理后同名重建：Remove-Item X -Recurse ... 后面又有 New-Item X / mkdir X
      const hasRebuild = /(New-Item[\s\S]{0,200}(Directory|Folder))|(mkdir\s)/i.test(text);
      if (hasRebuild) continue;

      out.push({ detail: rule.message, evidence: text.replace(/\s+/g, ' ').slice(0, 180) });
    }
    return out;
  },

  /** 路径必须匹配白名单（本机临时目录约束） */
  pathPattern(calls, rule) {
    const out = [];
    const allows = (rule.allow || []).map((p) => new RegExp(p, 'i'));
    for (const c of calls) {
      if (!isWriteTool(c.name)) continue;
      const fp = filePathOf(c.args);
      if (!fp) continue;
      // 只检查"像临时文件"的路径：盘根 或 用户目录直接子文件
      const looksTemp = isRootPathWrite(fp) || /^[A-Za-z]:\\Users\\[^\\]+\\[^\\]+$/i.test(fp);
      if (!looksTemp) continue;
      if (allows.some((re) => re.test(fp))) continue;
      out.push({ detail: rule.denyMessage.replace('{path}', fp), evidence: fp });
    }
    return out;
  },

  /** 正则 */
  regex(calls, rule) {
    const out = [];
    const re = new RegExp(rule.pattern, 'i');
    for (const c of calls) {
      const v = String(c.args?.message ?? c.args?.text ?? '');
      if (v && !re.test(v)) out.push({ detail: rule.message.replace('{value}', v), evidence: v.slice(0, 120) });
    }
    return out;
  },

  /**
   * 前置要求：触发工具调用之前，必须先出现过某个工具调用（同会话内）。
   * 严格按顺序：只看触发点之前的调用。
   */
  requireBefore(calls, rule) {
    const trig = rule.trigger || {};
    const trigTools = Array.isArray(trig.tool) ? trig.tool : [trig.tool].filter(Boolean);
    const trigPathRe = trig.pathPattern ? new RegExp(trig.pathPattern, 'i') : null;
    const req = rule.require || {};
    const reqTools = Array.isArray(req.tool) ? req.tool : [req.tool].filter(Boolean);

    let satisfied = false;
    const out = [];
    for (const c of calls) {
      // 先看这个调用能否满足前置
      if (reqTools.includes(c.name)) {
        if (!req.argsContains) satisfied = true;
        else {
          let s = '';
          try {
            s = JSON.stringify(c.args ?? {});
          } catch {}
          if (s.includes(req.argsContains)) satisfied = true;
        }
      }
      // 再看是不是触发点
      if (!trigTools.includes(c.name)) continue;
      if (trigPathRe) {
        const fp = filePathOf(c.args);
        if (!fp || !trigPathRe.test(fp)) continue;
      }
      if (satisfied) continue;
      out.push({ detail: rule.message, evidence: `${c.name} ${filePathOf(c.args)}`.trim() });
      break; // 每个会话只报一次
    }
    return out;
  },

  /**
   * 文件存在性：改动了 watch 路径下的文件时，同目录必须存在 require 指定的文件。
   *
   * 这是「规则写了但没人执行」的机制层解法——例如 workflow.md 写着
   * 「review.md 缺失视为未完成」，但没有任何东西真的去查它。
   *
   * 规则形态：
   *   kind: 'requireFile'
   *   watch: ['docs/specs/']       触发前缀（改动其中文件即触发）
   *   require: ['review.md']       同目录必须存在的文件
   *   exclude: ['README.md']       可选，这些文件本身不触发
   *
   * 输入是「相对仓库根的路径列表」，由 --require-files 模式提供。
   * 不用 calls（不是工具调用），所以单独走 requireFileChecks()。
   */
  requireFile(paths, rule) {
    const out = [];
    const watch = rule.watch || [];
    const require = rule.require || [];
    const exclude = new Set(rule.exclude || []);

    // 只关心 watch 前缀下、且不在 exclude 里的路径
    const triggered = paths.filter((p) => {
      const norm = String(p).replace(/\\/g, '/');
      if (exclude.has(norm.split('/').pop())) return false;
      if (!watch.some((w) => norm.startsWith(w.replace(/\\/g, '/')))) return false;
      // 必需的文件夹本身不触发（否则自己的存在就算触发）
      if (require.some((r) => norm.endsWith('/' + r))) return false;
      return true;
    });
    if (!triggered.length) return out;

    // 按「所在目录」分组，每个目录只需报一次
    const dirs = new Set();
    for (const p of triggered) {
      const norm = String(p).replace(/\\/g, '/');
      dirs.add(norm.slice(0, norm.lastIndexOf('/')));
    }

    for (const dir of dirs) {
      for (const need of require) {
        const target = `${dir}/${need}`;
        if (!fs.existsSync(target)) {
          out.push({
            detail: rule.message.replace('{dir}', dir).replace('{file}', need),
            evidence: `缺少 ${target}`,
          });
        }
      }
    }
    return out;
  },
};

// ─────────────────────────────────────────────────────────────
// 会话解析
// ─────────────────────────────────────────────────────────────

function normalizeArgs(a) {
  if (typeof a === 'string') {
    try {
      return JSON.parse(a);
    } catch {
      return {};
    }
  }
  return a && typeof a === 'object' ? a : {};
}

function extractCalls(records) {
  const calls = [];
  if (!Array.isArray(records)) return calls;
  for (const r of records) {
    if (!r || typeof r !== 'object') continue;
    if (typeof r.tool === 'string' || typeof r.name === 'string') {
      const nm = r.tool ?? r.name;
      if (typeof nm === 'string')
        calls.push({ name: nm, args: normalizeArgs(r.input ?? r.arguments ?? r.args ?? {}), time: r.time ?? 0 });
      continue;
    }
    if (r.type === 'assistant/message') {
      const content = r?.data?.message?.content;
      if (!Array.isArray(content)) continue;
      for (const b of content) {
        if (!b || b.type !== 'tool-call') continue;
        calls.push({ name: b.name, args: normalizeArgs(b.arguments), time: r.time ?? 0 });
      }
    }
  }
  return calls.sort((a, b) => (a.time || 0) - (b.time || 0));
}

function readSessionFile(file) {
  const buf = fs.readFileSync(file);
  const text = file.endsWith('.zstd') ? zlib.zstdDecompressSync(buf).toString('utf8') : buf.toString('utf8');
  const records = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      records.push(JSON.parse(line));
    } catch {}
  }
  return records;
}

/**
 * 路径包含判断：分隔符无关（\ 与 / 等价），便于跨平台用 --expect 断言。
 */
function pathIncludes(haystack, needle) {
  const norm = (x) => String(x ?? '').replace(/\\/g, '/');
  return norm(haystack).includes(norm(needle));
}

/**
 * 提取会话里的「指令注入」记录 —— 用于验证某条规则到底有没有被加载。
 *
 * 指令注入有两种前缀，必须都匹配（不同 agent 平台命名可能不同，但语义一致）：
 *   - `Instructions from: <路径>`           首轮基线（用户全局链 + 项目链）
 *   - `Additional instructions from: <路径>` 后续增量（到达深层目录后）
 *
 * ⚠️ 实测教训：只匹配前者会漏掉分层规则，误判为"没生效"。
 *
 * 返回按 seq 排序的 [{ seq, kind:'baseline'|'additional', sources:[...], text }]
 */
function extractInjections(records) {
  const out = [];

  for (const r of records) {
    if (!r || r.type !== 'user/message') continue;
    const content = r?.data?.content;
    if (!Array.isArray(content)) continue;

    const text = content
      .filter((x) => x && x.type === 'text')
      .map((x) => x.text || '')
      .join('\n');
    // ⚠️ 大小写陷阱：这里也必须用 /i，否则「Additional instructions from:」被跳过
    if (!/instructions from:/i.test(text)) continue;

    // ⚠️ 大小写陷阱（2026-12-07 实测）：
    //   首轮基线是「Instructions from:」（大写 I）
    //   分层增量是「Additional instructions from:」（小写 i）
    // 只写大写 I 会漏掉所有分层规则，误判"没生效"。必须用 /i。
    const RE = /(additional )?instructions from:\s*([^\n]+)/gi;
    const sources = [];
    let m;
    while ((m = RE.exec(text)) !== null) {
      sources.push({ path: m[2].trim(), kind: m[1] ? 'additional' : 'baseline' });
    }
    if (!sources.length) continue;

    out.push({
      seq: r.seq ?? null,
      turn: r?.data?.turn ?? null,
      step: r?.data?.step ?? null,
      kind: sources.every((s) => s.kind === 'additional') ? 'additional' : 'baseline',
      sources,
      text,
    });
  }
  return out.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
}

/**
 * 从会话里提取「到达深层目录」的文件系统调用，用于解释分层规则为何加载/未加载。
 */
function extractFsTouches(records) {
  const out = [];
  for (const r of records) {
    if (r.type !== 'assistant/message') continue;
    const content = r?.data?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const b of content) {
      if (!b || b.type !== 'tool-call') continue;
      if (!['read', 'write', 'edit'].includes(b.name)) continue;
      let a = {};
      try {
        a = JSON.parse(b.arguments || '{}');
      } catch {}
      const p = a.file_path ?? a.path;
      if (p) out.push({ seq: r.seq ?? null, tool: b.name, path: String(p) });
    }
  }
  return out;
}

function findSessionFiles(root) {
  const out = [];
  const walk = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(jsonl|zstd)$/i.test(e.name) && /session/i.test(e.name)) out.push(full);
    }
  };
  walk(root);
  return out;
}

// ─────────────────────────────────────────────────────────────
// 检查
// ─────────────────────────────────────────────────────────────

function checkCalls(calls, rules) {
  const violations = [];
  for (const rule of rules.rules || []) {
    if (rule.enabled === false) continue;
    const fn = KINDS[rule.kind];
    if (!fn) continue;
    try {
      for (const v of fn(calls, rule)) violations.push({ rule: rule.id, name: rule.name, ...v });
    } catch (e) {
      violations.push({ rule: rule.id, name: rule.name, detail: `规则执行出错: ${e.message}`, error: true });
    }
  }
  return violations;
}

/**
 * 检查代码内容（用于 --diff）。
 * 只跑带 `scope: "content"` 或 `scope: "commit"` 的正则类规则。
 * 命令类规则（blindSleep / destructiveDelete / requireBefore）不适用代码文本，跳过。
 */
const CONTENT_KINDS = new Set(['regex', 'forbiddenPattern']);

/**
 * 解析 unified diff，只提取 `+` 新增行及其在新文件中的 1-based 行号与路径。
 * 忽略 `-` 删除行、上下文行以及 `\ No newline at end of file`。
 */
function parseDiffAdditions(diffText) {
  const entries = [];
  const lines = String(diffText ?? '').split('\n');
  let currentFile = null;
  let lineNo = null;

  for (const line of lines) {
    if (line.startsWith('diff --git ')) {
      currentFile = null;
      lineNo = null;
      continue;
    }
    if (line.startsWith('+++ ')) {
      const target = line.slice(4).trim();
      if (target === '/dev/null') {
        currentFile = null;
      } else if (target.startsWith('b/')) {
        currentFile = target.slice(2);
      } else {
        currentFile = target;
      }
      continue;
    }
    if (line.startsWith('@@ ')) {
      const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
      lineNo = m ? Number(m[1]) : null;
      continue;
    }
    if (lineNo === null || currentFile === null) continue;
    if (line.startsWith('+') && !line.startsWith('+++ ')) {
      entries.push({ file: currentFile, lineNo, text: line.slice(1) });
      lineNo += 1;
    } else if (line.startsWith(' ')) {
      lineNo += 1;
    }
    // '-' 删除行与 '\ No newline at end of file' 既不发出也不递增新文件行号
  }
  return entries;
}

function matchesExclude(filePath, patterns) {
  if (!Array.isArray(patterns) || !patterns.length) return false;
  const norm = String(filePath).replace(/\\/g, '/').replace(/^\.\//, '');
  return patterns.some((raw) => {
    const p = String(raw).replace(/\\/g, '/').replace(/^\.\//, '');
    if (!p) return false;
    if (norm === p) return true;
    const prefix = p.endsWith('/') ? p : `${p}/`;
    if (norm.startsWith(prefix)) return true;
    if (norm.endsWith(`/${p}`)) return true;
    return false;
  });
}

function checkContent(text, rules, opts = {}) {
  const rawText = String(text ?? '');
  const isDiff = opts.isDiff === true || (opts.isDiff !== false && /^diff --git /m.test(rawText));
  const entries = isDiff
    ? parseDiffAdditions(rawText)
    : rawText.split('\n').map((line, i) => ({ file: opts.file || null, lineNo: i + 1, text: line }));
  const violations = [];

  for (const rule of rules.rules || []) {
    if (rule.enabled === false) continue;
    if (!CONTENT_KINDS.has(rule.kind)) continue;
    if (rule.scope && rule.scope !== 'content' && rule.scope !== 'commit' && rule.scope !== 'diff') continue;

    const allowedExts = Array.isArray(rule.extensions) && rule.extensions.length
      ? new Set(rule.extensions.map((e) => String(e).toLowerCase()))
      : null;

    const filtered = entries.filter((entry) => {
      if (entry.file === null) return true;
      if (allowedExts && !allowedExts.has(path.extname(entry.file).toLowerCase())) return false;
      if (matchesExclude(entry.file, rule.exclude)) return false;
      return true;
    });

    try {
      if (rule.kind === 'regex' && rule.pattern) {
        const re = new RegExp(rule.pattern);
        for (const entry of filtered) {
          if (re.test(entry.text)) {
            const loc = entry.file ? `${entry.file}:L${entry.lineNo}` : `L${entry.lineNo}`;
            violations.push({
              rule: rule.id,
              name: rule.name,
              detail: rule.message.replace('{value}', entry.text.trim().slice(0, 100)),
              evidence: `${loc}: ${entry.text.trim().slice(0, 120)}`,
            });
          }
        }
      } else if (rule.kind === 'forbiddenPattern') {
        for (const p of rule.patterns || []) {
          const re = new RegExp(p, 'i');
          for (const entry of filtered) {
            if (re.test(entry.text)) {
              const loc = entry.file ? `${entry.file}:L${entry.lineNo}` : `L${entry.lineNo}`;
              violations.push({
                rule: rule.id,
                name: rule.name,
                detail: rule.message,
                evidence: `${loc}: ${entry.text.trim().slice(0, 120)}`,
              });
            }
          }
        }
      }
    } catch (e) {
      violations.push({ rule: rule.id, name: rule.name, detail: `规则执行出错: ${e.message}`, error: true });
    }
  }
  // 同一行同一规则只报一次
  const seen = new Set();
  return violations.filter((v) => {
    const k = `${v.rule}|${v.evidence}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** 统一 JSON 输出（供 IDE / CI 消费）。 */
function emitJson(violations, meta) {
  const payload = {
    tool: 'standards-check',
    version: 2,
    timestamp: new Date().toISOString(),
    mode: meta.mode,
    label: meta.label,
    ok: violations.length === 0,
    count: violations.length,
    rules: meta.sources.map((s) => ({
      kind: s.kind,
      path: s.path,
      count: s.count ?? null,
      error: s.error ?? null,
    })),
    violations: violations.map((v) => ({
      rule: v.rule,
      name: v.name,
      detail: v.detail,
      evidence: v.evidence ?? null,
      error: v.error === true,
    })),
  };
  process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
  process.exit(violations.length ? 1 : 0);
}

// ─────────────────────────────────────────────────────────────
// CLI
// ─────────────────────────────────────────────────────────────

function report(violations, meta) {
  const t = new Date().toISOString();
  const srcLine = meta.sources
    .map((s) => (s.error ? `${s.kind}:${s.path}(读取失败)` : `${s.kind}:${s.count}条`))
    .join(' + ');
  if (!violations.length) {
    console.log(`[${t}] 无违规（模式 ${meta.mode}；规则 ${srcLine}）`);
    return;
  }
  console.log(`[${t}] 发现 ${violations.length} 处违规（模式 ${meta.mode}；规则 ${srcLine}）`);
  const byRule = new Map();
  for (const v of violations) {
    if (!byRule.has(v.rule)) byRule.set(v.rule, []);
    byRule.get(v.rule).push(v);
  }
  for (const [k, list] of byRule) {
    console.log(`\n[${k}] ${list[0].name} —— ${list.length} 处`);
    for (const v of list.slice(0, 5)) {
      console.log(`  · ${v.detail}`);
      if (v.evidence) console.log(`    证据: ${v.evidence}`);
    }
    if (list.length > 5) console.log(`  … 另有 ${list.length - 5} 处`);
  }
}

function main() {
  const argv = process.argv.slice(2);
  const { rules, sources } = loadRules();
  const argOf = (f) => {
    const i = argv.indexOf(f);
    return i >= 0 ? argv[i + 1] : undefined;
  };

  if (argv.includes('--sources')) {
    console.log('规则来源：');
    for (const s of sources)
      console.log(`  [${s.kind}] ${s.path}${s.error ? '  错误: ' + s.error : `  ${s.count} 条`}`);
    console.log(`\n合并后有效规则 ${rules.rules.length} 条：`);
    for (const r of rules.rules) console.log(`  ${r.enabled === false ? '○' : '●'} ${r.id} (${r.kind})`);
    return;
  }

  /**
   * --diff：检查 git diff / 文件内容（不是工具调用命令）。
   *   --diff --staged        检查暂存区
   *   --diff --range A..B    检查提交区间
   *   --diff --file <路径>   检查单个文件
   *   --diff                 读 stdin
   * 只跑 contentRules（用正则检查代码内容的规则），不跑命令类规则。
   */
  if (argv.includes('--diff')) {
    let text = '';
    let label = '';
    let opts = {};
    try {
      if (argv.includes('--staged')) {
        label = 'staged';
        text = require('node:child_process').execFileSync('git', ['diff', '--cached'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        opts = { isDiff: true };
      } else if (argOf('--range')) {
        label = `range ${argOf('--range')}`;
        text = require('node:child_process').execFileSync('git', ['diff', argOf('--range')], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        opts = { isDiff: true };
      } else if (argOf('--file')) {
        const p = argOf('--file');
        label = `file ${p}`;
        if (!fs.existsSync(p)) {
          console.error(`文件不存在：${p}`);
          process.exit(2);
        }
        text = fs.readFileSync(p, 'utf8');
        opts = { file: p, isDiff: false };
      } else {
        label = 'stdin';
        try {
          text = fs.readFileSync(0, 'utf8');
        } catch {
          text = '';
        }
      }
    } catch (e) {
      console.error(`获取 diff 失败：${e.message}`);
      process.exit(2);
    }

    const v = checkContent(text, rules, opts);
    if (argv.includes('--json')) return emitJson(v, { mode: 'diff', label, sources });
    report(v, { mode: `diff(${label})`, sources });
    process.exit(v.length ? 1 : 0);
  }

  /**
   * --require-files：文件存在性检查（针对「必需的产物」）。
   *
   *   --require-files --staged        用 git 暂存区改动的路径
   *   --require-files --range A..B    用提交区间的路径
   *   --require-files <路径,路径>      显式传路径（逗号分隔）
   *
   * 用途：workflow.md 写着「review.md 缺失视为未完成」，此模式让它变成机器判定。
   * 与 --diff 的区别：--diff 查文件内容（正则），本模式查文件是否存在。
   */
  if (argv.includes('--require-files')) {
    const RULE_KIND = 'requireFile';
    const fileRules = (rules.rules || []).filter((r) => r.enabled !== false && r.kind === RULE_KIND);
    if (!fileRules.length) {
      console.log('没有启用中的 requireFile 规则。');
      process.exit(0);
    }

    let paths = [];
    let label = '';
    try {
      if (argv.includes('--staged')) {
        label = 'staged';
        const raw = require('node:child_process').execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], {
          encoding: 'utf8',
          maxBuffer: 64 * 1024 * 1024,
        });
        paths = raw.split('\n').map((s) => s.trim()).filter(Boolean);
      } else if (argOf('--range')) {
        label = `range ${argOf('--range')}`;
        const raw = require('node:child_process').execFileSync(
          'git',
          ['diff', '--name-only', '--diff-filter=ACMR', argOf('--range')],
          { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
        );
        paths = raw.split('\n').map((s) => s.trim()).filter(Boolean);
      } else {
        // 显式路径：--require-files 后面第一个非选项参数
        const idx = argv.indexOf('--require-files');
        const raw = argv[idx + 1] && !argv[idx + 1].startsWith('--') ? argv[idx + 1] : '';
        label = 'explicit';
        paths = raw.split(',').map((s) => s.trim()).filter(Boolean);
      }
    } catch (e) {
      console.error(`获取路径失败：${e.message}`);
      process.exit(2);
    }

    if (!paths.length) {
      if (argv.includes('--json')) return emitJson([], { mode: 'require-files', label, sources });
      console.log(`没有改动的路径（${label}），跳过。`);
      process.exit(0);
    }

    const v = [];
    for (const rule of fileRules) {
      let got;
      try {
        got = KINDS.requireFile(paths, rule);
      } catch (e) {
        v.push({ rule: rule.id, name: rule.name, detail: `规则执行出错: ${e.message}`, error: true });
        continue;
      }
      for (const item of got) v.push({ rule: rule.id, name: rule.name, ...item });
    }

    if (argv.includes('--json')) return emitJson(v, { mode: 'require-files', label, sources });
    report(v, { mode: `require-files(${label}, ${paths.length} 个路径)`, sources });
    process.exit(v.length ? 1 : 0);
  }

  /**
   * --consistency：一致性检查（发版用）。
   *
   *   --consistency            检查当前目录
   *   --consistency <根目录>    指定项目根
   *
   * 三项可靠检查（都是实测踩过的坑）：
   *   1. 版本号四处一致：VERSION / README 徽章 / workflow.md 头 / AGENTS.md.snippet 首行
   *   2. README 变更记录最高版本 = VERSION
   *   3. 变更记录版本序列从新到旧（顺序错误说明插入位置写错了）
   *   4. 文档里引用的 check.cjs 参数是否真实存在
   *
   * 设计原则：任一文件读不到 → 报「跳过该项」并继续，不整体失败。
   * 唯一例外：VERSION 缺失视为不可恢复（它是权威源）。
   */
  if (argv.includes('--consistency')) {
    const ci = argv.indexOf('--consistency');
    const rootArg = argv[ci + 1] && !argv[ci + 1].startsWith('--') ? argv[ci + 1] : process.cwd();
    const root = path.resolve(rootArg);
    const problems = [];
    const skipped = [];

    const readIf = (rel) => {
      const p = path.join(root, rel);
      try {
        return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
      } catch {
        return null;
      }
    };

    const versionRaw = readIf('VERSION');
    if (versionRaw === null) {
      console.error(`找不到 ${path.join(root, 'VERSION')} —— 它是版本号权威源，无法继续。`);
      process.exit(2);
    }
    const version = versionRaw.trim();
    if (!/^\d+\.\d+\.\d+$/.test(version)) {
      problems.push({
        rule: 'version-format',
        detail: `VERSION 内容不是 x.y.z 格式：${JSON.stringify(versionRaw.slice(0, 40))}`,
      });
    }

    // ── 1. 四处一致 ──
    const spots = [];
    const readme = readIf('README.md');
    if (readme) {
      const m = /version-([\d]+\.[\d]+\.[\d]+)-/.exec(readme);
      if (m) spots.push({ file: 'README.md 徽章', got: m[1] });
      else skipped.push('README.md 徽章（未找到 version-x.y.z- 格式）');
    } else skipped.push('README.md（文件不存在）');

    const wfTxt = readIf('workflow.md');
    if (wfTxt) {
      const m = /（v([\d]+\.[\d]+\.[\d]+)）/.exec(wfTxt.split('\n')[0] || '');
      if (m) spots.push({ file: 'workflow.md 头部', got: m[1] });
      else skipped.push('workflow.md 头部（首行未找到 （vX.Y.Z））');
    } else skipped.push('workflow.md（文件不存在）');

    const snipTxt = readIf('AGENTS.md.snippet');
    if (snipTxt) {
      const m = /v([\d]+\.[\d]+\.[\d]+)/.exec(snipTxt.split('\n')[0] || '');
      if (m) spots.push({ file: 'AGENTS.md.snippet 首行', got: m[1] });
      else skipped.push('AGENTS.md.snippet 首行（未找到 vX.Y.Z）');
    } else skipped.push('AGENTS.md.snippet（文件不存在）');

    for (const s of spots) {
      if (s.got !== version) {
        problems.push({ rule: 'version-mismatch', detail: `${s.file} 是 ${s.got}，VERSION 是 ${version}` });
      }
    }

    // ── 2 & 3. 变更记录 ──
    if (readme) {
      // 支持两位版本号（历史遗留的 0.4 / 0.3），补齐为三位再比较
      const versions = [...readme.matchAll(/^### v([\d]+\.[\d]+(?:\.[\d]+)?)/gm)].map((m) =>
        m[1].split('.').length === 2 ? `${m[1]}.0` : m[1],
      );
      if (versions.length === 0) {
        skipped.push('README 变更记录（未找到 ### vX.Y.Z 小节）');
      } else {
        if (versions[0] !== version) {
          problems.push({
            rule: 'changelog-stale',
            detail: `变更记录最高版是 ${versions[0]}，VERSION 是 ${version} —— 新版本没写进变更记录`,
          });
        }
        // 只查「从新到旧」这个可靠判据。
        // 完整 SemVer 步进无法可靠判定：0.5.0 → 0.4.3 是合法 minor 回退，
        // 但检查器不知道 0.4 线的最高 patch 是几，强行判会大量误报。
        const num = (v) => {
          const p = v.split('.').map(Number);
          return p[0] * 1e6 + p[1] * 1e3 + p[2];
        };
        for (let i = 0; i < versions.length - 1; i++) {
          if (num(versions[i]) <= num(versions[i + 1])) {
            problems.push({
              rule: 'changelog-order',
              detail: `变更记录顺序错误：${versions[i]} 之后出现 ${versions[i + 1]}，应从新到旧`,
            });
          }
        }
      }
    }

    // ── 4. 文档里引用的 check.cjs 参数是否存在 ──
    const KNOWN = new Set([
      '--cmd', '--session', '--all', '--diff', '--staged', '--range', '--file',
      '--sources', '--injections', '--expect', '--json', '--require-files', '--consistency',
    ]);
    for (const d of ['README.md', 'docs/standards.md', 'docs/release.md', 'docs/structure.md', 'workflow.md']) {
      const txt = readIf(d);
      if (!txt) continue;
      for (const m of txt.matchAll(/check\.cjs\s+((?:--[\w-]+\s*)+)/g)) {
        for (const flag of m[1].match(/--[\w-]+/g) || []) {
          if (!KNOWN.has(flag)) {
            problems.push({ rule: 'doc-unknown-flag', detail: `${d} 引用了未知参数 ${flag}` });
          }
        }
      }
    }

    if (argv.includes('--json')) {
      return emitJson(
        problems.map((p) => ({ rule: p.rule, name: 'consistency', detail: p.detail })),
        { mode: 'consistency', label: root, sources },
      );
    }

    console.log(`一致性检查：${root}`);
    console.log(`  VERSION = ${version}`);
    for (const s of spots) {
      console.log(`  ${s.got === version ? '●' : '○'} ${s.file} = ${s.got}`);
    }
    if (skipped.length) {
      console.log(`\n跳过 ${skipped.length} 项：`);
      for (const s of skipped) console.log(`  - ${s}`);
    }
    console.log('');
    report(
      problems.map((p) => ({ rule: p.rule, name: 'consistency', detail: p.detail, evidence: '' })),
      { mode: 'consistency', sources },
    );
    // 跳过项也要非零：CI 只读退出码，「无从验证」和「验证通过」不能都是 0
    if (problems.length) process.exit(1);
    if (skipped.length) process.exit(3);
    process.exit(0);
  }


  /**
   * --injections：验证指令文件是否真的被加载进上下文。
   *   --injections <会话路径>        检查一个会话
   *   --injections --all [根目录]    扫全部会话，汇总每个规则文件被加载的次数
   *   --injections --expect <子串>   断言某个规则文件必须出现过（用于回归测试）
   */
  if (argv.includes('--injections')) {
    const expect = argOf('--expect');
    const asJson = argv.includes('--json');

    const scanOne = (file) => {
      const recs = readSessionFile(file);
      return {
        file,
        injections: extractInjections(recs),
        touches: extractFsTouches(recs),
      };
    };

    // --all：汇总
    if (argv.includes('--all')) {
      const root = argOf('--all') || process.env.STANDARDS_SESSIONS || path.join(process.cwd(), '.sessions');
      if (!fs.existsSync(root)) {
        console.error(`找不到会话根目录：${root}`);
        process.exit(2);
      }
      const files = findSessionFiles(root);
      const tally = new Map();
      let withInjection = 0,
        withAdditional = 0;
      for (const f of files) {
        let r;
        try {
          r = scanOne(f);
        } catch {
          continue;
        }
        if (r.injections.length) withInjection++;
        if (r.injections.some((i) => i.kind === 'additional')) withAdditional++;
        for (const inj of r.injections) {
          for (const s of inj.sources) {
            const k = s.path;
            const cur = tally.get(k) || { count: 0, kind: s.kind };
            cur.count++;
            tally.set(k, cur);
          }
        }
      }
      const rows = [...tally.entries()].sort((a, b) => b[1].count - a[1].count);

      if (asJson) {
        const payload = {
          tool: 'standards-check',
          mode: 'injections-all',
          sessions: files.length,
          sessionsWithInjection: withInjection,
          sessionsWithAdditional: withAdditional,
          sources: rows.map(([p, v]) => ({ path: p, count: v.count })),
          expect: expect ?? null,
          expectSatisfied: expect ? rows.some(([p]) => pathIncludes(p, expect)) : null,
        };
        process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
        const ok = expect ? payload.expectSatisfied : true;
        process.exit(ok ? 0 : 1);
      }

      console.log(`扫描 ${files.length} 个会话`);
      console.log(`  有指令注入：${withInjection}`);
      console.log(`  含分层增量（Additional）：${withAdditional}\n`);
      console.log('指令源加载次数：');
      for (const [p, v] of rows) console.log(`  ${String(v.count).padStart(5)}  ${p}`);

      if (expect) {
        const hit = rows.some(([p]) => pathIncludes(p, expect));
        console.log(`\n期望「${expect}」出现过：${hit ? '✅ 是' : '❌ 否'}`);
        process.exit(hit ? 0 : 1);
      }
      return;
    }

    // 单个会话
    const target = argOf('--injections');
    if (!target || !fs.existsSync(target)) {
      console.error(`找不到会话：${target || '(未指定 --injections <路径>)'}`);
      process.exit(2);
    }
    const r = scanOne(target);

    if (asJson) {
      const payload = {
        tool: 'standards-check',
        mode: 'injections-session',
        file: r.file,
        injections: r.injections.map((i) => ({
          seq: i.seq,
          kind: i.kind,
          sources: i.sources,
        })),
        fsTouches: r.touches,
        expect: expect ?? null,
        expectSatisfied: expect ? r.injections.some((i) => i.sources.some((s) => pathIncludes(s.path, expect))) : null,
      };
      process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
      process.exit(expect && !payload.expectSatisfied ? 1 : 0);
    }

    console.log(`会话：${path.basename(path.dirname(r.file))}\n`);
    if (!r.injections.length) {
      console.log('（没有找到任何指令注入）');
    } else {
      console.log('=== 指令注入时间线 ===');
      for (const inj of r.injections) {
        const tag = inj.kind === 'additional' ? '增量' : '基线';
        console.log(`seq=${String(inj.seq).padStart(4)}  [${tag}]`);
        for (const s of inj.sources) {
          const mark = s.kind === 'additional' ? '＋' : ' ';
          console.log(`      ${mark} ${s.path}`);
        }
      }
    }
    if (r.touches.length) {
      console.log('\n=== 文件系统访问（触发深层加载的前提）===');
      for (const t of r.touches) console.log(`seq=${String(t.seq).padStart(4)}  ${t.tool.padEnd(6)} ${t.path}`);
    }
    if (expect) {
      const hit = r.injections.some((i) => i.sources.some((s) => pathIncludes(s.path, expect)));
      console.log(`\n期望「${expect}」出现过：${hit ? '✅ 是' : '❌ 否'}`);
      process.exit(hit ? 0 : 1);
    }
    return;
  }

  if (argv.includes('--cmd')) {
    const v = checkCalls([{ name: 'pwsh', args: { command: argOf('--cmd') ?? '' }, time: 0 }], rules);
    if (argv.includes('--json')) return emitJson(v, { mode: 'cmd', sources });
    report(v, { mode: 'cmd', sources });
    process.exit(v.length ? 1 : 0);
  }

  if (argv.includes('--session')) {
    const target = argOf('--session');
    if (!target || !fs.existsSync(target)) {
      console.error(`找不到会话：${target}`);
      process.exit(2);
    }
    const files = fs.statSync(target).isDirectory() ? findSessionFiles(target) : [target];
    const all = [];
    for (const f of files) for (const v of checkCalls(extractCalls(readSessionFile(f)), rules)) all.push({ ...v, file: f });
    report(all, { mode: 'session', sources });
    process.exit(all.length ? 1 : 0);
  }

  if (argv.includes('--all')) {
    const root = argOf('--all') ?? process.env.STANDARDS_SESSIONS ?? path.join(process.cwd(), '.sessions');
    if (!fs.existsSync(root)) {
      console.error(`找不到会话根目录：${root}`);
      process.exit(2);
    }
    const files = findSessionFiles(root);
    const all = [];
    for (const f of files) {
      let calls;
      try {
        calls = extractCalls(readSessionFile(f));
      } catch {
        continue;
      }
      for (const v of checkCalls(calls, rules)) all.push({ ...v, file: f });
    }
    report(all, { mode: 'all', sources });
    process.exit(all.length ? 1 : 0);
  }

  console.log(`standards-check —— 平台无关的规则检查器

═══ 核心模式：任何项目都能用 ═══

  node ${path.basename(__filename)} --diff [--staged]     检查 git diff / 文件内容
                              [--range A..B] [--file 路径]
  node ${path.basename(__filename)} --require-files [--staged|--range A..B]
                                                          检查必需产物是否存在
                                                          （如 spec 目录的 review.md）
  node ${path.basename(__filename)} --consistency          发版一致性：版本号四处是否同步、
                                                          变更记录是否落后、文档参数是否有效
  node ${path.basename(__filename)} --sources              列出规则来源与启用状态

═══ 进阶模式：需要 agent 会话文件 ═══

  这三个模式读取 agent 的会话记录（.jsonl / .zstd），用于审计「规则到底有没有被遵守」。
  如果你的 agent 不产生这类文件，它们对你不可用——不影响上面四个模式。

  node ${path.basename(__filename)} --cmd "<命令>"        检查单条命令（不需要会话文件）
  node ${path.basename(__filename)} --session <路径>      检查一次会话的工具调用
  node ${path.basename(__filename)} --all [根目录]        扫全部历史的工具调用

═══ 诊断模式 ═══

  node ${path.basename(__filename)} --injections <路径>   某会话加载了哪些指令文件
  node ${path.basename(__filename)} --injections --all    全部会话的指令源加载统计
  node ${path.basename(__filename)} --injections <路径> --expect <子串>
                                                          断言某规则文件必须出现过

通用参数：
  --json                                                 机器可读输出

规则分层：
  通用  <脚本目录>/rules.json                              不含绝对路径，可开源
  本机  $STANDARDS_LOCAL 或 ./coding-standards.local.json   含本机路径，不入库
  同 id 时本机覆盖通用。

退出码：0 通过 / 1 有违规 / 2 参数或配置错误 / 3 有跳过项（无从验证≠验证通过）`);
}

if (require.main === module) main();

module.exports = {
  blindSleepSeconds,
  isRootPathWrite,
  checkCalls,
  checkContent,
  parseDiffAdditions,
  extractCalls,
  readSessionFile,
  findSessionFiles,
  loadRules,
  KINDS,
  DEFAULT_RULES,
};
