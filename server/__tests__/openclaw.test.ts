import { describe, expect, it } from 'vitest';

import { openclawProvider } from '../src/providers/hook/openclaw/openclaw.js';

describe('openclawProvider', () => {
  describe('identity', () => {
    it('has kind "hook"', () => {
      expect(openclawProvider.kind).toBe('hook');
    });

    it('has id "openclaw"', () => {
      expect(openclawProvider.id).toBe('openclaw');
    });
  });

  describe('normalizeHookEvent', () => {
    it('accepts snake_case tool start payloads', () => {
      const result = openclawProvider.normalizeHookEvent({
        hook_event_name: 'PreToolUse',
        session_id: 'sess-1',
        tool_name: 'read',
        tool_input: { path: '/tmp/demo.txt' },
      });

      expect(result?.sessionId).toBe('sess-1');
      expect(result?.event.kind).toBe('toolStart');
      if (result?.event.kind === 'toolStart') {
        expect(result.event.toolName).toBe('read');
        expect(result.event.input).toEqual({ path: '/tmp/demo.txt' });
      }
    });

    it('accepts camelCase session lifecycle payloads', () => {
      const result = openclawProvider.normalizeHookEvent({
        event: 'sessionStart',
        sessionId: 'sess-2',
        origin: 'resume',
      });

      expect(result?.sessionId).toBe('sess-2');
      expect(result?.event.kind).toBe('sessionStart');
      if (result?.event.kind === 'sessionStart') {
        expect(result.event.source).toBe('resume');
      }
    });

    it('accepts explicit toolEnd payloads', () => {
      const result = openclawProvider.normalizeHookEvent({
        type: 'toolEnd',
        sessionId: 'sess-3',
        toolId: 'tool-123',
      });

      expect(result?.event.kind).toBe('toolEnd');
      if (result?.event.kind === 'toolEnd') {
        expect(result.event.toolId).toBe('tool-123');
      }
    });

    it('returns null without session identity', () => {
      expect(
        openclawProvider.normalizeHookEvent({
          hook_event_name: 'PreToolUse',
        }),
      ).toBeNull();
    });
  });

  describe('launch', () => {
    it('builds an OpenClaw TUI launch command', () => {
      const command = openclawProvider.buildLaunchCommand?.('sess-9', '/tmp/demo');

      expect(command).toEqual({
        command: 'openclaw',
        args: ['tui', '--session', 'sess-9'],
        env: { PWD: '/tmp/demo' },
      });
    });

    it('provides transcript-backed session directories', () => {
      const dirs = openclawProvider.getSessionDirs?.('/tmp/demo') ?? [];

      expect(dirs.length).toBeGreaterThan(0);
      expect(dirs.every((dir) => dir.endsWith('/sessions'))).toBe(true);
    });
  });

  describe('formatToolStatus', () => {
    it('formats common OpenClaw tools', () => {
      expect(openclawProvider.formatToolStatus('read', { path: '/tmp/demo.txt' })).toBe(
        'Reading demo.txt',
      );
      expect(openclawProvider.formatToolStatus('exec', { command: 'npm test' })).toBe(
        'Running: npm test',
      );
    });

    it('formats worker spawn and control tools', () => {
      expect(
        openclawProvider.formatToolStatus('sessions_spawn', { label: 'pixel-agents-kha-96' }),
      ).toBe('Spawning worker: pixel-agents-kha-96');
      expect(openclawProvider.formatToolStatus('subagents', { action: 'kill' })).toBe(
        'Stopping worker',
      );
    });
  });
});
