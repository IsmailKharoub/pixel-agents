import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type { AgentEvent, HookProvider } from '../../../provider.js';
import {
  areHooksInstalled as installerAreHooksInstalled,
  copyHookScript,
  installHooks as installerInstallHooks,
  uninstallHooks as installerUninstallHooks,
} from './openclawHookInstaller.js';

function basename(value: unknown): string {
  return typeof value === 'string' ? path.basename(value) : '';
}

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, maxLength)}\u2026` : value;
}

function readEventName(raw: Record<string, unknown>): string | null {
  if (typeof raw.hook_event_name === 'string') return raw.hook_event_name;
  if (typeof raw.event === 'string') return raw.event;
  if (typeof raw.type === 'string') return raw.type;
  return null;
}

function readSessionId(raw: Record<string, unknown>): string | null {
  if (typeof raw.session_id === 'string') return raw.session_id;
  if (typeof raw.sessionId === 'string') return raw.sessionId;
  return null;
}

function readToolInput(raw: Record<string, unknown>): Record<string, unknown> {
  const toolInput = raw.tool_input ?? raw.toolInput ?? raw.input;
  return typeof toolInput === 'object' && toolInput !== null
    ? (toolInput as Record<string, unknown>)
    : {};
}

/**
 * Minimal first-pass tool status formatter for OpenClaw-originated tool events.
 *
 * This intentionally accepts a few common field names because the exact OpenClaw
 * payload contract is still in flux.
 */
export function formatToolStatus(toolName: string, input?: unknown): string {
  const inp = (input ?? {}) as Record<string, unknown>;
  const command = typeof inp.command === 'string' ? inp.command : '';
  const query = typeof inp.query === 'string' ? inp.query : '';
  const url = typeof inp.url === 'string' ? inp.url : '';

  switch (toolName) {
    case 'read':
    case 'Read':
      return `Reading ${basename(inp.path ?? inp.file_path ?? inp.filePath)}`;
    case 'edit':
    case 'Edit':
      return `Editing ${basename(inp.path ?? inp.file_path ?? inp.filePath)}`;
    case 'write':
    case 'Write':
      return `Writing ${basename(inp.path ?? inp.file_path ?? inp.filePath)}`;
    case 'exec':
    case 'Bash':
      return command ? `Running: ${truncate(command, 60)}` : 'Running command';
    case 'web_fetch':
    case 'WebFetch':
      return url ? `Fetching ${truncate(url, 60)}` : 'Fetching web content';
    case 'memory_search':
      return query ? `Searching memory: ${truncate(query, 40)}` : 'Searching memory';
    case 'update_plan':
      return 'Updating plan';
    case 'sessions_yield':
      return 'Waiting for background work';
    case 'sessions_spawn': {
      const label = typeof inp.label === 'string' ? inp.label : '';
      const task = typeof inp.task === 'string' ? inp.task : '';
      if (label) return `Spawning worker: ${truncate(label, 40)}`;
      if (task) return `Spawning worker: ${truncate(task, 40)}`;
      return 'Spawning worker';
    }
    case 'subagents': {
      const action = typeof inp.action === 'string' ? inp.action : '';
      switch (action) {
        case 'list':
          return 'Checking workers';
        case 'kill':
          return 'Stopping worker';
        case 'steer':
          return 'Steering worker';
        default:
          return 'Managing workers';
      }
    }
    default:
      return `Using ${toolName}`;
  }
}

function normalizeHookEvent(
  raw: Record<string, unknown>,
): { sessionId: string; event: AgentEvent } | null {
  const eventName = readEventName(raw);
  const sessionId = readSessionId(raw);
  if (!eventName || !sessionId) return null;

  const toolName =
    typeof raw.tool_name === 'string'
      ? raw.tool_name
      : typeof raw.toolName === 'string'
        ? raw.toolName
        : '';
  const toolId =
    typeof raw.tool_id === 'string'
      ? raw.tool_id
      : typeof raw.toolId === 'string'
        ? raw.toolId
        : `openclaw-${Date.now()}`;
  const toolInput = readToolInput(raw);

  switch (eventName) {
    case 'PreToolUse':
    case 'toolStart':
      return {
        sessionId,
        event: {
          kind: 'toolStart',
          toolId,
          toolName,
          input: toolInput,
        },
      };

    case 'PostToolUse':
    case 'PostToolUseFailure':
    case 'toolEnd':
      return { sessionId, event: { kind: 'toolEnd', toolId } };

    case 'Stop':
    case 'turnEnd':
      return { sessionId, event: { kind: 'turnEnd' } };

    case 'UserPromptSubmit':
    case 'userTurn':
      return { sessionId, event: { kind: 'userTurn' } };

    case 'PermissionRequest':
    case 'permissionRequest':
      return { sessionId, event: { kind: 'permissionRequest' } };

    case 'SessionStart':
    case 'sessionStart':
      return {
        sessionId,
        event: {
          kind: 'sessionStart',
          source:
            typeof raw.source === 'string'
              ? raw.source
              : typeof raw.origin === 'string'
                ? raw.origin
                : undefined,
        },
      };

    case 'SessionEnd':
    case 'sessionEnd':
      return {
        sessionId,
        event: {
          kind: 'sessionEnd',
          reason: typeof raw.reason === 'string' ? raw.reason : undefined,
        },
      };

    default:
      return null;
  }
}

function getSessionDirs(_workspacePath: string): string[] {
  const agentsRoot = path.join(os.homedir(), '.openclaw', 'agents');

  try {
    if (!fs.existsSync(agentsRoot)) {
      return [path.join(agentsRoot, 'main', 'sessions')];
    }

    const sessionDirs = fs
      .readdirSync(agentsRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(agentsRoot, entry.name, 'sessions'))
      .filter((dir) => fs.existsSync(dir));

    if (sessionDirs.length > 0) return sessionDirs;
  } catch {
    // Ignore discovery errors and fall back to the default path below.
  }

  return [path.join(agentsRoot, 'main', 'sessions')];
}

function buildLaunchCommand(
  sessionId: string,
  cwd: string,
): { command: string; args: string[]; env?: Record<string, string> } {
  return {
    command: 'openclaw',
    args: ['tui', '--session', sessionId],
    env: { PWD: cwd },
  };
}

function installHooks(_serverUrl: string, _authToken: string): Promise<void> {
  installerInstallHooks();
  return Promise.resolve();
}

function uninstallHooks(): Promise<void> {
  installerUninstallHooks();
  return Promise.resolve();
}

function areHooksInstalled(): Promise<boolean> {
  return Promise.resolve(installerAreHooksInstalled());
}

export const openclawProvider: HookProvider = {
  kind: 'hook',
  id: 'openclaw',
  displayName: 'OpenClaw',

  normalizeHookEvent,

  installHooks,
  uninstallHooks,
  areHooksInstalled,

  formatToolStatus,
  permissionExemptTools: new Set(['update_plan', 'sessions_yield']),
  subagentToolNames: new Set(['sessions_spawn']),

  getSessionDirs,
  sessionFilePattern: '*.jsonl',
  buildLaunchCommand,
};

export { copyHookScript as copyOpenClawHookScript };
