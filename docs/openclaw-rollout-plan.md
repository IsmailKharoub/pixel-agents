# Pixel Agents x OpenClaw test and rollout plan

## What exists today

- The repo already has a provider abstraction (`server/src/provider.ts`) and hook event routing that can handle both:
  - file-backed providers (`transcript_path` present), and
  - hooks-only providers (`transcript_path` absent)
- `src/fileWatcher.ts` already has a hooks-only adoption path for external sessions.
- The highest-risk coupling is still in the VS Code adapter layer:
  - `src/PixelAgentsViewProvider.ts` wires in `claudeProvider` directly
  - hook install/copy is Claude-specific today
  - `src/agentManager.ts` launches `claude --session-id ...` directly
  - `server/src/providers/index.ts` only exports Claude today
- Existing safety net:
  - root checks: `npm run check-types`, `npm run lint`, `npm run format:check`
  - webview tests: `npm run test:webview`
  - server tests: `npm run test:server`
  - built hook-script integration test: `server/__tests__/claude-hook.test.ts`
  - VS Code e2e spawn test: `npm run e2e`
  - CI already runs build before server tests and keeps e2e separate

## Safest validation order

### Stage 0, no Volt, no real OpenClaw writes
Goal: prove the provider compiles cleanly without touching live environments.

1. Add the OpenClaw provider behind local-only wiring.
2. Run:
   - `npm run check-types`
   - `npm run lint`
   - `npm run format:check`
   - `npm run build`
3. Do not point Pixel Agents at Volt yet.

### Stage 1, provider unit tests only
Goal: lock down event normalization and routing in isolation.

Add tests equivalent to the Claude provider suite for OpenClaw:

1. provider identity and capabilities
2. `normalizeHookEvent(...)` mapping for every OpenClaw event you rely on
3. hook installer / discovery behavior, if OpenClaw needs one
4. hook-script / event-forwarder tests using temp HOME/config
5. `HookEventHandler` tests for:
   - external session adoption
   - waiting / turn-end
   - permission prompts
   - hooks-only sessions if OpenClaw has no JSONL
   - transcript-backed sessions if it does

Recommendation: get this green before any manual UI testing.

### Stage 2, isolated manual integration
Goal: validate end-to-end behavior on a developer machine, still isolated from Volt.

Use an isolated environment:

- separate test workspace
- separate OpenClaw account/project if possible
- isolated HOME/config directory if the provider reads global config
- `Watch All Sessions` OFF

Validate:

1. Pixel Agents server starts
2. OpenClaw events reach `/api/hooks/<provider>`
3. external session is adopted correctly
4. agent transitions: active, waiting, permission, done
5. repeated sessions do not create duplicates
6. session clear/resume behavior
7. extension startup with no active OpenClaw sessions

### Stage 3, transcript/path fallback checks
Goal: make sure mixed-mode behavior is safe.

If OpenClaw provides transcripts/files, verify:

1. hook + transcript data do not double-create tools
2. missing transcript file does not break hooks-only handling
3. stale external sessions are cleaned up correctly
4. multi-workspace filtering still works when `Watch All Sessions` is OFF

If OpenClaw is hooks-only, explicitly test the hooks-only branch in `adoptExternalSessionFromHook()`.

### Stage 4, limited dogfood before Volt
Goal: validate real operator workflows with small blast radius.

1. one maintainer
2. one non-critical OpenClaw environment
3. short session window
4. no `Watch All Sessions` initially
5. capture failures from Debug View + console logs

Success criteria:

- no duplicate agents
- no stuck waiting state after normal turns
- no unexpected adoption of unrelated sessions
- no Claude regression in the same build

### Stage 5, Volt canary
Goal: first real Volt validation, last step only.

1. enable for a single Volt user or a single sandboxed Volt workspace
2. keep Claude as the default/known-good path
3. keep OpenClaw provider selectable, not globally forced
4. monitor for:
   - unexpected external-session adoption
   - permission prompt misrouting
   - teammate/subagent confusion
   - performance issues from high event volume
5. have a one-step rollback: disable OpenClaw provider wiring and fall back to Claude-only behavior

## Recommended rollout guardrails

- Keep provider selection explicit until after Volt canary passes.
- Do not enable `Watch All Sessions` by default for the first rollout.
- Ship OpenClaw support without changing Claude launch behavior first.
- Treat `src/PixelAgentsViewProvider.ts` and `src/agentManager.ts` as the main regression-risk files.
- Prefer additive tests before adapter refactors.

## Practical recommendation

The safest sequence is:

1. provider + unit tests
2. isolated local manual test
3. mixed-mode fallback test
4. small dogfood
5. Volt canary
6. wider rollout only after Claude regression check passes again
