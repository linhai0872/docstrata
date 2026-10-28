import { ACTIVE_STATUSES, type Entry } from './entries.ts';
import { sourcesHash } from './git.ts';

// stale：sources 内容自上次核实后变了；unverified：有 sources 但从未核实（无 sources-hash）。
export type Freshness = 'fresh' | 'stale' | 'unverified' | 'no-sources' | 'inactive' | 'no-git';

export function freshness(root: string, entry: Entry, inGit: boolean): Freshness {
  if (!ACTIVE_STATUSES.has(entry.status)) return 'inactive';
  if (entry.sources.length === 0) return 'no-sources';
  if (!inGit) return 'no-git';
  if (!entry.sourcesHash) return 'unverified';
  return sourcesHash(root, entry.sources) === entry.sourcesHash ? 'fresh' : 'stale';
}

export function freshnessMap(root: string, entries: Entry[], inGit: boolean): Map<string, Freshness> {
  return new Map(entries.map((e) => [e.id, freshness(root, e, inGit)]));
}

export function idsWith(map: Map<string, Freshness>, state: Freshness): string[] {
  return [...map].filter(([, f]) => f === state).map(([id]) => id);
}
