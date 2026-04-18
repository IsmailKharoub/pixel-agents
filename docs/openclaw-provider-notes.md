# OpenClaw provider kickoff notes

This repo now has a minimal `server/src/providers/hook/openclaw/` scaffold so the next integration pass can build against a real provider entry point without disturbing Claude Code behavior.

## Added now

- `openclawProvider` implementing the existing `HookProvider` interface
- a permissive first-pass event normalizer that accepts either snake_case or camelCase envelope fields
- a generic OpenClaw hook forwarder script at `server/src/providers/hook/openclaw/hooks/openclaw-hook.ts`
- a no-op installer surface (`areHooksInstalled/installHooks/uninstallHooks/copyHookScript`) for future OpenClaw-specific wiring
- registry exports in `server/src/providers/index.ts`

## Important current limitations

- Pixel Agents is **not** switched to use OpenClaw yet; Claude remains the active wired provider in the extension
- OpenClaw hook installation is intentionally stubbed, because the exact OpenClaw config/write path is not defined in this fork yet
- no transcript fallback or launch command is implemented for OpenClaw yet
- subagent/team semantics are placeholders only

## Recommended next steps

1. Decide the real OpenClaw event payload contract and installation path
2. Add bundling/copy support for `openclaw-hook.ts`
3. Introduce provider selection in the extension instead of hard-wiring `claudeProvider`
4. If OpenClaw is hooks-only, thread `providerId` through adoption and lifecycle paths so mixed-provider sessions are safe
5. Add tests around `normalizeHookEvent()` once the payload schema is fixed
