# IDEConnect

A free, self-hosted [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server that gives your AI tools the same view of a project.

You describe the project once, in markdown files inside `.ideconnect/`. Any connected tool can read them. Everything stays on your machine.

IDEConnect shares **project context** (scope, architecture, constraints, decisions). It does not share chat history.

## Install

Requires Node.js 20 or newer.

```bash
npm install -g @slyrhtml/ideconnect
```

**Coming from the `ideconnect` package?** Both install the same command, so remove the old one first. See [Upgrading](CHANGELOG.md#upgrading-from-the-ideconnect-package-10x) before you do: uninstalling can delete context files.

Then, in your project folder:

```bash
ideconnect setup
```

This:

1. Creates `.ideconnect/` with a template for each context file. Existing files are kept.
2. Adds IDEConnect to Cursor and Claude Desktop, if they are installed.

Installing the package changes nothing on its own. Only `ideconnect setup` edits IDE configuration, and it:

- keeps your other MCP servers and settings
- saves a backup next to any config file before changing it
- leaves a file it cannot parse exactly as it was, and tells you what to add

To preview the changes first, run `ideconnect setup --dry-run`.

Next, fill in the files in `.ideconnect/` and restart your IDE.

## Context files

| File | Contents |
| --- | --- |
| `overview.md` | Purpose, scope, goals |
| `architecture.md` | System design and components |
| `constraints.md` | Technical and business limits |
| `decisions.md` | Decisions and why they were made |
| `roadmap.md` | Future plans (optional) |

Edits are picked up on the next request, with no restart. Commit `.ideconnect/` to share it with your team.

## Commands

| Command | What it does |
| --- | --- |
| `ideconnect setup` | Create context files and configure your IDEs |
| `ideconnect init` | Create context files only |
| `ideconnect verify` | Check the context files, IDE configuration and server |
| `ideconnect inject` | Write `.ideconnect-context.json` for tools without MCP support |
| `ideconnect get <section>` | Print `project-context`, `overview`, `architecture`, `constraints`, `decisions` or `roadmap` |
| `ideconnect serve` | Run the MCP server on stdio |

Options: `--project <dir>` (default: current folder), `--ide cursor|claude` (setup only, repeatable), `--dry-run` (setup and init).

## Which project does the server read?

In order:

1. The folder given with `--project`, or the `IDECONNECT_PROJECT` environment variable.
2. The workspace the IDE has open, if the IDE reports it (MCP "roots").
3. The folder the server was launched from.

From that folder it searches upwards for `.ideconnect/`.

**Cursor** gets one global entry that works across projects. If your version does not report its workspace, add `"--project", "/path/to/project"` to the entry's `args`.

**Claude Desktop** has no workspace, so setup names a project in its entry. It serves one project at a time: run `ideconnect setup` in another project to switch.

## Manual configuration

For any MCP client, add:

```json
{
  "mcpServers": {
    "ideconnect": {
      "command": "node",
      "args": ["/path/to/ideconnect/server/index.js", "--project", "/path/to/your/project"]
    }
  }
}
```

The package is installed in `@slyrhtml/ideconnect` under the folder that `npm root -g` prints. Drop `--project` if your client reports its workspace.

Config file locations:

- Cursor: `~/.cursor/mcp.json`
- Claude Desktop, macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Claude Desktop, Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- Claude Desktop, Linux: `~/.config/claude/claude_desktop_config.json`

Tools without MCP support can run `ideconnect get <section>`, or read the file written by `ideconnect inject`. That file is a snapshot, so run it again after editing.

## MCP tools

`get_project_context`, `get_overview`, `get_architecture`, `get_constraints`, `get_decisions`, `get_roadmap`

All are read-only.

## Troubleshooting

Start with `ideconnect verify` in your project folder.

- **"No .ideconnect directory found"**: the message lists where it looked. Run `ideconnect init` in your project, or set `--project`.
- **IDE does not connect**: restart the IDE, check that `node` is on its PATH, and look at its MCP logs.
- **Moved or reinstalled Node.js**: run `ideconnect setup` again so the server path is current.

## Development

```bash
git clone https://github.com/slyrhtml/ideconnect.git
cd ideconnect
npm install
npm test
```

## License

MIT
