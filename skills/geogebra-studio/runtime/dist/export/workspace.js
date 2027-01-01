"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.currentWorkspace = void 0;
exports.inWorkspace = inWorkspace;
exports.resolveWorkspaceFile = resolveWorkspaceFile;
const async_hooks_1 = require("async_hooks");
const promises_1 = require("fs/promises");
const path_1 = __importDefault(require("path"));
const context = new async_hooks_1.AsyncLocalStorage();
const currentWorkspace = () => context.getStore() || process.env['VSCODE_WORKSPACE_FOLDER'] || process.cwd();
exports.currentWorkspace = currentWorkspace;
async function workspaceRoot(workspace) {
    if (typeof workspace !== 'string' || !path_1.default.isAbsolute(workspace))
        throw new Error('workspace must be an absolute directory path');
    const root = await (0, promises_1.realpath)(workspace);
    if (!(await (0, promises_1.stat)(root)).isDirectory())
        throw new Error('workspace must be a directory');
    return root;
}
/** Keep the requested workspace scoped to one MCP call, including asynchronous exports. */
async function inWorkspace(workspace, operation) {
    if (workspace === undefined)
        return operation();
    return context.run(await workspaceRoot(workspace), operation);
}
/** Resolve an existing input file and reject any escape through `..` or symlinks. */
async function resolveWorkspaceFile(input, workspace) {
    if (typeof input !== 'string' || !input.trim())
        throw new Error('input path must be a nonempty string');
    const root = await workspaceRoot(workspace);
    const filename = await (0, promises_1.realpath)(path_1.default.resolve(root, input));
    if (!filename.startsWith(root + path_1.default.sep))
        throw new Error('input path is outside workspace');
    return filename;
}
//# sourceMappingURL=workspace.js.map