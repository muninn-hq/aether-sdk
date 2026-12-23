# Obsidian AMUs, Prefix Caching & Re-indexing

LLM inference becomes slow and expensive when agent prompts change ordering between turns or re-send stale notes. This page explains how `muninn-aether-vault` compiles Markdown sections into deterministic Aether Memory Units (AMUs), isolates private notes at the parse boundary, packs byte-stable prompt prefixes, and re-indexes when the embedder changes.

## Deterministic `SourcePointer` to `AmuId` and `MemoryId`

Every section inside a public Markdown note maps to a canonical `SourcePointer` (`Arch/DB.md#Schema`).

- `VaultPath::parse` normalizes backslashes to `/`, strips leading `./` segments, requires a `.md` suffix, and rejects empty paths, leading `/`, Windows drive prefixes, NUL bytes, `..` traversal, and system segments (`.obsidian`, `.git`, `.trash`, `.aether`).
- `parse_note` splits body text at ATX headings (`#` through `######`) outside fenced code blocks (` ``` ` and `~~~`). Prose before the first heading receives anchor `#_preamble`, and duplicate heading slugs in one file receive numeric suffixes (`-1`, `-2`).
- `AmuId::from_pointer` hashes `"aether:amu:v1:"` plus the canonical `SourcePointer` with SHA-256, sets RFC 4122 version and variant bits on the first 16 bytes, and wraps the resulting `MemoryId`.

Because derivation is deterministic and relies only on `sha2` (without requiring `uuid` `v5`), re-indexing an edited section keeps the same `AmuId` and `MemoryId` across machines and SQLite rebuilds.

## Parse-boundary isolation of `RawFrontmatterTier::Private`

Privacy cannot rely on query-time `WHERE` filters alone. In `crates/aether-vault/src/parser.rs`, `RawFrontmatterTier` contains `Public(VaultTier)` and `Private`, and stays `pub(crate)`. The public `VaultTier` enum in `types.rs` defines only `Hot`, `Warm`, and `Cold`.

When `aether_tier: private` is present in YAML frontmatter:

- `parse_note` returns `ParsedNote::Private` before extracting sections or embeddings.
- `VaultEngine::sync_vault` and `handle_fs_event` call `store.remove_file` if the note had been public earlier.
- `Dream` consolidation skips the file before scanning lines.
- `inspect_source` checks `is_private_note` and returns `AetherError::InvalidInput`.

Because `Private` is unrepresentable in `VaultTier` and `StageMemoryRequest`, private content cannot enter `amus`, `amus_fts`, `Aether/Inbox.md`, or recall results.

## Canonical `[AETHER_HOT_PROFILE]` prefix packing

Provider prompt caches (Anthropic, OpenAI, vLLM, and SGLang) only hit when the prefix is byte-for-byte identical across requests.

`prefix::format_recall_response` enforces byte stability by layout:

1. Filter active `VaultTier::Hot` AMUs (respecting the active scope policy).
2. Sort strictly by `amu_id` ascending and deduplicate by `amu_id`.
3. Format each entry as `- [<amu_id>] (<source_pointer>) <distilled_fact>\n` under `[AETHER_HOT_PROFILE]\n`, omitting volatile wall-clock timestamps.
4. Enforce `HOT_PROFILE_MAX_TOKENS` (`2000`, estimated deterministically by `estimate_tokens` as `ceil(len / 4)`), `hot_budget`, and `max_tokens`.
5. Compute `prefix_hash` (`ContentHash::compute(hot_prefix.as_bytes())`), then pack ranked `Warm` and `Cold` AMUs under `[AETHER_RECALL_CONTEXT]\n` (`dynamic_context`) within the remaining `max_tokens` budget.

Calling `VaultEngine::recall` with an empty query string and `include_hot_profile: true` returns only `static_prefix` and its `prefix_hash`, allowing cold-start prompt warmup.

## `vault_meta` re-indexing

Embedder upgrades are tracked in `vault_meta` (`schema_version`, `embedder_id`, `embedding_dim`). When `VaultEngine::open` detects a changed embedder ID or dimension:

- If active AMU count is `<= sync_reindex_threshold` (`DEFAULT_SYNC_REINDEX_THRESHOLD = 5000`), `reembed_active_sync` re-computes all vectors in one `IMMEDIATE` transaction.
- Above threshold, `reembed_active_shadow_swap` computes new embeddings into `amus_shadow_embeddings` in chunks of `256` in the background and swaps them atomically while FTS5 and graph recall stay online.
