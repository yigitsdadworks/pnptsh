import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  isRegisteredUiAction,
  UI_ACTION_RPC_REGISTRY,
  getHospitalityInteractiveClientScript,
} from '@panoptesh/ui';

describe('Batch A5: 100% Registered UI Action Coverage & Zero Silent Section 12 Fallback', () => {
  it('registers every data-action attribute across all screens in apps/web-enterprise/src/screens/', () => {
    const screensDir = path.resolve(import.meta.dirname, '../screens');
    const files = fs
      .readdirSync(screensDir)
      .filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'));

    expect(files.length).toBeGreaterThan(0);

    const discoveredActions = new Set<string>();
    const unregistered: string[] = [];

    for (const file of files) {
      const src = fs.readFileSync(path.join(screensDir, file), 'utf8');
      const matches = src.matchAll(/data-action="([^"]+)"/g);
      for (const m of matches) {
        const action = m[1];
        if (!action) continue;
        discoveredActions.add(action);
        if (!isRegisteredUiAction(action)) {
          unregistered.push(`${file}: ${action}`);
        }
      }
    }

    expect(discoveredActions.size).toBeGreaterThanOrEqual(100);
    expect(unregistered).toEqual([]);
  });

  it('embeds UI_ACTION_RPC_REGISTRY and fail-closed UNREGISTERED_UI_ACTION guard in client runtime script', () => {
    const script = getHospitalityInteractiveClientScript('web-enterprise');
    expect(script).toContain('UNREGISTERED_UI_ACTION');
    expect(script).toContain('REGISTERED_UI_ACTIONS');
    expect(script).not.toContain('Universal Fallback for any [data-has-onclick');
    expect(Object.keys(UI_ACTION_RPC_REGISTRY).length).toBeGreaterThanOrEqual(100);
  });
});
