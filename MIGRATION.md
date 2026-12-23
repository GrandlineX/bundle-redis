# Migration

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
