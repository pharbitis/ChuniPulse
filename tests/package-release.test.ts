import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function extractStartBat(): string {
  const scriptPath = path.resolve(process.cwd(), 'scripts', 'package-release.mjs');
  const source = fs.readFileSync(scriptPath, 'utf-8');
  const match = source.match(/const START_BAT = `([\s\S]*?)`;/);
  if (!match) {
    throw new Error('Could not locate START_BAT template literal in scripts/package-release.mjs');
  }
  return match[1].replace(/\\\\/g, '\\').replace(/\r?\n/g, '\r\n');
}

describe('Windows release launcher (双击启动.bat)', () => {
  it('avoids nested parenthesized blocks and executes cleanly under CP 936 and CP 65001 in Chinese+parentheses paths', () => {
    const batContent = extractStartBat();
    // Guard against unescaped parentheses inside batch echo lines or block syntax
    expect(batContent).not.toMatch(/if\s+.*\([\s\S]*echo[^\r\n]*\)/i);

    if (process.platform !== 'win32') return;

    const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chunipulse-bat-test-'));
    const trickyDir = path.join(baseDir, '测试目录 (1)', 'ChuniPulse-Windows-免环境版');
    fs.mkdirSync(trickyDir, { recursive: true });

    try {
      const batPath = path.join(trickyDir, '双击启动.bat');
      const stubServerPath = path.join(trickyDir, 'server.cjs');
      fs.writeFileSync(batPath, batContent, 'utf-8');
      fs.writeFileSync(
        stubServerPath,
        'console.log("STUB_SERVER_LAUNCHED:" + process.env.AUTO_OPEN); process.exit(0);\n',
        'utf-8'
      );

      for (const cp of [936, 65001]) {
        const output = execSync(`chcp ${cp} >nul & "${batPath}" < NUL`, {
          cwd: trickyDir,
          shell: 'cmd.exe',
          env: { ...process.env, AUTO_OPEN: '0' },
          encoding: 'utf-8',
          timeout: 10000,
        });
        expect(output).toContain('STUB_SERVER_LAUNCHED:0');
      }

      // Also verify portable runtime\node.exe branch works cleanly when present
      const runtimeDir = path.join(trickyDir, 'runtime');
      fs.mkdirSync(runtimeDir, { recursive: true });
      fs.copyFileSync(process.execPath, path.join(runtimeDir, 'node.exe'));
      const portableOutput = execSync(`chcp 936 >nul & "${batPath}" < NUL`, {
        cwd: trickyDir,
        shell: 'cmd.exe',
        env: { ...process.env, AUTO_OPEN: '0' },
        encoding: 'utf-8',
        timeout: 10000,
      });
      expect(portableOutput).toContain('STUB_SERVER_LAUNCHED:0');
    } finally {
      fs.rmSync(baseDir, { recursive: true, force: true });
    }
  });
});
