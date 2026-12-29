# ZPLab repository instructions

## Project map

- ZPLab is a React 19 + TypeScript label designer, packaged for the web and desktop through Tauri.
- `src/` contains the web UI, hooks, browser/desktop adapters, and application tests.
- `packages/core/` contains shared ZPL parsing, generation, registries, types, geometry, and domain tests exported as `@zplab/core/*`.
- `src-tauri/src/` contains the Rust/Tauri desktop shell, native printers, credentials, databases, preview proxy, MCP server, and USB/transport code.
- `e2e/` contains Playwright browser tests; `tests/` contains fixtures and additional test inputs.
- Keep shared domain behavior in `packages/core/`; keep rendering and user-interaction code in `src/`; keep native-only behavior behind Tauri commands in `src-tauri/src/`.

## Working with the codebase

- Use `pnpm` for JavaScript/TypeScript commands; the required Node and pnpm versions are declared in `package.json`.
- Preserve existing file style and local patterns. Match neighboring quote, import, and formatting conventions; do not apply repo-wide reformatting.
- Use strict, explicit TypeScript types. The lint rules prohibit `any`, non-null assertions in application code, and inconsistent type-only imports.
- Use `@zplab/core/*` imports for shared package APIs rather than importing package internals or duplicating core logic in `src/`.
- For React changes, account for the React Compiler and hooks lint rules. Prefer existing hooks, stores, components, and adapters over new state abstractions.
- For Rust, follow `src-tauri/rustfmt.toml` (`tab_spaces = 2`) and preserve platform-specific `#[cfg(...)]` behavior.
- Do not alter license, attribution, coverage, lockfile, or generated output files unless the task or dependency change requires them.
- The worktree may contain unrelated uncommitted changes. Inspect the files you touch, avoid reverting or overwriting existing work, and make surgical diffs.

## ZPL and data safety

- Treat ZPL source, imported design JSON, datasets, printer profiles, credentials, and file paths as sensitive or stateful data.
- Preserve import/export guarantees: unchanged ZPL should remain byte-preserving where supported; make no changes that silently drop unsupported commands or alter field/source spans.
- Add or update round-trip, parser, generator, geometry, or preflight tests when changing ZPL behavior.
- Be deliberate around units and dot/mm/dpi conversions. Reuse existing geometry, unit, and printer-density helpers.
- Do not log credentials, API keys, database passwords, or printer data unnecessarily. Keep secrets in existing credential/keychain/browser-storage mechanisms.

## Validation

Choose the smallest relevant command, then escalate to the CI gate for cross-cutting changes.

- Frontend or shared package change: `pnpm test -- <test-file>` when Vitest supports the target, or `pnpm test` for the affected suite.
- TypeScript check: `pnpm typecheck:test`; full frontend build: `pnpm build`.
- Lint changed JavaScript/TypeScript code through `pnpm lint`; for a complete frontend gate run `pnpm lint`, `pnpm test`, and `pnpm build`.
- Browser behavior: `pnpm e2e` runs build plus Chromium Playwright tests.
- Rust change: in `src-tauri/`, run `cargo fmt --all --check`, `cargo clippy --all-targets --locked -- -D warnings`, and `cargo test --locked`.
- Dependency or lockfile change: `pnpm install --frozen-lockfile`, then the applicable license and attribution checks. Cargo changes require `cargo fetch --locked` and the relevant cargo/attribution checks.
- Generated repository checks: `pnpm licenses:check`, `pnpm attribution:check`, and `pnpm coverage:check` when their inputs change.

## Tests

- Put Vitest unit tests next to source in `src/**/*.test.{ts,tsx}` or `packages/*/src/**/*.test.{ts,tsx}`.
- Use existing test setup and local fixtures. Update tests for behavior changes rather than asserting implementation details.
- Use Playwright only for full browser flows that unit/component tests cannot cover.
- Rust tests should cover platform-independent logic with unit tests and preserve platform matrix coverage for native printer, USB, and credential code.
