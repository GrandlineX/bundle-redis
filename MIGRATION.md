# Migration

## From 3.0 to 4.0

- Cached entities have new keys, `<channel>:<entity>:<version>:<id>`. Those of older
  versions are not read any more and have no lifetime. Delete them once, or empty the
  cache with `clearAll()` if no other app uses the Redis server.
- `parseEntityKey` needs the version as third argument.
- Entities expire after one hour. Set `entityTtl` in your class to change that, or
  `cache: { ttl: 300 }` when you register an entity.
- `set` with a text stores it as before, so commands such as `INCR` still work. Other
  values start with `glx-json:`.
- A lost connection no longer ends the process. Commands wait until Redis is back. The
  start still fails if there is no connection.

## From 0.x to 3.0

There are no versions in between. The functions of `RedisCache`, the settings and
the stored data stay the same.

- Install `@grandlinex/core` 3.0.0 next to the bundle. It is a peer dependency now.
- `getRaw()` returns the client of `redis` 6. If you use it directly, `quit()` is
  now `close()` and `disconnect()` is now `destroy()`.
- `getRaw()` works before the start of the kernel, but the client is not connected
  yet.

The changes of `core` apply as well, see its
[MIGRATION.md](https://github.com/GrandlineX/core/blob/HEAD/MIGRATION.md).
