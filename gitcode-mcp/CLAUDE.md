# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

GitCode MCP Server — exposes GitCode.com API as MCP tools for Claude and other AI assistants. Single-file Python server (`server.py`, 2442 lines) providing 152 tools across 3 toolset levels.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Language | Python 3.10+ |
| Framework | FastMCP (mcp package) |
| HTTP Client | aiohttp (async) |
| Config | python-dotenv |

## Key Commands

```bash
# Setup (Unix/macOS)
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Run the MCP server
python server.py

# Environment variables required
export GITCODE_TOKEN="your-token"
export GITCODE_TOOLSETS="all"  # core | extended | all | comma-separated mix
```

## Architecture

### Single-File Design

All tool implementations live in `server.py`. The file is organized by API domain (section headers with `# ── Section ──`):

| Section | Lines | Domain |
|---------|-------|--------|
| Repositories | 174 | repo CRUD, search, fork |
| Files & Contents | 344 | file create/read/update/delete, README |
| Branches | 456 | branch CRUD, protection |
| Commits | 567 | commit list/get/diff/patch, comments |
| Issues | 696 | issue CRUD, comments, labels, search |
| Pull Requests | 1003 | PR CRUD, comments, merge, reviews, labels |
| Labels | 1487 | label CRUD |
| Milestones | 1538 | milestone CRUD |
| Tags | 1613 | tag CRUD, protected tags |
| Releases | 1710 | release CRUD |
| Webhooks | 1787 | webhook CRUD, test |
| Members & Collaborators | 1864 | collaborator management |
| Organizations | 1961 | org CRUD, members, repos |
| Users | 2045 | user profile, SSH keys, emails |
| Search | 2202 | repo/user search |
| Enterprise | 2218 | enterprise issues, PRs, members |

### Key Internals

**`_get_session()`** — Global `aiohttp.ClientSession` singleton with connection pooling (10 max, 5 per host, 30s timeout). All HTTP requests share this session.

**`_request()`** — Single-page HTTP with 3-retry exponential backoff (1s, 2s, 3s) on `aiohttp.ClientError`. Returns `ErrorResponse` TypedDict on failure (status=0 for network errors, status>=400 for API errors) instead of raising.

**`_paginated_request()`** — Fetches `default_pages` (default 5) worth of results. Auto-stops when page returns empty or non-list. Returns `{"result": [...]}`. No retry on network errors (one-shot per page).

**`@_tool` vs `mcp.tool()`** — `@_tool` records functions in `_ALL_TOOLS` dict. Actual MCP registration happens at module load (line 2436): the toolset filter iterates `_ALL_TOOLS` and calls `mcp.tool()(func)` for enabled tools. This two-phase approach lets the same function be selectively exposed.

**`ErrorResponse` TypedDict** — Structured error with `error: bool`, `status: int`, `message: str`, `path: str`, `method: str`. Never raises; always returned as a dict.

### Toolset System

Tools are grouped into sets controlled by `GITCODE_TOOLSETS` env var (configured at bottom of `server.py`, lines 2286+):

| Level | Tools | Description |
|-------|-------|-------------|
| `core` | 24 | Essential dev workflow (repos, files, issues, PRs, search) |
| `extended` | 105 | + labels, milestones, tags, releases, webhooks, orgs, members, users |
| `all` | 152 | + enterprise, protected branches/tags, PR reviewers/testers |

Supports mixing: `GITCODE_TOOLSETS=core,gitcode_list_releases,gitcode_list_tags`

### API Routing

- Paths starting with `/api/` → `https://api.gitcode.com{path}` (v8 API)
- All other paths → `https://api.gitcode.com/api/v5{path}` (v5 API)

### Notable Tool Behaviors

- **`gitcode_delete_branch`** — Only tool using `urllib.parse.quote(name, safe='')` to URL-encode branch names with special characters like `/`.
- **`gitcode_list_pulls`** — Only tool that conditionally switches between `_paginated_request` (when `page` is `None`, default) and `_request` (when `page` is specified). Accepts an extra `pages` param to control pagination depth.

## Adding New Tools

1. Define async function with `@_tool` decorator
2. Name it `gitcode_<action>` (e.g., `gitcode_list_widgets`)
3. Use `_request()` for single-page, `_paginated_request()` for list endpoints
4. Add function name to appropriate toolset set (`TOOLSET_CORE`, `TOOLSET_EXTENDED`) at bottom of file
5. Docstring becomes the tool description shown to LLMs

## .mcp.json Warning

The local `.mcp.json` contains embedded GitCode credentials and is `.gitignore`-ed. Never commit it. Use environment variables or `.env` for production deployments.

## Skills

- `skills/cann-community-helper/` — Built-in skill for CANN (Ascend) community developers, covering PR creation, code review, CodeCheck fix, bot commands, and issue management.
- `.claude/skills/` — Installed skills directory (gitignored).

## Documentation

- `docs/tools-reference.md` — Complete reference of all 152 tools
- `docs/robot使用指南.md` — Bot usage guide (Chinese)
- `docs/robot能力列表.md` — Bot capability list (Chinese)

## Testing

Tests are **scenario-driven and subagent-executed** — not traditional unit tests. Test scenarios are defined in `tests/scenarios/` as markdown files.

**Available scenarios:**
- `001-list-branches.md` — List branches of a repository
- `002-delete-branch.md` — Delete a branch
- `003-get-pr-codecheck.md` — Get PR CodeCheck results
- `004-auto-review-pr.md` — Auto-review a PR
- `005-create-issue-no-link.md` — Create issue without linking PR
- `01-create-pr.md` — Create a pull request
- `02-close-pr.md` — Close a pull request

**Execution:**
```
执行测试场景 {场景编号}
例如：执行测试场景 01-create-pr
```

Execution subagent saves logs to `tests/logs/{date}/` and reports to `tests/reports/`. See `tests/FRAMEWORK.md` for the full testing workflow (5 phases: define → execute → analyze → optimize → verify).

**Problem categories logged during testing:**
- API error — GitCode API returns 40x/50x
- Parameter issue — tool argument format/type errors
- Permission issue — Token insufficient (403)
- Description issue — unclear tool descriptions causing AI misuse
- Skill issue — ambiguous skill instructions

## Development

```bash
# Debug a single tool directly
python -c "
import asyncio
from server import gitcode_get_repo
print(asyncio.run(gitcode_get_repo('ascend', 'CANN')))
"

# Check toolset configuration
python -c "
import os
os.environ['GITCODE_TOOLSETS'] = 'core'
from server import _ALL_TOOLS, TOOLSET_CORE
print(f'Core tools: {len(TOOLSET_CORE)}')
"
```
