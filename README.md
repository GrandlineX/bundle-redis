# GrandLineX Redis Bundle

> Redis as the cache of a GrandLineX module

[![npm](https://img.shields.io/npm/v/@grandlinex/bundle-redis?logo=npm)](https://www.npmjs.com/package/@grandlinex/bundle-redis)
[![GitHub](https://img.shields.io/badge/GitHub-bundle--redis-181717?logo=github)](https://github.com/GrandlineX/bundle-redis)
[![License](https://img.shields.io/npm/l/@grandlinex/bundle-redis)](LICENSE)

[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=GrandlineX_bundle-redis&metric=alert_status)](https://sonarcloud.io/summary/overall?id=GrandlineX_bundle-redis)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=GrandlineX_bundle-redis&metric=coverage)](https://sonarcloud.io/summary/overall?id=GrandlineX_bundle-redis)
[![Reliability](https://sonarcloud.io/api/project_badges/measure?project=GrandlineX_bundle-redis&metric=reliability_rating)](https://sonarcloud.io/summary/overall?id=GrandlineX_bundle-redis)
[![Security](https://sonarcloud.io/api/project_badges/measure?project=GrandlineX_bundle-redis&metric=security_rating)](https://sonarcloud.io/summary/overall?id=GrandlineX_bundle-redis)
[![Maintainability](https://sonarcloud.io/api/project_badges/measure?project=GrandlineX_bundle-redis&metric=sqale_rating)](https://sonarcloud.io/summary/overall?id=GrandlineX_bundle-redis)

**[Documentation](https://www.grandlinex.com/docs/packages/bundle-redis/)** · [API reference](https://www.grandlinex.com/bundle-redis/) · [Changelog](CHANGELOG.md) · [Migration](MIGRATION.md)

Part of [GrandLineX](https://www.grandlinex.com/), a modular TypeScript framework for servers and desktop apps.

> **Version 4 is an alpha version.** Install it with the tag `alpha`, without it npm installs
> the latest stable version. All GrandLineX packages need the same major and minor version.

## Install

```sh
npm install @grandlinex/core@alpha @grandlinex/bundle-redis@alpha
```

## Usage

`RedisCache` is abstract, so you write a class of your own. The first value of the
constructor is a prefix for all keys.

```ts
import { CoreKernelModule } from '@grandlinex/core';
import { RedisCache } from '@grandlinex/bundle-redis';

class SessionCache extends RedisCache {}

class SessionModule extends CoreKernelModule<any, null, null, SessionCache, null> {
  async initModule() {
    this.setCache(new SessionCache('session', this));
  }
}

// Once the kernel runs
const cache = sessions.getCache();
await cache.set('ada', { online: true }, { ttl: 60 });
await cache.get('ada');
```

| Setting | |
| --- | --- |
| `REDIS_URL` | Host of the server, without a scheme |
| `REDIS_PORT` | Port of the server |
| `REDIS_PASSWORD` | Password, if the server has one |

## Development

The tests need Redis, Docker starts one:

```sh
docker compose up -d
cp .env.example tests/.env
npm test
```

## License

[BSD-3-Clause](LICENSE)
