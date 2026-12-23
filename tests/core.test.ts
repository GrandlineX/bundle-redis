import { describe, expect, test } from 'vitest';
import { CoreEntity, CoreModule, InMemDB, XUtil } from '@grandlinex/core';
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

  test('texts and numbers work with commands of Redis', async () => {
    const cache = getCache();
    await cache.set(key, '5');
    expect(await cache.getRaw().incr(cache.parseKey(key))).toBe(6);
    expect(await cache.get(key)).toBe('6');
    await cache.set(key, 'glx-json:no');
    expect(await cache.get(key)).toBe('glx-json:no');
    await cache.delete(key);
  });

  test('nothing stays behind without a lifetime', async () => {
    const cache = getCache();
    const raw = cache.getRaw();
    await cache.setE('Life', new CacheEntity('l1'));
    const scope = cache.scope('life');
    for (let i = 0; i < 50; i += 1) {
      await scope.set(`${i}`, i);
    }
    await scope.set('timed', 1, { ttl: 60 });
    await scope.delete('0');
    await scope.clear();
    const left: string[] = await raw.keys(`${cache.parseKey('*ife*')}`);
    const versions = [];
    for (const el of left) {
      if ((await raw.ttl(el)) === -1) {
        versions.push(el);
      }
    }
    expect(versions.sort()).toEqual([
      cache.parseKey('scope:life:version'),
      cache.parseKey('version:Life'),
    ]);
    const entities: string[] = await raw.keys(cache.parseKey('Life:*'));
    expect(entities).toHaveLength(1);
    expect(await raw.ttl(entities[0])).toBeGreaterThan(3500);
  });

  test('old entries do not come back without the version', async () => {
    const cache = getCache();
    await cache.setE('Evicted', new CacheEntity('x'));
    await cache.getRaw().del(cache.parseKey('version:Evicted'));
    expect(await cache.getE('Evicted', 'x')).toBeNull();
    await cache.setE('Evicted', new CacheEntity('y'));
    expect(await cache.getE('Evicted', 'x')).toBeNull();
    expect(await cache.getE('Evicted', 'y')).not.toBeNull();
  });

  test('a lost connection comes back', async () => {
    const cache = getCache();
    await cache.set(key, 'kept');
    const id = await cache.getRaw().sendCommand(['CLIENT', 'ID']);
    const other = cache.getRaw().duplicate();
    await other.connect();
    await other.sendCommand(['CLIENT', 'KILL', 'ID', String(id)]);
    other.destroy();
    await XUtil.sleep(50);
    expect(await cache.get(key)).toBe('kept');
    await cache.delete(key);
  });

  test('the start fails without a server', async () => {
    const other = new TestKernel(appName, appCode, __dirname);
    other.getConfigStore().set('REDIS_PORT', '1');
    const module = new CoreModule(other, (mod) => new InMemDB(mod));
    await expect(new TestCache('none', module).start()).rejects.toThrow();
  });

  test('clearAll', async () => {
    const cache = getCache();
    await cache.set(key, key);
    await cache.clearAll();
    expect(await cache.exist(key)).toBe(false);
  });
});

// Not in a file of its own, clearAll would delete its values at the same time
TestLib.testCache({
  kernel: new TestKernel(appName, appCode, __dirname),
  create: (mod) => new TestCache('shared', mod),
});
TestLib.testOrm();
TestLib.testEnd();
