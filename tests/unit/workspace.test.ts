import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { resolveWorkspaceFile } from '../../src/export/workspace';

describe('workspace input confinement', () => {
  let root: string;
  let workspace: string;

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-workspace-'));
    workspace = path.join(root, 'workspace');
    await fs.mkdir(workspace);
    await fs.writeFile(path.join(workspace, 'figure.xml'), '<geogebra/>');
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  test('accepts relative and absolute files inside the workspace', async () => {
    const expected = await fs.realpath(path.join(workspace, 'figure.xml'));
    await expect(resolveWorkspaceFile('figure.xml', workspace)).resolves.toBe(expected);
    await expect(resolveWorkspaceFile(expected, workspace)).resolves.toBe(expected);
  });

  test('rejects traversal, symlink escapes and non-file inputs', async () => {
    await fs.writeFile(path.join(root, 'outside.xml'), '<geogebra/>');
    await fs.symlink(path.join(root, 'outside.xml'), path.join(workspace, 'escape.xml'));
    for (const input of ['../outside.xml', 'escape.xml', '', '  ', '.']) {
      await expect(resolveWorkspaceFile(input, workspace)).rejects.toThrow();
    }
  });

  test('validates the workspace path', async () => {
    await expect(resolveWorkspaceFile('figure.xml', 'relative')).rejects.toThrow('absolute directory');
    await expect(resolveWorkspaceFile('figure.xml', path.join(root, 'outside.xml'))).rejects.toThrow('directory');
  });
});
