"use client";

import { useSyncExternalStore } from "react";
import { appConfig } from "@/lib/config";

type CacheEntry<T = unknown> = { data: T; updatedAt: number };

const cache = new Map<string, CacheEntry>();
const listeners = new Set<() => void>();
let version = 0;

// Subscribing external stores require stable snapshots.
const snapshot = () => version;

function emit() {
  version += 1;
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getServerSnapshot() {
  return 0;
}

export function readCache<T>(key: string): CacheEntry<T> | undefined {
  return cache.get(key) as CacheEntry<T> | undefined;
}

export function writeCache<T>(key: string, data: T) {
  cache.set(key, { data, updatedAt: Date.now() } satisfies CacheEntry<T>);
}

export function dropCache(key: string) {
  cache.delete(key);
}

/**
 * Marks cached queries as stale and re-runs every mounted query whose key
 * starts with the given prefix. Called by mutations after a successful write.
 */
export function invalidateQueries(prefix = "") {
  for (const key of [...cache.keys()]) {
    if (prefix === "" || key.startsWith(prefix)) cache.delete(key);
  }
  emit();
}

export function isFresh(key: string) {
  const entry = readCache(key);
  return Boolean(entry && Date.now() - entry.updatedAt < appConfig.queryStaleTime);
}

/** React binding for the query cache version. */
export function useCacheVersion() {
  return useSyncExternalStore(subscribe, snapshot, getServerSnapshot);
}

export const queryCache = { cache, invalidateQueries, readCache, writeCache, dropCache };
