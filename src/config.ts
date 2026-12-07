import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type Locale = 'zh' | 'en';
export type DocNaming = 'zh' | 'ascii' | 'any';

const LOCALES: readonly Locale[] = ['zh', 'en'];
const DOC_NAMINGS: readonly DocNaming[] = ['zh', 'ascii', 'any'];

export function defaultDocNaming(locale: Locale): DocNaming {
  return locale === 'zh' ? 'zh' : 'any';
}

export function isLocale(val: unknown): val is Locale {
  return typeof val === 'string' && (LOCALES as readonly string[]).includes(val);
}

export function isDocNaming(val: unknown): val is DocNaming {
  return typeof val === 'string' && (DOC_NAMINGS as readonly string[]).includes(val);
}

export interface Config {
  // 写入仓库的托管文档语言（AGENTS.md、docs/INDEX.md、docs/adr/README.md）。
  locale: Locale;
  // docs/ 非 ADR 文档的文件名语言策略：zh 要求含中文；ascii 要求纯 ASCII；any 不限语言。省略时随 locale 派生。
  docNaming: DocNaming;
  // Stop hook：block 拦一次让模型处理；report 只提示用户；off 关闭（默认关闭，试用两周看漏记率再定）。
  stopHook: 'block' | 'report' | 'off';
  // init 自动转换旧 context 的规模上限，超过则交给 migrate。
  autoMigrateMaxFiles: number;
  autoMigrateMaxLines: number;
  // AGENTS.md 内联有效 ADR 标题的数量上限；超过时折叠为代码路径表 + INDEX 指针。
  agentsInlineMax: number;
  // 是否在 check 中强校验 docs/ 目录归类与文件名规范。
  docGovernance: boolean;
  // docs/ 下允许的一级子目录（单段目录名）。
  docDirs: string[];
  // 豁免文件名语言规则与根目录限制的文件名模式（支持 * 通配）。
  keepOriginalNames: string[];
}

export const DEFAULT_CONFIG: Config = {
  locale: 'zh',
  docNaming: 'zh',
  stopHook: 'off',
  autoMigrateMaxFiles: 5,
  autoMigrateMaxLines: 300,
  agentsInlineMax: 30,
  docGovernance: true,
  docDirs: ['adr', 'specs', 'guides', 'architecture', 'knowledge', 'archive'],
  keepOriginalNames: [
    'README.md',
    'INDEX.md',
    'prd.md',
    'GLOSSARY.md',
    'GLOSSARY-MAP.md',
    'CONTEXT.md',
    '*.openapi.*',
    'apifox-*',
  ],
};

export const CONFIG_FILE = '.docstrata/config.json';

export class ConfigError extends Error {}

export function isInitialized(root: string): boolean {
  return existsSync(join(root, CONFIG_FILE));
}

function validateDocDirs(val: unknown, file: string): string[] {
  if (!Array.isArray(val) || !val.every((v) => typeof v === 'string')) {
    throw new ConfigError(`${file} 的 docDirs 必须是字符串数组`);
  }
  for (const dir of val) {
    if (!dir || dir === '.' || dir === '..' || /[/\\]/.test(dir) || dir.startsWith('.')) {
      throw new ConfigError(`${file} 的 docDirs 包含非法一级目录名："${dir}"`);
    }
  }
  return val;
}

function validateStringList(val: unknown, key: string, file: string): string[] {
  if (!Array.isArray(val) || !val.every((v) => typeof v === 'string' && v.length > 0)) {
    throw new ConfigError(`${file} 的 ${key} 必须是非空字符串数组`);
  }
  return val;
}

export function loadConfig(root: string): Config {
  const file = join(root, CONFIG_FILE);
  if (!existsSync(file)) return { ...DEFAULT_CONFIG };
  let raw: Record<string, unknown>;
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ConfigError(`${CONFIG_FILE} 必须是 JSON 对象`);
    }
    raw = parsed as Record<string, unknown>;
  } catch (e) {
    if (e instanceof ConfigError) throw e;
    throw new ConfigError(`${CONFIG_FILE} JSON 解析失败：${(e as Error).message}`);
  }

  let locale: Locale = DEFAULT_CONFIG.locale;
  if ('locale' in raw) {
    if (!isLocale(raw.locale)) {
      throw new ConfigError(`${CONFIG_FILE} 的 locale 必须是 ${LOCALES.join(' 或 ')}，收到："${String(raw.locale)}"`);
    }
    locale = raw.locale;
  }

  let docNaming: DocNaming = defaultDocNaming(locale);
  if ('docNaming' in raw) {
    if (!isDocNaming(raw.docNaming)) {
      throw new ConfigError(`${CONFIG_FILE} 的 docNaming 必须是 ${DOC_NAMINGS.join('、')} 之一，收到："${String(raw.docNaming)}"`);
    }
    docNaming = raw.docNaming;
  }

  const merged: Config = {
    ...DEFAULT_CONFIG,
    locale,
    docNaming,
    ...(raw.stopHook === 'block' || raw.stopHook === 'report' || raw.stopHook === 'off' ? { stopHook: raw.stopHook } : {}),
    ...(typeof raw.autoMigrateMaxFiles === 'number' && Number.isFinite(raw.autoMigrateMaxFiles) ? { autoMigrateMaxFiles: raw.autoMigrateMaxFiles } : {}),
    ...(typeof raw.autoMigrateMaxLines === 'number' && Number.isFinite(raw.autoMigrateMaxLines) ? { autoMigrateMaxLines: raw.autoMigrateMaxLines } : {}),
    ...(typeof raw.agentsInlineMax === 'number' && Number.isFinite(raw.agentsInlineMax) ? { agentsInlineMax: raw.agentsInlineMax } : {}),
    ...(typeof raw.docGovernance === 'boolean' ? { docGovernance: raw.docGovernance } : {}),
    docDirs: 'docDirs' in raw ? validateDocDirs(raw.docDirs, CONFIG_FILE) : [...DEFAULT_CONFIG.docDirs],
    keepOriginalNames:
      'keepOriginalNames' in raw ? validateStringList(raw.keepOriginalNames, 'keepOriginalNames', CONFIG_FILE) : [...DEFAULT_CONFIG.keepOriginalNames],
  };
  return merged;
}

export function writeDefaultConfig(root: string, locale: Locale = DEFAULT_CONFIG.locale): boolean {
  const file = join(root, CONFIG_FILE);
  if (existsSync(file)) return false;
  mkdirSync(join(root, '.docstrata'), { recursive: true });
  const initial: Config = { ...DEFAULT_CONFIG, locale, docNaming: defaultDocNaming(locale) };
  writeFileSync(file, JSON.stringify(initial, null, 2) + '\n');
  return true;
}

// 会话状态只在本机有意义，不进 git。
export function stateDir(root: string): string {
  const dir = join(root, '.docstrata', 'state');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, '.gitignore'), '*\n');
  }
  return dir;
}
