import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { HOOK_SCRIPTS_DIR } from '../../../constants.js';
import { OPENCLAW_HOOK_SCRIPT_NAME } from './constants.js';

/**
 * OpenClaw hook installation is not implemented yet.
 *
 * We keep the installer surface now so the main integration work can plug in a
 * real OpenClaw config writer without changing the provider interface again.
 */
export function areHooksInstalled(): boolean {
  return false;
}

export function installHooks(): void {
  console.log('[Pixel Agents] OpenClaw hook install is not implemented yet');
}

export function uninstallHooks(): void {
  console.log('[Pixel Agents] OpenClaw hook uninstall is not implemented yet');
}

export function copyHookScript(extensionPath: string): void {
  const src = path.join(extensionPath, 'dist', 'hooks', OPENCLAW_HOOK_SCRIPT_NAME);
  const dst = path.join(os.homedir(), HOOK_SCRIPTS_DIR, OPENCLAW_HOOK_SCRIPT_NAME);
  const dstDir = path.dirname(dst);

  try {
    if (!fs.existsSync(dstDir)) {
      fs.mkdirSync(dstDir, { recursive: true, mode: 0o700 });
    }
    if (!fs.existsSync(src)) {
      console.warn(`[Pixel Agents] OpenClaw hook script not found at ${src}`);
      return;
    }
    fs.copyFileSync(src, dst);
    fs.chmodSync(dst, 0o700);
    console.log(`[Pixel Agents] OpenClaw hook script installed at ${dst}`);
  } catch (e) {
    console.error(`[Pixel Agents] Failed to copy OpenClaw hook script: ${e}`);
  }
}
