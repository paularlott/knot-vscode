import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { spawn, spawnSync } from 'child_process';
import type { CreateSpaceResponse, CustomFieldDef, CustomFieldValue, PortForwardRequest, SpaceRequest, StackDefinitionInfo, StackDefSpace, Template } from './api/types';
import { hostLabel, wildcardHost } from './hostLabel';
import { describeError, defaultInsecure } from './session';
import type { ConnectedServer, ServerConfig, ServerStore } from './serverStore';
import { serverLabel } from './serverStore';
import { PoolItem, SpaceItem, SpacesTreeProvider, StackItem } from './provider/spacesTreeProvider';
import { createKnotTerminal } from './terminal/knotTerminal';
import { createKnotLogsTerminal } from './terminal/spaceLogsTerminal';
import { upsertKnotHost, removeKnotHost, removeKnotAliasBlock, aliasForServer, listKnotHostSpaces } from './ssh';
import { ProjectFolders, normalizeProjectFolder, resolveProjectFolder } from './projectFolders';

export interface CommandContext {
    store: ServerStore;
    tree: SpacesTreeProvider;
    reload: () => Promise<void>;
    reloadServer: (id: string) => Promise<void>;
    ensureConnected: (id: string) => Promise<ConnectedServer | undefined>;
    projectFolders: ProjectFolders;
}

function defaultShell(): string {
    return vscode.workspace.getConfiguration('knot').get<string>('terminalShell', '') || 'bash';
}

export function registerCommands(ctx: CommandContext): vscode.Disposable[] {
    return [
        vscode.commands.registerCommand('knot.addServer', () => cmdAddServer(ctx)),
        vscode.commands.registerCommand('knot.editServer', (node?: { serverId?: string }) =>
            cmdEditServer(ctx, node?.serverId),
        ),
        vscode.commands.registerCommand('knot.removeServer', (node?: { serverId?: string }) =>
            cmdRemoveServer(ctx, node?.serverId),
        ),
        vscode.commands.registerCommand('knot.refresh', () => ctx.reload()),
        vscode.commands.registerCommand('knot.createSpace', (node?: { serverId?: string }) =>
            cmdCreateSpace(ctx, node?.serverId),
        ),
        vscode.commands.registerCommand('knot.deleteSpace', (item?: SpaceItem) => cmdDeleteSpace(ctx, item)),
        vscode.commands.registerCommand('knot.startSpace', (item?: SpaceItem) => cmdLifecycle(ctx, item, 'start')),
        vscode.commands.registerCommand('knot.stopSpace', (item?: SpaceItem) => cmdLifecycle(ctx, item, 'stop')),
        vscode.commands.registerCommand('knot.restartSpace', (item?: SpaceItem) => cmdLifecycle(ctx, item, 'restart')),
        vscode.commands.registerCommand('knot.startStack', (item?: StackItem) => cmdStackLifecycle(ctx, item, 'start')),
        vscode.commands.registerCommand('knot.stopStack', (item?: StackItem) => cmdStackLifecycle(ctx, item, 'stop')),
        vscode.commands.registerCommand('knot.restartStack', (item?: StackItem) => cmdStackLifecycle(ctx, item, 'restart')),
        vscode.commands.registerCommand('knot.createStack', (node?: { serverId?: string }) => cmdCreateStack(ctx, node?.serverId)),
        vscode.commands.registerCommand('knot.createPool', (node?: { serverId?: string }) => cmdCreatePool(ctx, node?.serverId)),
        vscode.commands.registerCommand('knot.deleteStack', (item?: StackItem) => cmdDeleteStack(ctx, item)),
        vscode.commands.registerCommand('knot.startPool', (item?: PoolItem) => cmdPoolLifecycle(ctx, item, 'start')),
        vscode.commands.registerCommand('knot.stopPool', (item?: PoolItem) => cmdPoolLifecycle(ctx, item, 'stop')),
        vscode.commands.registerCommand('knot.setPoolSize', (item?: PoolItem) => cmdSetPoolSize(ctx, item)),
        vscode.commands.registerCommand('knot.deletePool', (item?: PoolItem) => cmdDeletePool(ctx, item)),
        vscode.commands.registerCommand('knot.openTerminal', (item?: SpaceItem) => cmdOpenTerminal(ctx, item)),
        vscode.commands.registerCommand('knot.viewLogs', (item?: SpaceItem) => cmdViewLogs(ctx, item)),
        vscode.commands.registerCommand('knot.runCommand', (item?: SpaceItem) => cmdRunCommand(ctx, item)),
        vscode.commands.registerCommand('knot.openCodeServer', (item?: SpaceItem) => cmdOpenUrl(ctx, item, 'code-server')),
        vscode.commands.registerCommand('knot.openInBrowser', (item?: SpaceItem) => cmdOpenUrl(ctx, item, 'spaces')),
        vscode.commands.registerCommand('knot.openInVscode', (item?: SpaceItem) => cmdOpenInVscode(ctx, item)),
        vscode.commands.registerCommand('knot.setProjectFolder', (item?: SpaceItem) => cmdSetProjectFolder(ctx, item)),
        vscode.commands.registerCommand('knot.openWebPort', (url?: string) => {
            if (url) {
                void vscode.env.openExternal(vscode.Uri.parse(url));
            }
        }),
    ];
}

// ---------------------------------------------------------------------------
// Server management
// ---------------------------------------------------------------------------

async function cmdAddServer(ctx: CommandContext): Promise<void> {
    const input = await promptServer(undefined);
    if (!input) {
        return;
    }
    const server = await ctx.store.add(input);
    // Connecting validates the token; report failure but keep the server so it can be edited.
    const conn = await ctx.ensureConnected(server.id);
    if (conn) {
        vscode.window.showInformationMessage(`Knot: connected to "${serverLabel(server)}" as ${conn.user.username}.`);
    } else {
        vscode.window.showWarningMessage(
            `Knot: saved "${serverLabel(server)}" but could not connect. Edit it to fix the address or token.`,
        );
    }
}

async function cmdEditServer(ctx: CommandContext, serverId?: string): Promise<void> {
    const server = await resolveServer(ctx, serverId);
    if (!server) {
        return;
    }
    const input = await promptServer(server);
    if (!input) {
        return;
    }
    await ctx.store.update(server.id, input);
    // Re-write any existing SSH hosts for this server so Remote-SSH reconnects
    // and history entries pick up the new address / token / TLS instead of the
    // stale values baked into ~/.ssh/config at open time.
    try {
        await refreshServerSshHosts(ctx, server.id);
    } catch {
        // best-effort: SSH cleanup must not block a successful edit
    }
    const conn = await ctx.ensureConnected(server.id);
    if (conn) {
        vscode.window.showInformationMessage(`Knot: updated "${serverLabel(server)}".`);
    } else {
        vscode.window.showWarningMessage(`Knot: updated "${serverLabel(server)}" but connection failed.`);
    }
}

async function cmdRemoveServer(ctx: CommandContext, serverId?: string): Promise<void> {
    const server = await resolveServer(ctx, serverId);
    if (!server) {
        return;
    }
    const confirm = await vscode.window.showWarningMessage(
        `Remove server "${serverLabel(server)}"?`,
        { modal: true },
        'Remove',
    );
    if (confirm !== 'Remove') {
        return;
    }
    await ctx.store.remove(server.id);
    await ctx.projectFolders.clearServer(server.id);
    try {
        removeKnotAliasBlock(aliasForServer(server.id));
    } catch {
        // best-effort: config cleanup must not block removal
    }
    await ctx.reload();
    vscode.window.showInformationMessage(`Knot: removed "${serverLabel(server)}".`);
}

interface ServerInput {
    address: string;
    name?: string;
    token: string;
    insecure: boolean;
}

/** Prompt for address / optional name / token (+ insecure). Prefilled when editing. */
async function promptServer(existing: ServerConfig | undefined): Promise<ServerInput | undefined> {
    const address = await vscode.window.showInputBox({
        prompt: 'Knot server URL',
        value: existing?.address ?? '',
        placeHolder: 'https://knot.example.com',
        ignoreFocusOut: true,
        validateInput: (v) => (/^https?:\/\//.test(v.trim()) ? undefined : 'Enter a full http(s):// URL'),
    });
    if (address === undefined) {
        return undefined;
    }

    const name = await vscode.window.showInputBox({
        prompt: 'Display name (optional)',
        value: existing?.name ?? '',
        placeHolder: 'e.g. Production',
        ignoreFocusOut: true,
    });
    if (name === undefined) {
        return undefined;
    }

    const token = await vscode.window.showInputBox({
        prompt: 'API token (Bearer)',
        value: existing?.token ?? '',
        password: true,
        placeHolder: 'Paste a token from the API Tokens page of the Knot web UI',
        ignoreFocusOut: true,
        validateInput: (v) => (v.trim().length > 0 ? undefined : 'Token required'),
    });
    if (token === undefined) {
        return undefined;
    }

    const insecure = existing?.insecure ?? defaultInsecure();

    return {
        address: address.trim().replace(/\/+$/, ''),
        name: name.trim() || undefined,
        token: token.trim(),
        insecure,
    };
}

async function resolveServer(ctx: CommandContext, serverId?: string): Promise<ServerConfig | undefined> {
    if (serverId) {
        return ctx.store.get(serverId);
    }
    const servers = ctx.store.list();
    if (servers.length === 0) {
        vscode.window.showInformationMessage('Knot: no servers configured.');
        return undefined;
    }
    if (servers.length === 1) {
        return servers[0];
    }
    const picked = await vscode.window.showQuickPick(
        servers.map((s) => ({ label: serverLabel(s), description: s.address, server: s })),
        { placeHolder: 'Select a server', ignoreFocusOut: true },
    );
    return picked?.server;
}

// ---------------------------------------------------------------------------
// Space lifecycle
// ---------------------------------------------------------------------------

async function cmdLifecycle(
    ctx: CommandContext,
    item: SpaceItem | undefined,
    action: 'start' | 'stop' | 'restart',
): Promise<void> {
    const space = item ?? (await pickSpace(ctx));
    if (!space) {
        return;
    }
    const conn = await ctx.ensureConnected(space.serverId);
    if (!conn) {
        return;
    }
    const name = space.space.name || space.space.space_id;
    const verb = action === 'start' ? 'Starting' : action === 'stop' ? 'Stopping' : 'Restarting';
    await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: ${verb} "${name}"` },
        async () => {
            try {
                await conn.client[`${action}Space`](space.space.space_id);
                await ctx.reloadServer(space.serverId);
                for (const delay of [2000, 5000, 9000]) {
                    setTimeout(() => void ctx.reloadServer(space.serverId), delay);
                }
            } catch (err) {
                vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
            }
        },
    );
}

async function cmdStackLifecycle(
    ctx: CommandContext,
    item: StackItem | undefined,
    action: 'start' | 'stop' | 'restart',
): Promise<void> {
    const stack = item ?? (await pickStack(ctx));
    if (!stack) {
        return;
    }
    const conn = await ctx.ensureConnected(stack.serverId);
    if (!conn) {
        return;
    }
    const verb = action === 'start' ? 'Starting' : action === 'stop' ? 'Stopping' : 'Restarting';
    await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: ${verb} stack "${stack.stackName}"` },
        async () => {
            try {
                await conn.client[`${action}Stack`](stack.stackName);
                await ctx.reloadServer(stack.serverId);
                for (const delay of [3000, 8000, 15000, 25000]) {
                    setTimeout(() => void ctx.reloadServer(stack.serverId), delay);
                }
            } catch (err) {
                vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
            }
        },
    );
}

async function cmdCreateStack(ctx: CommandContext, serverId?: string): Promise<void> {
    const server = await resolveServer(ctx, serverId);
    if (!server) {
        return;
    }
    const conn = await ctx.ensureConnected(server.id);
    if (!conn) {
        return;
    }

    let defs: StackDefinitionInfo[] = [];
    try {
        const list = await conn.client.listStackDefinitions();
        defs = (list.stack_definitions ?? []).filter((d) => d.active);
    } catch (err) {
        vscode.window.showErrorMessage(`Knot: failed to load stack definitions: ${describeError(err)}`);
        return;
    }
    if (defs.length === 0) {
        vscode.window.showWarningMessage('Knot: no active stack definitions on this server.');
        return;
    }

    const def = await vscode.window.showQuickPick(
        defs.map((d) => ({ label: d.name, description: `${d.spaces?.length ?? 0} space(s)`, detail: d.description, def: d })),
        { placeHolder: 'Select a stack definition', ignoreFocusOut: true, matchOnDetail: true },
    );
    if (!def) {
        return;
    }

    const prefix = await vscode.window.showInputBox({
        prompt: 'Prefix for space names (spaces are named prefix-component)',
        placeHolder: 'myapp',
        ignoreFocusOut: true,
        validateInput: (v) => (/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(v) ? undefined : 'lowercase, digits and "-" only'),
    });
    if (!prefix) {
        return;
    }

    const stackName = (await vscode.window.showInputBox({
        prompt: 'Stack name to group spaces under (defaults to prefix)',
        placeHolder: prefix,
        ignoreFocusOut: true,
    })) || prefix;

    const components = def.def.spaces ?? [];
    if (components.length === 0) {
        vscode.window.showWarningMessage(`Knot: stack definition "${def.def.name}" has no spaces.`);
        return;
    }

    // Reusing a stack's name would mix the spaces of two stacks.
    try {
        if (await conn.client.stackExists(stackName)) {
            vscode.window.showErrorMessage(
                `Knot: stack "${stackName}" already exists. Choose another stack name, or delete that stack first.`,
            );
            return;
        }
    } catch (err) {
        vscode.window.showErrorMessage(`Knot: couldn't check whether stack "${stackName}" exists: ${describeError(err)}`);
        return;
    }

    const created: { key: string; id: string; comp: StackDefSpace }[] = [];
    const needsIP: string[] = [];
    const ok = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: creating stack "${stackName}"` },
        async (progress) => {
            const step = 100 / (components.length * 3 || 1);
            try {
                // Pass 1: create all spaces.
                for (const comp of components) {
                    const spaceName = `${prefix}-${comp.name}`;
                    progress.report({ message: `creating ${spaceName}`, increment: step });
                    const res = await conn.client.createSpace({
                        name: spaceName,
                        template_id: comp.template_id,
                        stack: stackName,
                        stack_prefix: prefix,
                        description: comp.description || '',
                        shell: comp.shell || '',
                        custom_fields: (comp.custom_fields ?? []).map((cf) => ({ name: cf.name, value: cf.value })),
                        startup_script_id: comp.startup_script_id || '',
                    });
                    created.push({ key: comp.name, id: res.space_id, comp });
                    if (res.requires_ip) {
                        needsIP.push(spaceName);
                    }
                }

                // Pass 2: resolve dependencies (keys -> space IDs).
                const keyToId = new Map(created.map((c) => [c.key, c.id]));
                for (const c of created) {
                    if (!c.comp.depends_on?.length) {
                        continue;
                    }
                    progress.report({ message: `linking ${prefix}-${c.key}`, increment: step });
                    const depIds = c.comp.depends_on.map((k) => keyToId.get(k)).filter((id): id is string => !!id);
                    if (depIds.length) {
                        // The update replaces the space's settings: send them
                        // all as created, with the dependencies added.
                        const current = await conn.client.getSpace(c.id);
                        await conn.client.updateSpace(c.id, {
                            name: current.name,
                            description: current.description,
                            template_id: current.template_id,
                            shell: current.shell,
                            alt_names: current.alt_names,
                            icon_url: current.icon_url,
                            custom_fields: current.custom_fields,
                            selected_node_id: current.node_id,
                            startup_script_id: current.startup_script_id,
                            depends_on: depIds,
                            stack: current.stack,
                        });
                    }
                }

                // Pass 3: apply port forwards.
                for (const c of created) {
                    if (!c.comp.port_forwards?.length) {
                        continue;
                    }
                    progress.report({ message: `ports for ${prefix}-${c.key}`, increment: step });
                    const forwards: PortForwardRequest[] = c.comp.port_forwards
                        .map((pf) => {
                            const target = keyToId.get(pf.to_space);
                            return target
                                ? { local_port: pf.local_port, space: target, remote_port: pf.remote_port, persistent: true }
                                : undefined;
                        })
                        .filter((f): f is PortForwardRequest => !!f);
                    if (forwards.length) {
                        await conn.client.applyPorts(c.id, { forwards });
                    }
                }
                return true;
            } catch (err) {
                // Roll back any spaces already created.
                progress.report({ message: 'rolling back' });
                for (const c of created) {
                    try {
                        await conn.client.deleteSpace(c.id);
                    } catch {
                        // best-effort
                    }
                }
                vscode.window.showErrorMessage(
                    `Knot: stack create failed (${describeError(err)}). Rolled back ${created.length} space(s).`,
                );
                return false;
            }
        },
    );

    await ctx.reloadServer(server.id);
    if (!ok) {
        return;
    }
    if (needsIP.length) {
        vscode.window.showWarningMessage(
            `Knot: stack "${stackName}" created from "${def.def.name}" (${created.length} spaces), but these need an IP address before they can start: ${needsIP.join(', ')}. Edit them in the Knot web UI to set one.`,
        );
        return;
    }
    vscode.window.showInformationMessage(
        `Knot: stack "${stackName}" created from "${def.def.name}" (${created.length} spaces).`,
    );
}

async function cmdDeleteStack(ctx: CommandContext, item?: StackItem): Promise<void> {
    const stack = item ?? (await pickStack(ctx));
    if (!stack) {
        return;
    }
    const conn = await ctx.ensureConnected(stack.serverId);
    if (!conn) {
        return;
    }
    const spaces = stack.children;
    if (spaces.length === 0) {
        vscode.window.showInformationMessage(`Knot: stack "${stack.stackName}" has no spaces.`);
        return;
    }
    const confirm = await vscode.window.showWarningMessage(
        `Delete stack "${stack.stackName}" and its ${spaces.length} space(s)? This cannot be undone.`,
        { modal: true },
        'Delete',
    );
    if (confirm !== 'Delete') {
        return;
    }
    await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: deleting stack "${stack.stackName}"` },
        async () => {
            try {
                await conn.client.deleteStack(stack.stackName);
                // Prune SSH hosts for the deleted spaces.
                const alias = aliasForServer(stack.serverId);
                for (const s of spaces) {
                    try {
                        removeKnotHost(alias, `knot.${s.space.name}.${alias}`);
                    } catch {
                        // best-effort
                    }
                }
                await ctx.reloadServer(stack.serverId);
                vscode.window.showInformationMessage(`Knot: stack "${stack.stackName}" deleting.`);
            } catch (err) {
                vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
            }
        },
    );
}

async function cmdDeleteSpace(ctx: CommandContext, item?: SpaceItem): Promise<void> {
    const space = item ?? (await pickSpace(ctx));
    if (!space) {
        return;
    }
    const conn = await ctx.ensureConnected(space.serverId);
    if (!conn) {
        return;
    }
    const name = space.space.name || space.space.space_id;
    const confirm = await vscode.window.showWarningMessage(
        `Delete space "${name}"? This cannot be undone.`,
        { modal: true },
        'Delete',
    );
    if (confirm !== 'Delete') {
        return;
    }
    await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: deleting "${name}"` },
        async () => {
            try {
                await conn.client.deleteSpace(space.space.space_id);
                await ctx.projectFolders.set(space.serverId, space.space.space_id, undefined);
                // Prune the space's SSH host (if any) from ~/.ssh/config.
                try {
                    const alias = aliasForServer(space.serverId);
                    removeKnotHost(alias, `knot.${space.space.name}.${alias}`);
                } catch {
                    // best-effort
                }
                await ctx.reloadServer(space.serverId);
            } catch (err) {
                vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
            }
        },
    );
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

async function cmdCreateSpace(ctx: CommandContext, serverId?: string): Promise<void> {
    const server = await resolveServer(ctx, serverId);
    if (!server) {
        return;
    }
    const conn = await ctx.ensureConnected(server.id);
    if (!conn) {
        return;
    }

    let templates: Template[] = [];
    try {
        const list = await conn.client.listTemplates();
        templates = list.templates ?? [];
    } catch (err) {
        vscode.window.showErrorMessage(`Knot: failed to load templates: ${describeError(err)}`);
        return;
    }
    if (templates.length === 0) {
        vscode.window.showWarningMessage('Knot: no templates available on this server.');
        return;
    }

    const template = await vscode.window.showQuickPick(
        templates.map((t) => ({ label: t.name, description: t.platform, detail: t.description, template: t })),
        { placeHolder: 'Select a template', ignoreFocusOut: true, matchOnDescription: true, matchOnDetail: true },
    );
    if (!template) {
        return;
    }

    const name = await vscode.window.showInputBox({
        prompt: 'Space name',
        placeHolder: 'my-space',
        ignoreFocusOut: true,
        validateInput: (v) => (/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(v) ? undefined : 'lowercase, digits and "-" only'),
    });
    if (!name) {
        return;
    }
    const description = await vscode.window.showInputBox({ prompt: 'Description (optional)', ignoreFocusOut: true });

    // Prompt for the template's custom fields like the web form: required
    // fields and the optional ones the template marks to show, then the
    // other optional fields only if asked for. Defaults are prefilled.
    const defs = template.template.custom_fields ?? [];
    const pinned = (cf: CustomFieldDef) => !!(cf.required || cf.show_on_create);
    const others = defs.filter((cf) => !pinned(cf));
    let askOthers = false;
    if (others.length) {
        const names = others.map((cf) => cf.description || cf.name).join(', ');
        const pick = await vscode.window.showQuickPick(
            [
                { label: 'No', description: 'Leave them at their defaults' },
                { label: 'Yes', description: names },
            ],
            { placeHolder: `Set ${others.length} optional field${others.length === 1 ? '' : 's'}? (${names})`, ignoreFocusOut: true },
        );
        if (!pick) {
            return; // user cancelled
        }
        askOthers = pick.label === 'Yes';
    }
    const customFields: CustomFieldValue[] = [];
    for (const cf of defs) {
        if (!pinned(cf) && !askOthers) {
            continue; // omitted: the server applies the template default
        }
        let value: string | undefined;
        if (cf.type === 'bool') {
            const pick = await vscode.window.showQuickPick(['true', 'false'], {
                placeHolder: (cf.description || cf.name) + (cf.required ? ' (required)' : ''),
                ignoreFocusOut: true,
            });
            value = pick;
        } else if (cf.type === 'select' && cf.options?.length) {
            value = await vscode.window.showQuickPick(cf.options, {
                placeHolder: (cf.description || cf.name) + (cf.required ? ' (required)' : ''),
                ignoreFocusOut: true,
            });
        } else {
            value = await vscode.window.showInputBox({
                prompt: (cf.description || `Custom field: ${cf.name}`) + (cf.required ? ' (required)' : ''),
                placeHolder: cf.name,
                value: cf.default ?? '',
                password: cf.type === 'masked',
                ignoreFocusOut: true,
                validateInput: (v) => (cf.required && !v.trim() ? 'This field is required' : undefined),
            });
        }
        if (value === undefined) {
            return; // user cancelled
        }
        // An asked-for field is always sent, so clearing a default sticks.
        customFields.push({ name: cf.name, value });
    }

    const req: SpaceRequest = {
        name,
        template_id: template.template.template_id,
        description: description || '',
        custom_fields: customFields.length ? customFields : undefined,
    };

    let created: CreateSpaceResponse | undefined;
    await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: creating "${name}"` },
        async () => {
            try {
                created = await conn.client.createSpace(req);
            } catch (err) {
                vscode.window.showErrorMessage(`Knot: create failed: ${describeError(err)}`);
            }
        },
    );
    if (!created) {
        return;
    }
    await ctx.reloadServer(server.id);
    if (created.requires_ip) {
        vscode.window.showWarningMessage(
            `Knot: created "${name}", but it needs an IP address before it can start. Edit the space in the Knot web UI to set one.`,
        );
        return;
    }

    const start = await vscode.window.showInformationMessage(
        `Knot: created "${name}". Start it now?`,
        'Start',
        'Not now',
    );
    if (start === 'Start') {
        await conn.client.startSpace(created.space_id);
        await ctx.reloadServer(server.id);
        for (const delay of [2000, 5000, 9000]) {
            setTimeout(() => void ctx.reloadServer(server.id), delay);
        }
    }
}

// ---------------------------------------------------------------------------
// Terminal / run command / open URLs
// ---------------------------------------------------------------------------

async function cmdOpenTerminal(ctx: CommandContext, item?: SpaceItem): Promise<void> {
    const space = item ?? (await pickSpace(ctx));
    if (!space) {
        return;
    }
    if (!space.space.has_terminal) {
        vscode.window.showWarningMessage(`Knot: "${space.space.name}" has no terminal (start the space first).`);
        return;
    }
    const conn = await ctx.ensureConnected(space.serverId);
    if (!conn) {
        return;
    }
    try {
        const def = await conn.client.getSpace(space.space.space_id);
        const shell = def.shell || defaultShell();
        const term = createKnotTerminal({
            baseUrl: conn.config.address,
            token: conn.config.token,
            insecureSkipVerify: conn.config.insecure,
            space: space.space,
            shell,
        });
        term.show();
    } catch (err) {
        vscode.window.showErrorMessage(`Knot: terminal failed: ${describeError(err)}`);
    }
}

async function cmdViewLogs(ctx: CommandContext, item?: SpaceItem): Promise<void> {
    const space = item ?? (await pickSpace(ctx));
    if (!space) {
        return;
    }
    if (!space.space.is_deployed) {
        vscode.window.showWarningMessage(`Knot: "${space.space.name}" has no logs (start the space first).`);
        return;
    }
    const conn = await ctx.ensureConnected(space.serverId);
    if (!conn) {
        return;
    }
    try {
        const term = createKnotLogsTerminal({
            baseUrl: conn.config.address,
            token: conn.config.token,
            insecureSkipVerify: conn.config.insecure,
            space: space.space,
        });
        term.show();
    } catch (err) {
        vscode.window.showErrorMessage(`Knot: logs failed: ${describeError(err)}`);
    }
}

async function cmdRunCommand(ctx: CommandContext, item?: SpaceItem): Promise<void> {
    const space = item ?? (await pickSpace(ctx));
    if (!space) {
        return;
    }
    const conn = await ctx.ensureConnected(space.serverId);
    if (!conn) {
        return;
    }
    const command = await vscode.window.showInputBox({
        prompt: `Run command in "${space.space.name}"`,
        placeHolder: 'e.g. make test',
        ignoreFocusOut: true,
    });
    if (!command) {
        return;
    }
    const [cmd, ...args] = command.trim().split(/\s+/);
    await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: running "${command}"` },
        async () => {
            try {
                const res = await conn.client.runCommand(space.space.space_id, { command: cmd, args });
                const doc = await vscode.workspace.openTextDocument({ content: res.output, language: 'log' });
                await vscode.window.showTextDocument(doc);
            } catch (err) {
                vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
            }
        },
    );
}

async function cmdOpenUrl(ctx: CommandContext, item: SpaceItem | undefined, kind: 'code-server' | 'spaces'): Promise<void> {
    const space = item ?? (await pickSpace(ctx));
    if (!space) {
        return;
    }
    const server = ctx.store.get(space.serverId);
    if (!server) {
        vscode.window.showErrorMessage('Knot: server not found.');
        return;
    }
    // knot has no page for one space: its list shows the same ones as the Spaces view.
    let url = `${server.address}/spaces`;
    if (kind === 'code-server') {
        const conn = await ctx.ensureConnected(space.serverId);
        if (!conn) {
            return;
        }
        if (!conn.wildcardDomain) {
            vscode.window.showErrorMessage("Knot: code-server needs a wildcard domain, and this server doesn't have one set.");
            return;
        }
        // On the wildcard domain's port, else the one knot is reached at.
        const { protocol, port } = new URL(server.address);
        const host = wildcardHost(conn.wildcardDomain, hostLabel(space.space.username, space.space.name, 'code'));
        url = `${protocol}//${host}${port && !/:\d+$/.test(host) ? `:${port}` : ''}`;
    }
    void vscode.env.openExternal(vscode.Uri.parse(url));
}

function getCliPath(): string {
    return vscode.workspace.getConfiguration('knot').get<string>('cliPath', '').trim() || 'knot';
}

/**
 * Locate the knot CLI, returning the path to bake into the SSH ProxyCommand,
 * or undefined if it can't be found.
 *
 * On macOS/Linux a bare name is resolved to an absolute path: ssh runs the
 * ProxyCommand with whatever PATH VS Code was launched with, and after an
 * auto-update relaunch (or any Dock/launchd start) that is often the minimal
 * system PATH without e.g. /opt/homebrew/bin, so a bare `knot` stops resolving
 * and Remote-SSH can't reconnect. The PATH lookup is not resolved through
 * symlinks, so a package-manager upgrade of the CLI keeps working.
 */
function resolveCli(cliPath: string): string | undefined {
    if (path.isAbsolute(cliPath)) {
        return fs.existsSync(cliPath) ? cliPath : undefined;
    }
    if (process.platform === 'win32') {
        const r = spawnSync('cmd', ['/c', `where ${JSON.stringify(cliPath)}`], { stdio: 'ignore' });
        return r.status === 0 ? cliPath : undefined;
    }
    const r = spawnSync('sh', ['-c', 'command -v "$1"', 'sh', cliPath], { encoding: 'utf8' });
    if (r.status !== 0) {
        return undefined;
    }
    const resolved = (r.stdout ?? '').trim().split('\n')[0];
    return path.isAbsolute(resolved) ? resolved : cliPath;
}

/** Shell-quote a value for use in ~/.ssh/config ProxyCommand; only quotes when needed. */
function shellQuote(s: string): string {
    if (s === '') {
        return `''`;
    }
    if (/^[A-Za-z0-9@%+=:,./_-]+$/.test(s)) {
        return s;
    }
    return `'${s.replace(/'/g, `'\\''`)}'`;
}

/** Double-quote a value for the ProxyCommand, escaping \ and ". */
function doubleQuote(s: string): string {
    return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** The managed host alias for a space under a server's alias block. */
function sshHostForSpace(alias: string, spaceName: string): string {
    return `knot.${spaceName}.${alias}`;
}

/** Build the `knot forward ssh` ProxyCommand line for a space. */
function sshProxyCommand(cliPath: string, server: ServerConfig, spaceName: string): string {
    return [
        shellQuote(cliPath),
        'forward',
        'ssh',
        `--server=${doubleQuote(server.address)}`,
        `--token=${doubleQuote(server.token)}`,
        `--tls-skip-verify=${server.insecure}`,
        shellQuote(spaceName),
    ].join(' ');
}

/** Open the space in a new VSCode window via Remote-SSH, using the knot CLI as the SSH proxy. */
async function cmdOpenInVscode(ctx: CommandContext, item?: SpaceItem): Promise<void> {
    const space = item ?? (await pickSpace(ctx));
    if (!space) {
        return;
    }
    if (!space.space.is_deployed || !space.space.has_ssh) {
        vscode.window.showWarningMessage(`Knot: "${space.space.name}" has no SSH available (start the space first).`);
        return;
    }
    const server = ctx.store.get(space.serverId);
    if (!server) {
        vscode.window.showErrorMessage('Knot: server not found.');
        return;
    }

    const configuredCli = getCliPath();
    const cliPath = resolveCli(configuredCli);
    if (!cliPath) {
        const action = await vscode.window.showErrorMessage(
            `Knot: CLI "${configuredCli}" not found. Install the knot CLI or set "knot.cliPath".`,
            'Open Settings',
        );
        if (action === 'Open Settings') {
            void vscode.commands.executeCommand('workbench.action.openSettings', 'knot.cliPath');
        }
        return;
    }

    if (!vscode.extensions.getExtension('ms-vscode-remote.remote-ssh')) {
        const action = await vscode.window.showErrorMessage(
            'Knot: the Remote-SSH extension is required to open a space in VSCode.',
            'Install',
        );
        if (action === 'Install') {
            void vscode.commands.executeCommand('extension.open', 'ms-vscode-remote.remote-ssh');
        }
        return;
    }

    // The first open asks for the project folder (home by default); later opens reuse it.
    let folder = ctx.projectFolders.get(space.serverId, space.space.space_id);
    if (folder === undefined) {
        folder = await promptProjectFolder(ctx, space, 'Open in VSCode');
        if (folder === undefined) {
            return;
        }
    }

    const alias = aliasForServer(server.id);
    const host = sshHostForSpace(alias, space.space.name);
    const proxy = sshProxyCommand(cliPath, server, space.space.name);

    try {
        upsertKnotHost(alias, { host, proxyCommand: proxy, comment: `space "${space.space.name}" on ${serverLabel(server)}` });
    } catch (err) {
        vscode.window.showErrorMessage(`Knot: failed to update SSH config: ${describeError(err)}`);
        return;
    }

    const remotePath = resolveProjectFolder(folder, spaceHome(space));
    const uri = `vscode-remote://ssh-remote+${host}${remotePath}`;
    await openRemote(uri);
}

/** The user's home folder in a space, where "Open in VSCode" opens by default. */
function spaceHome(space: SpaceItem): string {
    return space.space.username ? `/home/${space.space.username}` : '/';
}

/**
 * Ask for the folder "Open in VSCode" opens in a space and save it; blank means the home folder.
 * Returns the saved folder, or undefined if the user cancelled.
 */
async function promptProjectFolder(ctx: CommandContext, space: SpaceItem, title: string): Promise<string | undefined> {
    const current = ctx.projectFolders.get(space.serverId, space.space.space_id);
    const input = await vscode.window.showInputBox({
        title: `${title}: project folder for "${space.space.name}"`,
        prompt: `The folder to open, e.g. ~/my-project or /workspace/app. Leave as ~ for the home folder (${spaceHome(space)}). Change it later with Set Project Folder.`,
        value: current ?? '~',
        ignoreFocusOut: true,
    });
    if (input === undefined) {
        return undefined;
    }
    const folder = normalizeProjectFolder(input) || '~';
    await ctx.projectFolders.set(space.serverId, space.space.space_id, folder);
    return folder;
}

/** Change the folder "Open in VSCode" opens in this space. */
async function cmdSetProjectFolder(ctx: CommandContext, item?: SpaceItem): Promise<void> {
    const space = item ?? (await pickSpace(ctx));
    if (!space) {
        return;
    }
    const folder = await promptProjectFolder(ctx, space, 'Set Project Folder');
    if (folder === undefined) {
        return;
    }
    vscode.window.showInformationMessage(
        folder === '~'
            ? `Knot: "${space.space.name}" will open in the home folder.`
            : `Knot: "${space.space.name}" will open in ${resolveProjectFolder(folder, spaceHome(space))}.`,
    );
}

/**
 * Open a vscode-remote:// URI in the current window when nothing is loaded,
 * otherwise in a new window.
 */
async function openRemote(folderUri: string): Promise<void> {
    const empty =
        !vscode.workspace.workspaceFolders || vscode.workspace.workspaceFolders.length === 0;
    if (empty) {
        try {
            await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.parse(folderUri), false);
            return;
        } catch (err) {
            vscode.window.showErrorMessage(`Knot: failed to open in current window: ${describeError(err)}`);
            return;
        }
    }
    await openRemoteWindow(folderUri);
}

/** Open a vscode-remote:// URI in a new window via the running VS Code's CLI. */
function openRemoteWindow(folderUri: string): Promise<void> {
    return new Promise((resolve) => {
        const isWin = process.platform === 'win32';
        const bundled = path.join(vscode.env.appRoot, 'bin', isWin ? 'code.cmd' : 'code');
        const bin = fs.existsSync(bundled) ? bundled : 'code';
        try {
            const child = spawn(bin, ['--folder-uri', folderUri], {
                detached: true,
                stdio: 'ignore',
                shell: isWin,
            });
            child.on('error', () => {
                vscode.window.showErrorMessage(
                    `Knot: could not launch VS Code to open the space. Run manually: code --folder-uri "${folderUri}"`,
                );
            });
            child.unref();
            resolve();
        } catch (err) {
            vscode.window.showErrorMessage(`Knot: failed to open VS Code: ${describeError(err)}`);
            resolve();
        }
    });
}

/**
 * Re-write every SSH host registered for a server with fresh connection
 * params (address / token / TLS / CLI path), so Remote-SSH reconnects and
 * history entries stop reusing values baked into ~/.ssh/config at open time.
 *
 * No-op when the server has no hosts yet (never opened via "Open in VSCode",
 * or all its spaces have since been pruned) — so editing such a server writes
 * nothing.
 */
async function refreshServerSshHosts(ctx: CommandContext, serverId: string): Promise<void> {
    const server = ctx.store.get(serverId);
    if (!server) {
        return;
    }
    const alias = aliasForServer(serverId);
    const spaceNames = listKnotHostSpaces(alias);
    if (spaceNames.length === 0) {
        return;
    }
    const configuredCli = getCliPath();
    const cliPath = resolveCli(configuredCli) ?? configuredCli;
    for (const spaceName of spaceNames) {
        try {
            upsertKnotHost(alias, {
                host: sshHostForSpace(alias, spaceName),
                proxyCommand: sshProxyCommand(cliPath, server, spaceName),
                comment: `space "${spaceName}" on ${serverLabel(server)}`,
            });
        } catch {
            // best-effort: one bad host must not abort the rest
        }
    }
}

// ---------------------------------------------------------------------------
// Pickers
// ---------------------------------------------------------------------------

async function pickSpace(ctx: CommandContext): Promise<SpaceItem | undefined> {
    const spaces = ctx.tree.getSpaces();
    if (spaces.length === 0) {
        vscode.window.showInformationMessage('Knot: no spaces available.');
        return undefined;
    }
    const picked = await vscode.window.showQuickPick(
        spaces.map((s) => ({
            label: s.space.name || s.space.space_id,
            description: typeof s.description === 'string' ? s.description : undefined,
            item: s,
        })),
        { placeHolder: 'Select a space', ignoreFocusOut: true },
    );
    return picked?.item;
}

async function pickStack(ctx: CommandContext): Promise<StackItem | undefined> {
    const stacks = ctx.tree.getStacks();
    if (stacks.length === 0) {
        vscode.window.showInformationMessage('Knot: no stacks available.');
        return undefined;
    }
    const picked = await vscode.window.showQuickPick(
        stacks.map((s) => ({ label: s.stackName, description: s.description as string | undefined, item: s })),
        { placeHolder: 'Select a stack', ignoreFocusOut: true },
    );
    return picked?.item;
}

// ---------------------------------------------------------------------------
// Pools
// ---------------------------------------------------------------------------

async function cmdCreatePool(ctx: CommandContext, serverId?: string): Promise<void> {
    const server = await resolveServer(ctx, serverId);
    if (!server) {
        return;
    }
    const conn = await ctx.ensureConnected(server.id);
    if (!conn) {
        return;
    }

    // Pick template
    let templates: Template[] = [];
    try {
        templates = (await conn.client.listTemplates()).templates ?? [];
    } catch {
        // ignore
    }
    templates = templates.filter((t) => t.active);
    if (templates.length === 0) {
        vscode.window.showErrorMessage('Knot: no active templates available.');
        return;
    }
    const tmplPick = await vscode.window.showQuickPick(
        templates.map((t) => ({ label: t.name, description: t.description, item: t })),
        { placeHolder: 'Select a template', ignoreFocusOut: true },
    );
    if (!tmplPick) {
        return;
    }

    // Pool name
    const name = await vscode.window.showInputBox({
        prompt: 'Pool name',
        placeHolder: 'my-pool',
        validateInput: (v) => (v && /^[a-zA-Z0-9_-]+$/.test(v) ? undefined : 'Letters, numbers, hyphens, underscores only'),
    });
    if (!name) {
        return;
    }

    // Desired count
    const countStr = await vscode.window.showInputBox({
        prompt: 'Number of spaces',
        value: '1',
        validateInput: (v) => {
            const n = Number.parseInt(v, 10);
            return Number.isFinite(n) && n >= 1 ? undefined : 'Enter a positive integer (minimum 1)';
        },
    });
    if (!countStr) {
        return;
    }
    const desiredCount = Number.parseInt(countStr, 10);

    // Start on create
    const startPick = await vscode.window.showQuickPick(
        [{ label: 'Yes', value: true }, { label: 'No', value: false }],
        { placeHolder: 'Start pool on create?', ignoreFocusOut: true },
    );
    if (!startPick) {
        return;
    }

    await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: creating pool "${name}"` },
        async () => {
            try {
                await conn.client.createPool({
                    name,
                    template_id: tmplPick.item.template_id,
                    desired_count: desiredCount,
                    active: startPick.value,
                });
                await ctx.reloadServer(server.id);
                vscode.window.showInformationMessage(`Knot: pool "${name}" created.`);
            } catch (err) {
                vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
            }
        },
    );
}

async function cmdPoolLifecycle(
    ctx: CommandContext,
    item: PoolItem | undefined,
    action: 'start' | 'stop',
): Promise<void> {
    const pool = item ?? (await pickPool(ctx));
    if (!pool) {
        return;
    }
    const conn = await ctx.ensureConnected(pool.serverId);
    if (!conn) {
        return;
    }
    const verb = action === 'start' ? 'Starting' : 'Stopping';
    await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Knot: ${verb} pool "${pool.pool.name}"` },
        async () => {
            try {
                await conn.client[`${action}Pool`](pool.pool.pool_id);
                await ctx.reloadServer(pool.serverId);
                for (const delay of [3000, 8000, 15000]) {
                    setTimeout(() => void ctx.reloadServer(pool.serverId), delay);
                }
            } catch (err) {
                vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
            }
        },
    );
}

async function cmdSetPoolSize(ctx: CommandContext, item: PoolItem | undefined): Promise<void> {
    const pool = item ?? (await pickPool(ctx));
    if (!pool) {
        return;
    }
    const conn = await ctx.ensureConnected(pool.serverId);
    if (!conn) {
        return;
    }
    const current = pool.pool.desired_count;
    const input = await vscode.window.showInputBox({
        prompt: `New desired space count for pool "${pool.pool.name}"`,
        value: String(current),
        validateInput: (v) => {
            const n = Number.parseInt(v, 10);
            if (!Number.isFinite(n) || n < 1) {
                return 'Enter a positive integer (minimum 1)';
            }
            return undefined;
        },
    });
    if (!input) {
        return;
    }
    const desired = Number.parseInt(input, 10);
    try {
        await conn.client.setPoolSize(pool.pool.pool_id, desired);
        await ctx.reloadServer(pool.serverId);
        for (const delay of [3000, 8000, 15000]) {
            setTimeout(() => void ctx.reloadServer(pool.serverId), delay);
        }
    } catch (err) {
        vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
    }
}

async function cmdDeletePool(ctx: CommandContext, item: PoolItem | undefined): Promise<void> {
    const pool = item ?? (await pickPool(ctx));
    if (!pool) {
        return;
    }
    const conn = await ctx.ensureConnected(pool.serverId);
    if (!conn) {
        return;
    }
    const confirm = await vscode.window.showWarningMessage(
        `Delete pool "${pool.pool.name}" and all its spaces?`,
        { modal: true },
        'Delete',
    );
    if (confirm !== 'Delete') {
        return;
    }
    try {
        await conn.client.deletePool(pool.pool.pool_id);
        await ctx.reloadServer(pool.serverId);
    } catch (err) {
        vscode.window.showErrorMessage(`Knot: ${describeError(err)}`);
    }
}

async function pickPool(ctx: CommandContext): Promise<PoolItem | undefined> {
    const pools = ctx.tree.getPools();
    if (pools.length === 0) {
        vscode.window.showInformationMessage('Knot: no pools available.');
        return undefined;
    }
    const picked = await vscode.window.showQuickPick(
        pools.map((p) => ({ label: p.pool.name, description: p.description as string | undefined, item: p })),
        { placeHolder: 'Select a pool', ignoreFocusOut: true },
    );
    return picked?.item;
}
