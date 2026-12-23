---
id: 05-team-git-and-auth
slug: /series/05-team-git-and-auth
sidebar_position: 5
---

# Part 5: Team Git Sync, Scoped Auth & Obsidian

**Setting up a team without writing Rust?** Follow [Share a vault with a team](../guides/team-and-remote-setup.md). This part covers the same steps with the Rust API.

In this tutorial, you harden an Obsidian vault for multi-agent teams. You start `ControlPlaneServer::bind_with_auth`, issue per-agent `ScopedApiKey` credentials, synchronize a shared Git repository with `VaultEngine::git_sync`, and connect `obsidian-aether-plugin`.

**Before you begin.** Complete [Part 4: Obsidian Vault Compiler & MCP Server](./04-obsidian-vault-and-mcp.md). Initialize your vault directory as a Git repository with a remote named `origin` if you want to run `git_sync` end to end.

## Step 1: Start the authenticated team gateway

Generate a 64-hex bootstrap admin key (`aek_<64-hex>`) and start `aether-mcp` with `--require-auth`:

```bash
export AETHER_BOOTSTRAP_ADMIN_KEY="aek_$(openssl rand -hex 32)"

cargo run -p muninn-aether-vault --bin aether-mcp -- \
  --vault /path/to/team-vault \
  --http-addr 0.0.0.0:4771 \
  --require-auth \
  --bootstrap-admin-key "$AETHER_BOOTSTRAP_ADMIN_KEY"
```

Passing `--require-auth` allows non-loopback binds on `ControlPlaneServer::bind_with_auth` and enforces `Authorization: Bearer aek_<hex>` on every HTTP route. `ensure_bootstrap_admin_key` stores only the domain-separated SHA-256 digest of the secret in `agent_api_keys` under `AgentId` `"bootstrap-admin"`.

## Step 2: Issue and inspect scoped API keys

`AgentRole` defines three ordered roles (`Reader`, `Contributor`, `Admin`). Issue a `Contributor` key restricted to the `engineering` scope using the admin token:

```bash
curl -sS -X POST http://127.0.0.1:4771/v1/auth/keys \
  -H "Authorization: Bearer $AETHER_BOOTSTRAP_ADMIN_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "agent_id": "coding-agent",
    "role": "contributor",
    "scopes": ["engineering"]
  }'
```

The JSON response returns `key` (`key_id` formatted as `key_<16-hex>`, `agent_id`, `role`, `scopes`, `created_at`) and a one-time plaintext `secret` (`aek_<64-hex>`). Store `secret` in `AETHER_API_KEY`.

To bind a `stdio` MCP client to that scoped agent, pass `--api-key "$AETHER_API_KEY"`:

```bash
cargo run -p muninn-aether-vault --bin aether-mcp -- \
  --vault /path/to/team-vault \
  --api-key "$AETHER_API_KEY"
```

Under a scoped session:

- `aether_recall` intersects the requested `scope` with the key's `scopes` before top-K truncation. Keys with `*` may read all non-private scopes, and `global` notes are readable by any valid key.
- `aether_stage_memory` requires `Contributor` or `Admin`, defaults `scope` to `agent.default_write_scope()`, and stamps `proposed_by` with `agent.agent_id`.
- `aether_inspect_source` denies cross-scope notes and cross-scope entries inside `Aether/Compiled/Approved.md`.

List or revoke keys anytime with `GET /v1/auth/keys` and `POST /v1/auth/keys/revoke` (`Admin` only).

## Step 3: Synchronize a team Git vault (`git_sync`)

Run `POST /v1/git/sync` as an `Admin` (or call `VaultEngine::git_sync(GitSyncOptions::new())` in Rust):

```bash
curl -sS -X POST http://127.0.0.1:4771/v1/git/sync \
  -H "Authorization: Bearer $AETHER_BOOTSTRAP_ADMIN_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"remote":"origin","branch":"main","push":true}'
```

During `git_sync`, `VaultEngine` executes five steps:

1. Ensures `.gitignore` ignores `.aether/` and `.obsidian/plugins/aether-memory/data.json` so local SQLite files and plugin API keys never enter Git history.
2. Runs `git fetch` and merges into the local branch, redacting any `userinfo@` credentials from reported remotes via `redact_url_userinfo`.
3. Resolves merge conflicts in `Aether/Inbox.md` and `Aether/Compiled/Approved.md` automatically using a monotonic join-semilattice keyed on `CandidateId` where `Approved` overrides `Rejected`, and `Rejected` overrides `Pending`.
4. Skips human Markdown notes containing unresolved `<<<<<<<`, `=======`, and `>>>>>>>` conflict markers outside fenced code blocks while keeping prior SQLite AMUs active until a human resolves the conflict.
5. Re-syncs the vault, commits resolved state, and optionally pushes.

## Step 4: Connect `obsidian-aether-plugin` over HTTPS + bearer auth

When targeting a remote authenticated server (`--require-auth`), configure **Settings -> AMC** inside Obsidian:

1. Set **Aether control-plane URL** to your HTTPS gateway (for example `https://vault.internal:4771`).
2. Paste your scoped token (`aek_<64-hex>`) into **API key**. The plugin stores that token locally in `.obsidian/plugins/aether-memory/data.json`, which `git_sync` keeps out of Git.
3. Click **Test connection** to confirm connectivity and token permissions.
4. Configure **Live vault sync**, **Sync debounce (ms)** (`500` to `10000`), and optional **Auto-pull interval (seconds)** to refresh `Aether/Inbox.md` and `Aether/Compiled/Approved.md`. Turn on **Run Dream consolidation on push** only when using an `Admin` key.

Calling **Sync vault with Aether** (`aether-sync-vault`) or editing notes with **Live vault sync** enabled pulls `GET /v1/vault/pull`, pushes delta public notes (`POST /v1/vault/push`) without ever transmitting `aether_tier: private` note bodies, and materializes updated `Aether/Inbox.md` and `Aether/Compiled/Approved.md` files back into Obsidian.

For headless or embedded integrations, instantiate `AetherCompanionPlugin` directly in TypeScript:

```ts
import { AetherCompanionPlugin, type ObsidianHostAdapter } from './src/main.ts';

const plugin = new AetherCompanionPlugin(hostAdapter, 'https://vault.internal:4771', {
  apiKey: process.env.AETHER_API_KEY,
});
await plugin.onload();
```

## Where to go next

- Read [Concepts Overview: Model-Free & Pieces-First](../concepts/index.md) to learn how `RecordStore` consistency and `PersonalizedPageRank` work internally.
- Bookmark [Crates, Traits & API Reference](../sdk/crates-and-apis.md), the [aether-mcp CLI and MCP tools](../reference/aether-mcp.md), and the [HTTP API](../reference/http-api.md) for daily development lookup.
