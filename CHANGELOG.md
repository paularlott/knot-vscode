# Change Log

## 0.3.10

- **Restricted spaces in the stubs**: `knot.template.build_spec` and `parse_spec` describe the `restrictions` key (`network` with its `allow` list, `ssh_key`, `user_secrets`, `events` and `update_custom_fields`) and the `apple` and `kvm` platforms, `knot.space.restrictions` returns `template_restrictions` for a space whose template has a restrictions block, `knot.space.restrict` takes `set_buckets`, which replaces a space's bucket list so its owner can grant a restricted space its buckets, and `knot.server.cluster_info` nodes carry `restricted`, the runtimes each server can run restricted spaces on. Requires knot 0.49.0 or later.
- **A space's template is fixed**: `knot.space.update` no longer takes `template_name`, as knot 0.49.0 fixes a space's template when it is created.
- **Bucket snapshots in the stubs**: new `knot.files` `take_snapshot`, `list_snapshots`, `restore_snapshot`, `delete_snapshot`, `set_snapshot_schedule`, `list_snapshot_schedules` and `remove_snapshot_schedule`. Requires knot 0.49.0 or later.
- **Default web port hosts**: a running space's web ports in the Spaces view list its default web port first, opened at the host without a port (`<user>--<space>`), and follow the server's per-user subdomains (`<space>.<user>`) when it gives you them. New `knot.server.default_host_label` and `user_host_label` stubs; template ports take `default`, and `knot.space.get` returns `http_urls`, `default_http_port`, `default_url` and `user_subdomains`. Requires knot 0.49.0 or later.
- **code-server at its new address**: Open code-server uses `<user>--<space>--code.<wildcard domain>`, where knot 0.49.0 serves it. Requires knot 0.49.0 or later.
- **Create Stack keeps the whole definition**: spaces made from a stack definition keep their startup script, description, shell and custom fields, including those that depend on other spaces, and templates that use the stack's prefix get it. A stack name already in use is refused, instead of mixing the two stacks' spaces, and a create that fails no longer says the stack was created.
- **Terminal text**: accents, symbols, box drawing and emoji show correctly in the terminal, instead of as garbled characters.
- **Virtual machines that need an IP address**: after creating a space or stack from a template with bridged networking, you're told which spaces need an IP address before they can start.
- **Clearer refusals**: when the server refuses an action, such as for a missing permission, you see its reason instead of a message about the API token.
- **Usernames with a dot**: web ports and code-server open for users such as `john.smith`. Requires knot 0.49.0 or later.
- **New arguments in the stubs**: `knot.user.create` takes `preferred_shell`, `timezone`, `roles` and `groups`, `knot.template.create` and `update` take `schedule`, `knot.space.create` takes `stack_prefix` and `buckets`, and `knot.template.get` returns `restricted`. Requires knot 0.49.0 or later.
- **Failures clean up and explain**: `knot.stack.create` is documented as deleting the spaces it already created when a step fails, then raising the error, and `knot.event.emit` as going through the space's agent from any script in a space and raising with the reason an event is refused. `knot.space.port_throttle` is documented as raising when the port has no forward, and as reaching only connections opened while the forward has a throttle. Requires knot 0.49.0 or later.
- **Restriction rules in the hover docs**: only a space's owner may use `set_buckets` or `knot.space.clear_restrictions`, `knot.space.restrictions` needs no name inside any space, including one whose template restricts it, and whether a template is restricted is fixed when it is created.
- **Stub corrections**: arguments knot takes only by position are marked so (`knot.secret.get`, `knot.healthcheck.check_result`, the `knot.event` `get_*` accessors, `knot.methods` `Server` and the schema `array` and `optional`), `knot.plugin.call` returns whatever the handler answers, `knot.event.ts` is an RFC 3339 time, `custom_fields` on `knot.pool.create` and `update` has the right type, a `knot.pool.leased` object's `lease` may be `None`, and `knot.methods.schema` resolves from `import knot.methods`.

## 0.3.9

- **Project folder per space**: the first time you open a space in VS Code, you're asked which folder to open, such as `~/my-project`, with your home folder filled in. The answer is remembered for that space, so the window, and anything run in its terminal, starts in the project instead of `~`. Change it later with **Set Project Folder** on the space's right-click menu.

## 0.3.8

- **Full knot 0.45.0 API**: completions and hover docs for the whole scripting API, including the new `knot.event_sink`, `knot.mcp_server` and `knot.tunnel` libraries and every permission constant.
- **Accurate stubs**: many argument lists and return types corrected to match what knot actually does, so completions and type checks line up with your scripts.
- **Failures raise**: `knot.space.run`, `read_file` and `write_file` are documented as raising on failure, as they do from knot 0.45.0; pass `check=False` to `run` to get the result instead.

## 0.3.7

- **Reconnect after VS Code updates**: Open in VSCode writes the knot CLI's full path into the SSH `ProxyCommand` on macOS and Linux. Remote-SSH can then reconnect after VS Code relaunches itself for an update, when PATH may not include the CLI's folder. Spaces opened with an earlier version pick this up the next time they're opened through the extension.

## 0.3.6

- **File snapshots, moves and details**: new `knot.files` `snapshot`, `move`, `stat` and `set_attrs` stubs, and file dicts carry `changed_at`, `mode`, `link` and `meta`. Requires knot 0.42.0 or later.
- **Space web port hosts**: new `knot.server.host_label` stub, which builds the host a space's web port is reached at, shortened when it would be too long for DNS. Requires knot 0.42.0 or later.
- **Sync projects from scripts**: new `knot.files.sync` stub with `start`, `stop`, `list` and `status`, for scripts in a space to run sync projects in its agent. Requires knot 0.42.0 or later.
- **Method scope from groups**: the `knot.methods` `Server.method` stub defaults `scope` to `""`: a method that lists `groups` is shared, otherwise private, and `scope="private"` with `groups` fails registration. Requires knot 0.42.0 or later.
- **Request timeouts**: the `knot.apiclient` `get`, `post`, `put`, `delete`, `get_bytes` and `put_bytes` stubs take an optional `timeout`, in seconds, for calls that may take longer than usual. Requires knot 0.42.0 or later.

## 0.3.5

- **Space restrictions**: new `knot.space.restrict`, `restrictions` and `clear_restrictions` stubs. Requires knot 0.40.0 or later; `secrets_allow` and `secrets_deny` require Knot Pro 0.41.0 or later.
- **Personal secrets**: `knot.secret.get` takes only a full `op://` reference; the `field` argument is gone. Requires knot Pro 0.41.0 or later.

## 0.3.4

- **Remove shorthand 1Password paths**: removed unsupported shorthand 1Password paths in the `knot.secret`.

## 0.3.3

- **Correct function signatures**: fixed incorrect function signatures in the `knot.secret`.

## 0.3.2

- **Personal secrets**: new `knot.secret` stub with `get(path, field)`, which reads the space owner's own 1Password secrets inside a space. Requires knot Pro 0.39.0 or later.
- **Template feature switches**: `knot.template.create` and `update` stubs name `disable_file_storage`, `disable_user_secrets` and `disable_user_activity`, so they're offered as completions. `disable_file_storage` requires knot 0.39.0 or later; `disable_user_secrets` and `disable_user_activity` are Knot Pro.

## 0.3.1

- **Pool leases**: `knot.pool.create` and `update` stubs take `lease_max_time` and `lease_max_extensions`, so scripts can make lease-enabled pools. Requires knot 0.38.0 or later.
- **Pool custom fields**: `knot.pool.create` and `update` stubs take `custom_fields`, the values given to every pool member. Requires knot 0.38.0 or later.

## 0.3.0

- **File storage**: browse, read, edit, rename and delete the files in your Knot [file storage](https://getknot.dev/docs/file-storage/) buckets from VS Code. Requires knot 0.37.0 or later with file storage enabled.
  - A new **Files** view lists each server that has file storage, its buckets (including ones shared with you), and their folders and files. Click a file to open it; **Add to Workspace** on a bucket or folder opens it in the Explorer, where files are edited and saved in place (`knotfs://`).
  - Rename and delete work on files and on whole folders, and renaming happens on the server without moving any content. Buckets shared read-only open read-only.
  - A save is refused, with a message, if the file changed on the server in the meantime.
  - Changes made elsewhere (the web interface, `knot file`, S3) appear in the Files view and the Explorer as they happen, and open editors reload, via the server's event stream; polling backs it up and **Refresh** looks again on demand.
  - Servers without file storage are left out of the view, and the server's API token needs the `files` scope or full access.
- **Live Spaces view**: space and pool changes now arrive over the server's event stream instead of waiting for the next poll. Polling continues as a backup, four times less often while the stream is connected. The stream and polling only run while a Knot view is visible (or a bucket is in use in the workspace), and showing a view catches up.
- **Python IntelliSense**: `knot.template` custom field docs cover `show_on_create` and field order.

## 0.2.5

- **Python IntelliSense**: new `knot.files` type stubs for the file storage library — `list_buckets`, `create_bucket`, `share_bucket`, `list_files`, `read_file`, `read_text`, `write_file`, `get_bytes`, `put_bytes` and the rest, with docstrings. `knot.apiclient` gained the matching helpers. Space and template stubs refreshed.

## 0.2.4

- **Pool leases**: `knot.pool` stubs for exclusive member leases — `acquire`, `extend`, `release`, `leases` and the `leased` context manager (with `destroy` to replace the member afterwards). Pool and server types gained the lease fields (`lease_state`, `lease_holder`, `lease_expires_at`, `lease_max_time`, `lease_max_extensions`) and the server's `tunnel_domain`.
- **Python IntelliSense**: function stubs refined.

## 0.2.3

- **KVM spaces**: `knot.space.create` and `update` take `ip_address` for bridged KVM templates, and there are new `get_ip_address` / `set_ip_address` functions.
- **Python IntelliSense**: new stubs and completions for
  - `knot.token` (`list`, `create`, `delete`) and `knot.apiclient` (`configure`, `is_configured`);
  - permissions and roles — `knot.permission`, `knot.role` and `knot.user` (`has_permission`, plugin permissions), including role create and update with `plugin_permissions`;
  - plugins — `knot.plugin.user()` and `call()`, plus the dispatch `globals` (`params`, `request`, `user`);
  - templates — custom field types and the `required` option, `field_options`, and `resolve_options` on `list` and `get`;
  - tunnels — `tunnel_start`.

## 0.2.2

- **Python IntelliSense**: the `User` class available to plugin and tool scripts (`has_permission`, `in_group`) and the new permission and globals stubs.

## 0.2.1

- **Python IntelliSense**: `knot.space.create` and `update` stubs gained the missing parameters (`stack`, `selected_node_id`, `alt_names`, `startup_script_id`, `depends_on`) and no longer list lifecycle arguments that belong to `start`, `stop` and `restart`.

## 0.2.0

- **Python IntelliSense**: all `knot.*` type stubs now carry full docstrings (170 functions across 20 modules) — hover documentation and inline help in VS Code match the web editor's descriptions instead of showing bare signatures. New `knot.space.wait_for_start(name, timeout=30, interval=2)` stub for the space-start wait function (requires knot 0.33.0 or later).

## 0.1.15

- **Python IntelliSense**: new `knot.jobs` type stub — autocompletion, hover docs, and type checking for the space jobs library (`list`, `run`, `add`, `update`, `remove`, `enable`, `disable`, `enable_runner`, `disable_runner`); `knot.template` create/update gained a `jobs` parameter. Requires knot 0.33.0 or later.

## 0.1.14

- **Python IntelliSense**: type stubs updated to match the latest knot libraries — new `knot.healthcheck`, `knot.slash_command`, and `knot.methods.schema` modules.

## 0.1.13

- **Python IntelliSense**: added `knot.template.build_spec()` to the bundled type stubs — autocompletion, hover docs, and type checking for the new spec-building helper that converts a unified spec (image, env vars, ports, storage, resources) into native Nomad HCL or container YAML, the programmatic equivalent of the UI spec wizard.

## 0.1.12

- **Open in VSCode**: editing a server's address, token, or TLS setting now rewrites that server's existing `~/.ssh/config` host entries with the new connection params, so Remote-SSH reconnects and history entries stop reusing values baked in at open time. Previously only a fresh "Open in VSCode" refreshed the hosts, so reconnects and clicks on a host in Remote-SSH history failed after a token rotation.

## 0.1.7

- **Space Pools**: pools are now visible in the tree view, grouped as collapsible nodes with their member spaces as children. Requires knot 0.27.0 or later.
  - Pool rows show live/deployed count and active/stopped state.
  - **Create Pool** button on server nodes, alongside Create Space and Create Stack.
  - **Start Pool** and **Stop Pool** appear in the context menu and inline based on pool state.
  - **Set Pool Size** opens an input box to change the desired space count; the sweep loop handles creating or removing members.
  - **Delete Pool** (stopped pools only) deletes all member spaces and the pool definition.
  - Pool member spaces are excluded from the standalone/stack sections and have no individual lifecycle buttons (start/stop/restart/delete), matching the web UI.
- **Python IntelliSense for knot.\* libraries**: bundled PEP 561 type stubs for all `knot.space`, `knot.pool`, `knot.template`, `knot.stack`, `knot.script`, `knot.user`, `knot.volume`, `knot.vars`, `knot.group`, `knot.role`, `knot.audit`, `knot.skill`, `knot.mcp`, `knot.ai`, `knot.apiclient`, and `knot.permission` libraries. Stubs are registered with Pylance automatically on activation, providing autocompletion, hover docs, and type checking in any Python file that imports `knot.*`.

## 0.1.6

- **Delete Stack**: stacks can now be deleted from the tree view's context menu. The **Delete Stack** action only appears when every space in the stack is stopped, requires knot 0.26.2 or later. SSH host entries for the deleted spaces are cleaned up from `~/.ssh/config`.

## 0.1.5

- **Context-aware lifecycle buttons**: start/stop/restart buttons now show based on state instead of always appearing.
  - **Spaces**: stopped spaces show **Start**; running spaces show **Stop** and **Restart**. (Spaces that are still starting show **Stop**.)
  - **Stacks**: when every space in a stack is running, only **Stop** and **Restart** are shown; when every space is stopped, only **Start** is shown; mixed stacks show all three. Stack rows now also display their aggregate state (Running / Stopped / Mixed) in the description.
- **View Logs**: stream a running space's logs into a terminal tab. Connects to the server's `/logs/{space_id}/stream` WebSocket over the same bearer token (and honours `knot.insecure`), replays the recent history (up to ~1000 lines), then live-tails new lines with their original ANSI colours. Close the tab to stop streaming. Inline icon and context-menu entry appear only for running spaces.
- **Open in VSCode**: when the current window has no folder open, the space now opens in that window instead of always launching a new one; windows with a workspace open still get a new window.

## 0.1.4

- **Web ports**: running spaces that expose HTTP ports now expand to show each dev URL (including alt-name aliases); click to open in the browser. Uses knot 0.26.0's new `/api/server-info` endpoint for the wildcard domain.

## 0.1.3

- **Open in VSCode**: open a running, SSH-enabled space in a new VSCode window via Remote-SSH.
  - Checks for the **Remote-SSH** extension and offers to install it if missing.
  - Requires the **knot CLI** on your `PATH` (or set `knot.cliPath`); it's used as the SSH `ProxyCommand` with the server address + token passed inline, so no `knot connect` is needed.
  - Writes host entries into `~/.ssh/config` using the same alias-block convention as `knot ssh-config update`, but under a per-server `KNOT_VSCODE_<tag>` alias so the two coexist without clashing.
- Removing a server / deleting a space now cleans up its `~/.ssh/config` entry.
- Added a Requirements section to the README.

## 0.1.2

- Icons: Add Server is a server glyph with a `+`; Create Space and Create Stack inline icons are now coloured (amber / purple) and keep their colour on selection.

## 0.1.1

- Top toolbar slimmed down to Add Server + Refresh only.
- Create Space (`+`) and Create Stack (stack `+`) are now inline icons on each server node's row, keeping creates next to the server they apply to.

## 0.1.0

- Initial release.
