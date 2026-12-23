# Changelog

All notable changes to **Aether SDK** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- `muninn-aether-core`: Pure domain contracts, validated newtypes (`ProjectId`, `MemoryId`, `EntityId`, `UserId`, `SessionId`), `DistanceMetric::score`, `FilterExpr::matches`, `IndexSpec`, `SecretString`, `redact_url_userinfo`, `AetherError`, and `OutboundConnector`, `RecordStore`, `VectorStore`, and `GraphStore` traits.
- `muninn-aether-cortex`: Durable `RecordStore`-driven `Indexer` sync engine (`run_pass`, `apply`, opt-in `spawn`), `PersonalizedPageRank` + `graph_scores`, and `recall` primitives (`vector_search`, `graph_search`, `unindexed`, `session`, `merge`, `rrf`).
- `muninn-aether-adapters`: `InMemoryBackend` with `FaultPoint` injection, `Batcher`, `Timeout`, `Resilient` (exponential backoff with full `jittered` delay), `Traced`, reusable `contract` test suite (`contract-suite`), and feature-gated backend drivers (`sqlite`, `redis`, `qdrant`, `pgvector`, `chroma`, `turbopuffer`, `neo4j`).
- `muninn-aether-sdk`: Optional `MemoryManager` and `MemoryManagerBuilder` facade, runnable examples (`level_1_connector` through `level_5_facade`, `otel_demo`), and optional OpenTelemetry OTLP preset (`otel` feature).
- `muninn-aether-vault`: Obsidian-native vault daemon (`VaultEngine`), YAML frontmatter and fenced-code-aware Markdown parser with `aether_tier: private` and `.aetherignore` exclusions, single-file SQLite WAL (schema `v3`) + FTS5 + `PersonalizedPageRank` + lexical reranking hybrid recall, pluggable `Embedder` (`HashedNgramEmbedder`, `DenseSubwordEmbedder`) with `vault_meta` sync/shadow-swap auto-reindexing, deterministic `HOT` prefix packing (`static_prefix` / `dynamic_context` separation), atomic `Aether/Inbox.md` staging and `Aether/Compiled/Approved.md` compiled mirror with `self_write_ledger` loop prevention, incremental Daily Note Dream consolidation (`dream_watermarks`), per-agent scoped API keys (`AgentId`, `AgentRole`, `ScopeTag`, `aek_<hex>` stored as domain-separated SHA-256 hashes in `agent_api_keys`), Git-backed team vault sync (`VaultEngine::git_sync`) with monotonic lattice resolution (`Approved > Rejected > Pending`) and credential redaction, authenticated HTTP control plane (`ControlPlaneServer::bind_with_auth` with `/v1/recall`, `/v1/stage`, `/v1/inspect`, `/v1/mcp`, `/v1/git/sync`, `/v1/auth/keys`, `/v1/auth/keys/revoke`), scoped `McpServer` (`agent.default_write_scope()`), and CLI flags (`--require-auth`, `--bootstrap-admin-key`, `--api-key`).
- `obsidian-aether-plugin`: TypeScript Obsidian companion plugin (`AetherControlClient` with `AetherClientOptions`, remote HTTPS + bearer auth policy, `assertControlPlaneBaseUrl`, status bar indicator, 1-click Inbox review controller/pane, `"Trigger Dream Pass"`, and `"Git Sync Team Vault"` commands).
- Documentation portal built with Docusaurus in `website/`, local Docker dev stack in `infra/`, and CI gates for Rust (`rustfmt`, `clippy`, tests), website build, and `gitleaks` secret scanning.

### Removed
- **Breaking:** KV-cache warming, shipped up to 0.1.3: the `Kv*`, `VllmLmCache*`, `WarmKvRequest`, and `ModelId` types, `VaultEngine::{warm_kv_cache, warm_kv_cache_as, kv_stats}`, `POST /v1/kv/warm`, `GET /v1/kv/stats`, the `kv_model` recall argument, `kv_hint` output, and the plugin's KV settings and command. It targeted endpoints LMCache does not document and reported estimated, not measured, speed-ups.
- **Breaking:** `LocalGpuEmbedder`, `GpuEmbedderConfig`, `ComputeDevice`, and `Embedder::device`. No model was ever loaded. Use `DenseSubwordEmbedder` or implement `Embedder`.
- **Breaking:** `Reranker`, `NoopReranker`, `CrossEncoderReranker`, `DEFAULT_RERANK_TOP_K`, and `VaultConfig::with_reranker`. Recall keeps the same lexical scoring.
- **Breaking:** `VaultConfig::with_hot_budget`. Set the public `hot_budget` field instead.

### Changed
- `aether-mcp` ignores `--kv-endpoint` and `--kv-model` with a warning, and `aether-mcp setup` removes them from MCP client entries.
- Opening a vault index drops the unused `kv_cache_blocks` table. Restart any `aether-mcp` 0.1.3 or older that still has the same index open.
