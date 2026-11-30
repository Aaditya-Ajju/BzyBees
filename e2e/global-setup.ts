import { execFileSync } from 'node:child_process';
import path from 'node:path';

export default function globalSetup(): void {
  execFileSync(process.execPath, [path.resolve(process.cwd(), 'e2e/seed.mjs'), 'setup'], {
    stdio: 'inherit',
  });
}
