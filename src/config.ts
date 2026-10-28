import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Config {
  // Stop hook：block 拦一次让模型处理；report 只提示用户；off 关闭。
  stopHook: 'block' | 'report' | 'off';
  // 每隔多少轮用户发言做一次漏记自查。
  selfCheckEvery: number;
  // init 自动转换旧 context 的规模上限，超过则交给 migrate。
  autoMigrateMaxFiles: number;
  autoMigrateMaxLines: number;
}

export const DEFAULT_CONFIG: Config = {
  stopHook: 'block',
  selfCheckEvery: 4,
  autoMigrateMaxFiles: 5,
  autoMigrateMaxLines: 300,
};

export const CONFIG_FILE = '.docstrata/config.json';

export function isInitialized(root: string): boolean {
  return existsSync(join(root, CONFIG_FILE));
}

export function loadConfig(root: string): Config {
  const file = join(root, CONFIG_FILE);
  if (!existsSync(file)) return { ...DEFAULT_CONFIG };
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(readFileSync(file, 'utf8')) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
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
