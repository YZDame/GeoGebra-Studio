export declare const currentWorkspace: () => string;
/** Keep the requested workspace scoped to one MCP call, including asynchronous exports. */
export declare function inWorkspace<T>(workspace: unknown, operation: () => Promise<T>): Promise<T>;
/** Resolve an existing input file and reject any escape through `..` or symlinks. */
export declare function resolveWorkspaceFile(input: unknown, workspace: unknown): Promise<string>;
//# sourceMappingURL=workspace.d.ts.map