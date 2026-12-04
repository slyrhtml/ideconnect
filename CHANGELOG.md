# Changelog

## 1.1.0

### Upgrading from 1.0.x

Run `ideconnect setup` once in your project. 1.0.x created the context files inside its own install folder instead of your project, so check there if you edited them: `<npm root -g>/ideconnect/.ideconnect/`. Copy them out **before** upgrading.

If a 1.0.x install replaced your MCP config, 1.0.x made no backup, so other servers have to be added again by hand.

### Fixed

- `setup` now creates `.ideconnect/` and the injected context file in your project, not in the package folder.
- A config file that cannot be parsed is no longer overwritten. Changed configs are backed up first.
- `npm install` no longer runs setup or edits IDE configuration.
- The server finds the project through `--project`, `IDECONNECT_PROJECT`, the client's workspace, then the launch folder.
- `init`, `verify` and the other commands do what their names say instead of all running setup.

### Changed

- Requires Node.js 20 or newer.
- Moved from `@modelcontextprotocol/sdk` 0.5 to `@modelcontextprotocol/server` 2.
- `ideconnect` with no command shows help.
- `setup` configures only IDEs it finds, unless `--ide` is given.
- `setup` no longer writes `.ideconnect-context.json`; run `ideconnect inject` when you need it.
- Dependencies are no longer bundled in the published package.
- Source code is back in the repository.

### Added

- Commands: `inject`, `get`, `serve`.
- Options: `--project`, `--ide`, `--dry-run`.
- Automated tests.
