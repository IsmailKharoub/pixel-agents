/**
 * Provider registry: re-exports all bundled providers.
 *
 * Adding a new CLI provider:
 *   1. Create `server/src/providers/hook/<cli>/<cli>.ts` implementing HookProvider.
 *      (File-based and stream-based provider types will land when the first such
 *       provider ships.)
 *   2. Add an export line below.
 *
 * The adapter (VS Code extension, standalone CLI, etc.) imports from here rather
 * than reaching into each provider directory directly.
 */

import type { HookProvider } from '../provider.js';
import { claudeProvider } from './hook/claude/claude.js';
import { copyHookScript as copyClaudeHookScript } from './hook/claude/claudeHookInstaller.js';
import { openclawProvider } from './hook/openclaw/openclaw.js';
import { copyHookScript as copyOpenClawHookScript } from './hook/openclaw/openclawHookInstaller.js';

export { claudeProvider, openclawProvider, copyClaudeHookScript, copyOpenClawHookScript };

export type HookProviderId = 'claude' | 'openclaw';

type HookScriptCopier = (extensionPath: string) => void;

const hookProviders: Record<HookProviderId, HookProvider> = {
  claude: claudeProvider,
  openclaw: openclawProvider,
};

const hookScriptCopiers: Record<HookProviderId, HookScriptCopier> = {
  claude: copyClaudeHookScript,
  openclaw: copyOpenClawHookScript,
};

export function getHookProvider(providerId: string | undefined): HookProvider {
  if (providerId === 'openclaw') return hookProviders.openclaw;
  return hookProviders.claude;
}

export function getHookScriptCopier(providerId: string | undefined): HookScriptCopier {
  if (providerId === 'openclaw') return hookScriptCopiers.openclaw;
  return hookScriptCopiers.claude;
}
