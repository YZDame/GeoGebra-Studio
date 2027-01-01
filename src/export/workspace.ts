import { AsyncLocalStorage } from 'async_hooks';
import { realpath, stat } from 'fs/promises';
import path from 'path';

const context=new AsyncLocalStorage<string>();
export const currentWorkspace=()=>context.getStore()||process.env['VSCODE_WORKSPACE_FOLDER']||process.cwd();

async function workspaceRoot(workspace:unknown):Promise<string>{
  if(typeof workspace!=='string'||!path.isAbsolute(workspace))throw new Error('workspace must be an absolute directory path');
  const root=await realpath(workspace);
  if(!(await stat(root)).isDirectory())throw new Error('workspace must be a directory');
  return root;
}

/** Keep the requested workspace scoped to one MCP call, including asynchronous exports. */
export async function inWorkspace<T>(workspace:unknown,operation:()=>Promise<T>):Promise<T>{
  if(workspace===undefined)return operation();
  return context.run(await workspaceRoot(workspace),operation);
}

/** Resolve an existing input file and reject any escape through `..` or symlinks. */
export async function resolveWorkspaceFile(input:unknown,workspace:unknown):Promise<string>{
  if(typeof input!=='string'||!input.trim())throw new Error('input path must be a nonempty string');
  const root=await workspaceRoot(workspace);
  const filename=await realpath(path.resolve(root,input));
  if(!filename.startsWith(root+path.sep))throw new Error('input path is outside workspace');
  return filename;
}
