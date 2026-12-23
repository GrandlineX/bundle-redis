import { describe, expect, test } from 'vitest';
import { CoreEntity, InMemDB, XUtil } from '@grandlinex/core';
import {
  setupDevKernel,
  TestContext,
  TestKernel,
  TestLib,
} from '@grandlinex/core/dev';
import { RedisCache } from '../src/index.js';

const appName = 'TestKernel';
const appCode = 'tkernel';

class TestCache extends RedisCache {}

class CacheEntity extends CoreEntity {
  constructor(public name: string) {
    super();
    this.e_id = name;
  }
}

const [kernel] = TestContext.getEntity({
  kernel: new TestKernel(appName, appCode, __dirname),
  cleanUp: true,
});

setupDevKernel(kernel, (mod) => ({
  db: new InMemDB(mod),
  cache: new TestCache('redis', mod),
}));

TestLib.testStart();
TestLib.testCore();
TestLib.testDb();

describe('Redis', () => {
  const key = 'hello_world';
  const getCache = () =>
    kernel.getChildModule('testModule')!.getCache() as TestCache;

  test('module uses the redis cache', async () => {
    expect(getCache()).toBeInstanceOf(RedisCache);
    expect(await getCache().getRaw().ping()).toBe('PONG');
  });

  test('set, get, exist and delete', async () => {
    const cache = getCache();
    await cache.delete(key);
    expect(await cache.exist(key)).toBe(false);
    expect(await cache.get(key)).toBeNull();
    await cache.set(key, key);
    expect(await cache.get(key)).toBe(key);
    expect(await cache.exist(key)).toBe(true);
    await cache.delete(key);
    expect(await cache.exist(key)).toBe(false);
  });

  test('keys are prefixed with the channel', async () => {
    const cache = getCache();
    await cache.set(key, 'prefixed');
    expect(await cache.getRaw().get(cache.parseKey(key))).toBe('prefixed');
    expect(await cache.getRaw().get(key)).toBeNull();
    await cache.delete(key);
  });

  test('expire', async () => {
    const cache = getCache();
    await cache.set(key, key);
    await cache.expire(key, 1);
    expect(await cache.exist(key)).toBe(true);
    await XUtil.sleep(1500);
    expect(await cache.exist(key)).toBe(false);
  });

  test('entities', async () => {
    const cache = getCache();
    const e1 = new CacheEntity('e1');
    const e2 = new CacheEntity('e2');
    await cache.setE('CacheEntity', e1);
    await cache.setE('CacheEntity', e2);
    expect((await cache.getE<CacheEntity>('CacheEntity', 'e1'))?.name).toBe(
      'e1',
    );
    expect(await cache.deleteE('CacheEntity', 'e1')).toBe(true);
    expect(await cache.getE('CacheEntity', 'e1')).toBeNull();
    expect((await cache.getE<CacheEntity>('CacheEntity', 'e2'))?.name).toBe(
      'e2',
    );
    await cache.deleteE('CacheEntity', 'e2');
  });

  test('clearAll', async () => {
    const cache = getCache();
    await cache.set(key, key);
    await cache.clearAll();
    expect(await cache.exist(key)).toBe(false);
  });
});

TestLib.testOrm();
TestLib.testEnd();
