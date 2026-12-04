<p align="center">
  <img src="https://raw.githubusercontent.com/slyrhtml/ideconnect/main/media/header.webp" alt="IDEConnect — One project. Shared context." width="100%">
</p>

<h3 align="center">Give every AI tool the same project context.</h3>

<p align="center">
  Write it once in Markdown. Read it from Cursor, Claude Desktop, or any MCP client.<br>
  Free, open source, and self-hosted on your machine.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@slyrhtml/ideconnect"><img src="https://img.shields.io/npm/v/@slyrhtml/ideconnect?style=flat-square&amp;label=release&amp;labelColor=15232e&amp;color=64efdb" alt="Latest npm release"></a>
  <a href="https://www.npmjs.com/package/@slyrhtml/ideconnect"><img src="https://img.shields.io/npm/dm/@slyrhtml/ideconnect?style=flat-square&amp;label=npm%20downloads%20%2F%20month&amp;labelColor=15232e&amp;color=64efdb" alt="Live npm downloads per month"></a>
  <img src="https://img.shields.io/badge/Node.js-20%2B-15232e?style=flat-square&amp;logo=nodedotjs&amp;logoColor=64efdb" alt="Requires Node.js 20 or newer">
  <img src="https://img.shields.io/badge/transport-MCP%20%C2%B7%20stdio-15232e?style=flat-square" alt="MCP over stdio">
  <a href="#license"><img src="https://img.shields.io/badge/license-MIT-15232e?style=flat-square" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#quick-start"><b>Install IDEConnect</b></a>
  &nbsp;·&nbsp; <a href="#why-ideconnect">Why IDEConnect</a>
  &nbsp;·&nbsp; <a href="#context-files">Context files</a>
  &nbsp;·&nbsp; <a href="#commands">Commands</a>
  &nbsp;·&nbsp; <a href="#manual-configuration">Connect your tools</a>
  &nbsp;·&nbsp; <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <sub>The live counter shows npm downloads in the last month, not unique installations. New packages may show a pending statistics message until npm publishes download data.</sub>
</p>

---

## Why IDEConnect

Switching AI tools should not mean explaining your project all over again. IDEConnect gives your tools a shared source for the project's goals, architecture, constraints, and decisions through the [Model Context Protocol](https://modelcontextprotocol.io).

- **One place for project knowledge.** Keep context in a small `.ideconnect/` folder inside your project.
- **Your tools, connected.** Setup supports Cursor and Claude Desktop; other MCP clients can connect manually.
- **Plain Markdown.** Read, edit, review, and version your context with the tools you already use.
- **Fresh on the next request.** Changes to context files are picked up without restarting the server.
- **Local by design.** The server runs on your machine over stdio, with no hosted IDEConnect service or account.
- **Useful beyond MCP.** Print a section from the CLI or export a JSON snapshot for other tools.

IDEConnect shares **project context**. Your conversations stay in the tool where they happened; chat history is not synchronized.

---

## Quick start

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

Next, fill in the files in `.ideconnect/` and restart your IDE. Ask your connected assistant:

> Read the project context with IDEConnect. Summarize the architecture and constraints before proposing changes.

Check your setup whenever you need to:

```bash
ideconnect verify
```

---

## Context files

Five Markdown files give your tools a common starting point:

```text
your-project/
└── .ideconnect/
    ├── overview.md       # Purpose, scope, and goals
    ├── architecture.md   # System design and components
    ├── constraints.md    # Technical and business limits
    ├── decisions.md      # Decisions and their rationale
    └── roadmap.md        # Future plans (optional)
```

Start with what you are building, how it fits together, and which decisions should guide future work. See the [example context files](examples/example-context) for a starting point.

Edits are picked up on the next request, with no restart. Commit `.ideconnect/` to share it with your team.

---

## Commands

- **`ideconnect setup`** — Create context files and configure your IDEs.
- **`ideconnect init`** — Create context files only.
- **`ideconnect verify`** — Check context files, IDE configuration, and the server.
- **`ideconnect get <section>`** — Print `project-context`, `overview`, `architecture`, `constraints`, `decisions`, or `roadmap`.
- **`ideconnect inject`** — Write `.ideconnect-context.json` for tools without MCP support.
- **`ideconnect serve`** — Run the MCP server on stdio.

Options: `--project <dir>` (default: current folder), `--ide cursor|claude` (setup only, repeatable), `--dry-run` (setup and init).

```bash
# Configure only Cursor for this project
ideconnect setup --ide cursor

# Read a project's architectural decisions
ideconnect get decisions --project /path/to/project

# Export a snapshot for a tool without MCP
ideconnect inject
```

---

## Which project does the server read?

In order:

1. The folder given with `--project`, or the `IDECONNECT_PROJECT` environment variable.
2. The workspace the IDE has open, if the IDE reports it (MCP "roots").
3. The folder the server was launched from.

From that folder it searches upwards for `.ideconnect/`.

**Cursor** gets one global entry that works across projects. If your version does not report its workspace, add `"--project", "/path/to/project"` to the entry's `args`.

**Claude Desktop** has no workspace, so setup names a project in its entry. It serves one project at a time: run `ideconnect setup` in another project to switch.

## Manual configuration

<details>
<summary><b>Configure another MCP client</b></summary>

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

Replace the example paths with absolute paths on your machine. In JSON on Windows, use forward slashes or escape backslashes as `\\`.

Config file locations:

- Cursor: `~/.cursor/mcp.json`
- Claude Desktop, macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Claude Desktop, Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- Claude Desktop, Linux: `~/.config/claude/claude_desktop_config.json`

</details>

Tools without MCP support can run `ideconnect get <section>`, or read the file written by `ideconnect inject`. That file is a snapshot, so run it again after editing.

## MCP tools

- `get_project_context` — All context sections together.
- `get_overview` — Purpose, scope, and goals.
- `get_architecture` — System design and components.
- `get_constraints` — Technical and business limits.
- `get_decisions` — Recorded decisions and rationale.
- `get_roadmap` — Future plans.

All six tools are read-only.

---

## Privacy and control

Your context files stay in your project, and the IDEConnect server runs locally. Its MCP tools read context; they do not modify your project files.

When you ask an AI client to use that context, the client may send it to its model provider according to that client's settings. Choose what you put in the files and which tools you connect.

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

Issues and pull requests are welcome. Include your OS, Node.js version, client, and relevant `ideconnect verify` output when reporting a connection problem.

## License

MIT, as declared in [package.json](package.json).

---

<p align="center">
  <img src="https://raw.githubusercontent.com/slyrhtml/ideconnect/main/media/logo.svg" alt="IDEConnect logo" width="44" height="44"><br>
  <sub>One project. Shared context.</sub><br>
  <a href="https://www.npmjs.com/package/@slyrhtml/ideconnect">npm</a> &nbsp;·&nbsp;
  <a href="https://github.com/slyrhtml/ideconnect/issues">Report an issue</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>
