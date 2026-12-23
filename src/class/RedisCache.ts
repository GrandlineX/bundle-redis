import { randomUUID } from 'node:crypto';
import { createClient } from 'redis';
import {
  type CacheOptions,
  CoreCache,
  decodeCacheValue,
  encodeCacheValue,
  type ICoreKernelModule,
  type IEntity,
} from '@grandlinex/core';

/** Start of all values that are not text */
const MARK = 'glx-json:';

/**
 * @class RedisCache
 * Multichannel Redis Client
 */
export default abstract class RedisCache extends CoreCache {
  client: ReturnType<typeof createClient>;

  /** Lifetime of cached entities in seconds, unless the entity has its own */
  protected entityTtl = 3600;

  constructor(
    chanel: string,
    module: ICoreKernelModule<any, any, any, any, any>,
  ) {
    super(chanel, module);
    const store = this.getModule().getKernel().getConfigStore();
    const pw = store.get('REDIS_PASSWORD');
    const url = store.get('REDIS_URL');
    const port = store.get('REDIS_PORT');
    if (!url || !port) {
      throw new Error('NO REDIS CONFIG FOUND');
    }
    this.client = createClient({
      password: pw,
      socket: {
        host: url,
        port: Number(port),
      },
    });
    this.client.on('error', (err: any) => {
      // The client connects again by itself, commands wait until then
      this.error(`Cant connect to ${url}:${port}`);
      this.error(err);
    });
  }

  /**
   * Start Redis client
   * @throws Error if there is no connection at the first try
   */
  async start(): Promise<void> {
    let fail: (error: unknown) => void = () => {};
    const failed = new Promise<never>((_, reject) => {
      fail = reject;
    });
    this.client.once('error', fail);
    const connected = this.client.connect();
    try {
      await Promise.race([connected, failed]);
    } catch (e) {
      // Ends the other tries, which would go on forever
      connected.catch(() => {});
      this.client.destroy();
      throw e;
    } finally {
      this.client.off('error', fail);
    }
    this.log('Started');
  }

  async set(
    key: string,
    val: unknown,
    options: CacheOptions = {},
  ): Promise<void> {
    const ttl = CoreCache.getTtl(options);
    const text = RedisCache.encode(val);
    const index = RedisCache.indexOf(key);
    if (ttl !== undefined) {
      await this.client.set(this.parseKey(key), text, { PX: ttl });
    } else if (index) {
      await this.client
        .multi()
        .sAdd(this.parseKey(index), key)
        .set(this.parseKey(key), text)
        .exec();
    } else {
      await this.client.set(this.parseKey(key), text);
    }
    this.forgetLoads(key);
  }

  async get<V = any>(key: string): Promise<V | null> {
    const text = await this.client.get(this.parseKey(key));
    return text === null ? null : RedisCache.decode<V>(text);
  }

  async delete(key: string): Promise<void> {
    this.forgetLoads(key);
    await this.client.del(this.parseKey(key));
    const index = RedisCache.indexOf(key);
    if (index) {
      await this.client.sRem(this.parseKey(index), key);
    }
  }

  async expire(key: string, seconds: number): Promise<void> {
    await this.client.expire(this.parseKey(key), seconds);
  }

  async exist(key: string): Promise<boolean> {
    const ex = await this.client.exists(this.parseKey(key));
    return !!ex;
  }

  /** Delete everything on the Redis server, also the data of other apps */
  async clearAll(): Promise<void> {
    this.forgetLoads();
    await this.client.flushAll();
  }

  getRaw(): any {
    return this.client;
  }

  async stop(): Promise<void> {
    this.client.destroy();
  }

  parseKey(key: string): string {
    return `${this.channel}:${key}`;
  }

  /**
   * Change the version of the entity. Its old entries are not found any more and
   * disappear with the end of their lifetime.
   */
  async clearAllE(className: string): Promise<void> {
    await this.client.set(this.versionKey(className), randomUUID());
  }

  async deleteE(className: string, e_id: string): Promise<boolean> {
    try {
      const version = await this.client.get(this.versionKey(className));
      if (version !== null) {
        await this.client.del(this.parseEntityKey(className, e_id, version));
      }
      return true;
    } catch (e) {
      this.error(e);
      return false;
    }
  }

  parseEntityKey(className: string, e_id: string, version: string): string {
    return `${this.channel}:${className}:${version}:${e_id}`;
  }

  async getE<R extends IEntity>(
    className: string,
    e_id: string,
  ): Promise<R | null> {
    const version = await this.client.get(this.versionKey(className));
    if (version === null) {
      return null;
    }
    const data = await this.client.get(
      this.parseEntityKey(className, e_id, version),
    );
    if (data === null) {
      return null;
    }
    try {
      return decodeCacheValue<R>(data);
    } catch (e) {
      this.error(e);
      return null;
    }
  }

  /** Without a lifetime {@link entityTtl} applies */
  async setE<R extends IEntity>(
    className: string,
    val: R,
    options: CacheOptions = {},
  ): Promise<void> {
    const ttl = CoreCache.getTtl({ ttl: options.ttl ?? this.entityTtl });
    const text = encodeCacheValue(val);
    const version = await this.getVersion(this.versionKey(className));
    await this.client.set(
      this.parseEntityKey(className, val.e_id, version),
      text,
      { PX: ttl! },
    );
  }

  protected async scopeKey(name: string, key: string): Promise<string> {
    const prefix = this.scopePrefix(name);
    const version = await this.getVersion(this.parseKey(`${prefix}version`));
    return `${prefix}${version}:${key}`;
  }

  /** Values with a lifetime disappear by themselves, the others are deleted here */
  protected async clearScope(name: string): Promise<void> {
    const prefix = this.scopePrefix(name);
    this.forgetLoads(prefix, true);
    const version = await this.client.set(
      this.parseKey(`${prefix}version`),
      randomUUID(),
      { GET: true },
    );
    if (version === null) {
      return;
    }
    const index = this.parseKey(`index:${prefix}${version}`);
    for await (const keys of this.client.sScanIterator(index)) {
      if (keys.length > 0) {
        await this.client.unlink(keys.map((key) => this.parseKey(key)));
      }
    }
    await this.client.del(index);
  }

  private versionKey(className: string): string {
    return this.parseKey(`version:${className}`);
  }

  /**
   * A new version is random. If Redis deletes one to save memory, old entries must not
   * be found again.
   */
  private async getVersion(key: string): Promise<string> {
    const known = await this.client.get(key);
    if (known !== null) {
      return known;
    }
    const version = randomUUID();
    const other = await this.client.set(key, version, { NX: true, GET: true });
    return other ?? version;
  }

  /** List of all keys in the scope of this key that have no lifetime */
  private static indexOf(key: string): string | null {
    const scope = /^(scope:[^:]*:[^:]+):/.exec(key)?.[1];
    return scope ? `index:${scope}` : null;
  }

  /** Texts stay as they are, so that commands like `INCR` work with them */
  private static encode(value: unknown): string {
    return typeof value === 'string' && !value.startsWith(MARK)
      ? value
      : MARK + encodeCacheValue(value);
  }

  private static decode<V>(text: string): V {
    return text.startsWith(MARK)
      ? decodeCacheValue<V>(text.substring(MARK.length))
      : (text as V);
  }
}
