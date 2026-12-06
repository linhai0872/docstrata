import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Config {
  // Stop hook：block 拦一次让模型处理；report 只提示用户；off 关闭（默认关闭，试用两周看漏记率再定）。
  stopHook: 'block' | 'report' | 'off';
  // init 自动转换旧 context 的规模上限，超过则交给 migrate。
  autoMigrateMaxFiles: number;
  autoMigrateMaxLines: number;
  // AGENTS.md 内联有效 ADR 标题的数量上限；超过时折叠为代码路径表 + INDEX 指针。
  agentsInlineMax: number;
  // 是否在 check 中强校验 docs/ 目录归类与中文文件名规范。
  docGovernance: boolean;
  // docs/ 下允许的一级子目录（单段目录名）。
  docDirs: string[];
  // 豁免中文文件名与根目录限制的文件名模式（支持 * 通配）。
  keepOriginalNames: string[];
}

export const DEFAULT_CONFIG: Config = {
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

  const merged: Config = {
    ...DEFAULT_CONFIG,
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

export function writeDefaultConfig(root: string): boolean {
  const file = join(root, CONFIG_FILE);
  if (existsSync(file)) return false;
  mkdirSync(join(root, '.docstrata'), { recursive: true });
  writeFileSync(file, JSON.stringify(DEFAULT_CONFIG, null, 2) + '\n');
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
