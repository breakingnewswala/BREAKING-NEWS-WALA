import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_ENV_PATH = path.resolve(__dirname, '../../.env');

let loadedOnce = false;

/**
 * Loads key=value pairs from project root .env into process.env when not already set.
 * Skipped automatically in NODE_ENV=test to keep automated tests deterministic.
 */
export function loadProjectEnv(force = false) {
  if (loadedOnce && !force) return;
  loadedOnce = true;
  if (process.env.NODE_ENV === 'test') return;

  try {
    if (!fs.existsSync(ROOT_ENV_PATH)) return;
    const raw = fs.readFileSync(ROOT_ENV_PATH, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && (!process.env[key] || !String(process.env[key]).trim()) && val) {
        process.env[key] = val;
      }
    }
  } catch {
    // Non-fatal if .env is unreadable
  }
}

loadProjectEnv();
