import { describe, expect, it, vi } from 'vitest';
import { createTtlCache } from './ttlCache';

describe('createTtlCache', () => {
  it('reuses the cached value until the TTL expires', async () => {
    let t = 0;
    const cache = createTtlCache<number>(1000, () => t);
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    expect(await cache.get(load)).toBe(1);
    t = 999;
    expect(await cache.get(load)).toBe(1);
    expect(load).toHaveBeenCalledTimes(1);

    t = 1000;
    expect(await cache.get(load)).toBe(2);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('shares one in-flight load between concurrent callers', async () => {
    const cache = createTtlCache<string>(1000);
    const load = vi.fn(() => new Promise<string>((resolve) => setTimeout(() => resolve('data'), 5)));
    const [a, b, c] = await Promise.all([cache.get(load), cache.get(load), cache.get(load)]);
    expect([a, b, c]).toEqual(['data', 'data', 'data']);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('reloads after invalidate()', async () => {
    const cache = createTtlCache<number>(60_000);
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    await cache.get(load);
    cache.invalidate();
    expect(await cache.get(load)).toBe(2);
  });

  it('does not cache a failed load', async () => {
    const cache = createTtlCache<number>(60_000);
    const load = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValueOnce(7);
    await expect(cache.get(load)).rejects.toThrow('db down');
    expect(await cache.get(load)).toBe(7);
  });
});
