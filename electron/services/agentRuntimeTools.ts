import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

export interface AgentCommandResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  blockedDestructive?: boolean;
}

export interface AgentPatchInput {
  filePath: string;
  content: string;
}

interface PatchSnapshot {
  cwd: string;
  createdAt: string;
  files: Array<{ absPath: string; existed: boolean; previousContent: string }>;
}

const patchSnapshots = new Map<string, PatchSnapshot>();

const DESTRUCTIVE_PATTERNS = [
  /\brm\s+-rf\b/i,
  /\bdel\s+\/[sqf]/i,
  /\brmdir\s+\/s/i,
  /\bgit\s+reset\s+--hard\b/i,
  /\bgit\s+push\s+.*--force\b/i,
  /\bformat\s+[a-z]:/i,
  /\bshutdown\b/i,
  /\bRemove-Item\b.*-Recurse/i,
];

export function isDestructiveShellCommand(command: string): boolean {
  const trimmed = command.trim();
  return DESTRUCTIVE_PATTERNS.some((re) => re.test(trimmed));
}

function resolveSafeProjectPath(cwd: string, relPath: string): string {
  const base = path.resolve(cwd);
  const target = path.resolve(base, relPath);
  if (!target.startsWith(base)) {
    throw new Error(`Path escapes project directory: ${relPath}`);
  }
  return target;
}

export async function runAgentTerminalCommand(
  command: string,
  cwd: string,
  confirmedDestructive = false
): Promise<AgentCommandResult> {
  const start = Date.now();
  if (isDestructiveShellCommand(command) && !confirmedDestructive) {
    return {
      success: false,
      exitCode: -1,
      stdout: '',
      stderr: 'Destructive command blocked by Safety Guardrail. User confirmation is required.',
      durationMs: 0,
      blockedDestructive: true,
    };
  }

  const workingDir = cwd && fs.existsSync(cwd) ? cwd : process.cwd();
  return new Promise((resolve) => {
    const child = spawn(command, {
      cwd: workingDir,
      shell: true,
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {}
      resolve({
        success: false,
        exitCode: -1,
        stdout: stdout.slice(-8000),
        stderr: (stderr + '\nCommand timed out after 45s.').slice(-8000),
        durationMs: Date.now() - start,
      });
    }, 45000);

    child.stdout?.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr?.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        success: false,
        exitCode: 1,
        stdout: stdout.slice(-8000),
        stderr: err.message,
        durationMs: Date.now() - start,
      });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const exitCode = typeof code === 'number' ? code : 1;
      resolve({
        success: exitCode === 0,
        exitCode,
        stdout: stdout.slice(-8000),
        stderr: stderr.slice(-8000),
        durationMs: Date.now() - start,
      });
    });
  });
}

export function readAgentProjectContextFiles(
  cwd: string,
  relativePaths: string[] = ['package.json', 'tsconfig.json']
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cwd || !fs.existsSync(cwd)) return result;

  for (const rel of relativePaths.slice(0, 8)) {
    try {
      const abs = resolveSafeProjectPath(cwd, rel);
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
        result[rel] = fs.readFileSync(abs, 'utf-8').slice(0, 12000);
      }
    } catch {
      // Skip invalid or escaped paths
    }
  }
  return result;
}

export function applyAgentProjectPatches(
  cwd: string,
  patches: AgentPatchInput[]
): { success: boolean; snapshotId: string; modifiedFiles: string[]; error?: string } {
  if (!cwd || !fs.existsSync(cwd)) {
    return { success: false, snapshotId: '', modifiedFiles: [], error: 'Invalid project directory.' };
  }

  const snapshotId = `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const snapshot: PatchSnapshot = {
    cwd,
    createdAt: new Date().toISOString(),
    files: [],
  };

  try {
    const resolved = patches.map((p) => ({
      relPath: p.filePath,
      absPath: resolveSafeProjectPath(cwd, p.filePath),
      content: p.content,
    }));

    for (const item of resolved) {
      const existed = fs.existsSync(item.absPath);
      const previousContent = existed ? fs.readFileSync(item.absPath, 'utf-8') : '';
      snapshot.files.push({ absPath: item.absPath, existed, previousContent });
    }

    for (const item of resolved) {
      const dir = path.dirname(item.absPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(item.absPath, item.content, 'utf-8');
    }

    patchSnapshots.set(snapshotId, snapshot);
    return {
      success: true,
      snapshotId,
      modifiedFiles: resolved.map((r) => r.relPath),
    };
  } catch (err: any) {
    return {
      success: false,
      snapshotId: '',
      modifiedFiles: [],
      error: err?.message || 'Failed to apply patches.',
    };
  }
}

export function rollbackAgentProjectPatches(snapshotId: string): { success: boolean; restoredCount: number } {
  const snap = patchSnapshots.get(snapshotId);
  if (!snap) return { success: false, restoredCount: 0 };

  let restored = 0;
  for (const file of snap.files) {
    if (file.existed) {
      fs.writeFileSync(file.absPath, file.previousContent, 'utf-8');
    } else if (fs.existsSync(file.absPath)) {
      fs.unlinkSync(file.absPath);
    }
    restored++;
  }
  patchSnapshots.delete(snapshotId);
  return { success: true, restoredCount: restored };
}
