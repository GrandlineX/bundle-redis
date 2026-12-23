# Changelog
All notable changes to this project will be documented in this file.

## [Unreleased]
### Changed
- The npm package no longer contains `CHANGELOG.md` and `MIGRATION.md`, both files are in the repository

## [4.0.0-alpha.1] - Unreleased
Contains breaking changes, see [MIGRATION.md](MIGRATION.md).
### Added
- `set` and `get` accept any value, `set` a lifetime, and there are `getOrSet` and `scope`, see the changelog of `core`
- `entityTtl`: lifetime of cached entities in seconds, one hour by default
### Changed
- Breaking: needs exactly `@grandlinex/core` 4.0.0-alpha.1
- Breaking: the keys of cached entities contain a version, `parseEntityKey` needs it as third argument
- Cached entities expire, before they stayed until they were deleted
- The README describes installation, use and settings, and links to the new documentation
### Fixed
- `clearAllE` clears the entity, before it did nothing and old data came back
- Fields with a date are a `Date` in objects from the cache, before they were text
- Losing the connection, for example when Redis restarts, no longer ends the process. The client connects again by itself

## [3.0.0]
Not published on npm, part of version 4.
Contains breaking changes, see [MIGRATION.md](MIGRATION.md).
### Changed
- Breaking: `@grandlinex/core` 3.0.0 is a peer dependency, install it yourself
- Breaking: update redis from 4 to 6.4.0
- The package can be used as ES module and as CommonJS

## [0.25.1] - 2022-08-23
Not published on npm.
### Changed
- Breaking: the Redis client is created in the constructor instead of in `start`
- Update core to 0.25.1 and redis to 4.3.0

## Older versions
See the Git history.
