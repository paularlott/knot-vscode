"""Manage development spaces."""

import builtins
from typing import Any, Optional

def list(all_zones: bool = ..., user_id: str | None = ...) -> builtins.list[dict[str, Any]]:
    """List spaces visible to the current user. Defaults to the current server's zone; pass all_zones=True to include other zones. user_id lists another user's spaces (needs manage spaces; empty without it)."""
    ...
def get(name: str) -> dict[str, Any]:
    """Get space details as a dict. Web hosts: http_ports, http_urls (the URL of each, by port number), default_http_port and default_url (the port and URL of the host without a port, empty when none) and user_subdomains (True when the URLs take the per-user form <space>.<user>.<domain>). restricted is True when restrictions have been added to the space (see restrictions())"""
    ...
def create(
    name: str,
    template_name: str,
    description: str = ...,
    shell: str = ...,
    depends_on: builtins.list[str] | None = ...,
    stack: str = ...,
    selected_node_id: str = ...,
    alt_names: builtins.list[dict[str, Any]] | None = ...,
    icon_url: str = ...,
    custom_fields: builtins.list[dict[str, str]] | None = ...,
    startup_script_id: str = ...,
    ip_address: str = ...,
    start_on_create: bool = ...,
    stack_prefix: str = ...,
    buckets: builtins.list[str] | None = ...,
) -> str:
    """Create a new space and return its ID. alt_names is a list of {"name": str, "port": int} dicts. ip_address sets the static IP for bridged KVM templates (validated against the template's range); unused by other platforms. stack_prefix is the prefix of the space's name when it is part of a stack, set by knot.stack.create(). buckets grants the space your buckets, each "name" or "name:ro" for read-only, as it is created: only for a restricted template's space, which has none unless granted them (restrict() with set_buckets=True changes them later). For any other template, or a bucket you can't reach, the create is refused and no space is made."""
    ...
def update(
    name: str,
    new_name: str | None = ...,
    description: str | None = ...,
    shell: str | None = ...,
    depends_on: builtins.list[str] | None = ...,
    stack: str | None = ...,
    selected_node_id: str | None = ...,
    alt_names: builtins.list[dict[str, Any]] | None = ...,
    icon_url: str | None = ...,
    custom_fields: builtins.list[dict[str, str]] | None = ...,
    startup_script_id: str | None = ...,
    ip_address: str | None = ...,
) -> bool:
    """Update space properties while preserving fields not passed. A space's template is fixed when it is created and can't be changed here. custom_fields replaces the whole list: a field left out loses its value (set_field() changes one). Lifecycle changes use start()/stop()/restart(). ip_address (bridged KVM only) requires the space stopped; applied at next boot."""
    ...
def delete(name: str) -> bool:
    """Delete a space by name"""
    ...
def start(name: str) -> bool:
    """Start a space by name"""
    ...
def stop_for_user(user: str) -> bool:
    """Stop every running space a user (ID or username) owns in this server's zone; shared spaces are left alone. Another user's needs the manage users permission"""
    ...
def stop(name: str) -> bool:
    """Stop a space by name"""
    ...
def restart(name: str) -> bool:
    """Restart a space by name"""
    ...
def is_running(name: str) -> bool:
    """Check if a space is running. A freshly started space reports running before its agent connects — see is_ready() for the state required by run() and file operations."""
    ...
def is_ready(name: str) -> bool:
    """Check if a space is running with its agent connected. True only when run(), read_file(), and other agent-backed calls will succeed; false while a starting space's agent is still connecting."""
    ...
def wait_for_start(name: str, timeout: int = 30, interval: int = 2) -> bool:
    """Wait for a space to be running with its agent connected (ready). Returns True immediately if already ready (never stops the space); polls every interval seconds until the agent registers or timeout expires. Returns False on timeout."""
    ...
def usage_current(name: str) -> dict[str, Any]:
    """Get the current resource usage point for a space"""
    ...
def usage_history(name: str, range: str = ...) -> dict[str, Any]:
    """Get historical resource usage for a space: a dict with space_id, range, bucket_kind and points. range is "1h" (minute samples, the default) or "7d" (daily samples)."""
    ...
def set_description(name: str, description: str) -> bool:
    """Set space description"""
    ...
def get_description(name: str) -> str:
    """Get space description"""
    ...
def get_ip_address(name: str) -> str:
    """Get a bridged KVM space's static IP address (empty for other platforms)"""
    ...
def set_ip_address(name: str, ip_address: str) -> bool:
    """Set or change a bridged KVM space's static IP; requires the space stopped, applied at next boot"""
    ...
def get_dependencies(name: str) -> builtins.list[str]:
    """Get dependency space IDs for a space"""
    ...
def set_dependencies(name: str, depends_on: builtins.list[str]) -> bool:
    """Set dependency spaces by name or ID"""
    ...
def get_stack(name: str) -> str:
    """Get the stack name for a space"""
    ...
def set_stack(name: str, stack: str) -> bool:
    """Set the stack name for a space (empty string to unstack)"""
    ...
def get_field(name: str, field: str) -> str:
    """Get custom field value from space"""
    ...
def set_field(name: str, field: str, value: str) -> bool:
    """Set custom field value on space"""
    ...
def restrict(
    name: str | None = ...,
    buckets: builtins.list[str] | None = ...,
    files: str = ...,
    no_secrets: bool = ...,
    lock: bool = ...,
    secrets_allow: builtins.list[str] | None = ...,
    secrets_deny: builtins.list[str] | None = ...,
    set_buckets: bool = ...,
) -> dict[str, Any]:
    """Restrict what a space's own credential can do; from inside a space restrictions only tighten. name defaults to the space this runs in. buckets keeps only the named buckets, each "name" or "name:ro"; files is "ro", "none" or ""; no_secrets switches personal secrets off and secrets_allow / secrets_deny limit them by prefix such as "op://vault/" (Knot Pro); lock locks the space's processes out of everything but file storage and personal secrets. set_buckets=True makes buckets the space's bucket list, replacing the one it has, so buckets can be added back or made writable again (None or empty: no buckets); this is how the owner grants a restricted space its buckets, and only the owner may, from outside the space. A space whose template restricts it cannot call restrict() from inside, with or without its name: the server refuses it. Returns the restrictions, as restrictions() does."""
    ...
def restrictions(name: str | None = ...) -> dict[str, Any]:
    """Get a space's restrictions (name defaults to the space this runs in): restricted, no_secrets, locked, files, limit_buckets, buckets ({name, read_only}), limit_secrets, secrets_allow, secrets_deny, template_no_files and template_no_secrets, plus, for a space whose template has a restrictions block, template_restrictions: {allow, user_secrets, ssh_key, events, update_custom_fields}, what its template allows it, where allow lists the host:port entries reachable through the egress proxy. It works without a name inside such a space too."""
    ...
def clear_restrictions(name: str) -> dict[str, Any]:
    """Lift all of a space's restrictions, and return what is left (what its template sets stays). Only the space's owner may; refused from inside a space."""
    ...
def transfer(name: str, user_id: str) -> bool:
    """Transfer space to another user (user_id can be username, email, or UUID)"""
    ...
def share(name: str, user_ids: str | builtins.list[str]) -> bool:
    """Share space with one or more users; user_ids is one user or a list (usernames, emails, or UUIDs). Without Knot Pro a space is shared with one user at a time: the first given, replacing any before"""
    ...
def unshare(name: str, user_id: str | None = ...) -> bool:
    """Remove a space share. user_id is the username, email or UUID to stop sharing with; without it an owner stops all sharing and a recipient leaves"""
    ...
def run(name: str, command: str, args: builtins.list[str] | None = ..., timeout: int = ..., workdir: str = ..., check: bool = ...) -> str | dict[str, Any]:
    """Execute a command in a space. With check=True (the default) returns the output as str and raises if the command fails (non-zero exit, timeout as exit code 124, no shell), with the error, exit code and output in the message. With check=False never raises for a failed command and returns a dict with output, exit_code, success and error (empty on success)."""
    ...
def run_script(name: str, script_name: str, args: builtins.list[str] | None = ...) -> dict[str, Any]:
    """Execute a stored script, by name, in a space. Returns a dict with output, error (empty on success) and exit_code"""
    ...
def eval(name: str, code: str, args: builtins.list[str] | None = ...) -> dict[str, Any]:
    """Execute inline Scriptling code in a running space (no stored script required). Returns a dict with output, error (empty on success) and exit_code"""
    ...
def read_file(name: str, file_path: str, offset: int = ..., limit: int = ...) -> str:
    """Read file contents from a running space; offset/limit select a 1-based line range. Raises if the agent cannot read the file (for example it does not exist)."""
    ...
def write_file(name: str, file_path: str, content: str, mode: str = ..., mtime_ns: int | None = ..., file_perm: int | None = ...) -> bool:
    """Write content to a file in a running space (overwrite/append/prepend). Optional mtime_ns (Unix nanoseconds) and file_perm (int bits like 0o644) are applied after the write so the destination matches a source file's metadata — useful for sync tools. Raises if the agent cannot write the file."""
    ...
def grep(
    name: str,
    pattern: str,
    path: str,
    literal: bool = ...,
    recursive: bool = ...,
    ignore_case: bool = ...,
    glob: str = ...,
    follow_links: bool = ...,
    max_size: int = ...,
    workdir: str = ...,
) -> builtins.list[dict[str, Any]]:
    """Search file contents in a running space via a parallel worker pool in the agent"""
    ...
def find(
    name: str,
    path: str = ...,
    recursive: bool = ...,
    type: str = ...,
    name_glob: str = ...,
    mtime_min: float | None = ...,
    mtime_max: float | None = ...,
    size_min: int | None = ...,
    size_max: int | None = ...,
    include_hidden: bool = ...,
    follow_links: bool = ...,
    max_depth: int = ...,
    workdir: str = ...,
) -> builtins.list[str]:
    """Find files and directories in a running space by name, type, mtime, or size. Returns path strings only."""
    ...
def find_entries(
    name: str,
    path: str = ...,
    recursive: bool = ...,
    type: str = ...,
    name_glob: str = ...,
    mtime_min: float | None = ...,
    mtime_max: float | None = ...,
    size_min: int | None = ...,
    size_max: int | None = ...,
    include_hidden: bool = ...,
    follow_links: bool = ...,
    max_depth: int = ...,
    include_hash: bool = ...,
    include_symlinks: bool = ...,
    workdir: str = ...,
) -> builtins.list[dict[str, Any]]:
    """Same as find() but each entry is a dict with path, size, mtime, is_dir, file_perm. Pass include_hash=True for a crc64 hash field, include_symlinks=True for symlink entries with link_target."""
    ...
def sed_replace(
    name: str,
    old: str,
    new: str,
    path: str,
    recursive: bool = ...,
    ignore_case: bool = ...,
    glob: str = ...,
    follow_links: bool = ...,
    max_size: int = ...,
    workdir: str = ...,
) -> int:
    """Replace literal occurrences of old with new in files (atomic in-place edit)"""
    ...
def sed_replace_pattern(
    name: str,
    pattern: str,
    new: str,
    path: str,
    recursive: bool = ...,
    ignore_case: bool = ...,
    glob: str = ...,
    follow_links: bool = ...,
    max_size: int = ...,
    workdir: str = ...,
) -> int:
    """Replace regex matches in files; capture groups as ${1}, ${name} (atomic in-place edit)"""
    ...
def sed_extract(
    name: str,
    pattern: str,
    path: str,
    recursive: bool = ...,
    ignore_case: bool = ...,
    glob: str = ...,
    follow_links: bool = ...,
    max_size: int = ...,
    workdir: str = ...,
) -> builtins.list[dict[str, Any]]:
    """Extract regex capture groups from files in a running space (read-only)"""
    ...
def edit_file(
    name: str,
    file_path: str,
    search: str,
    replace: str,
    workdir: str = ...,
) -> int:
    """Targeted search-and-replace edit on a single file; search must be unique (fails if 0 or >1 matches)"""
    ...
def delete_file(
    name: str,
    file_path: str,
    recursive: bool = ...,
    workdir: str = ...,
) -> int:
    """Delete a file or directory in a running space and return the number of entries removed (0 when there was nothing there). A directory that isn't empty needs recursive=True"""
    ...
def port_forward(source_space: str, local_port: int, remote_space: str, remote_port: int, persistent: bool = ..., force: bool = ...) -> bool:
    """Forward a local port to a remote port. remote_space is a target reference: a space or pool name you own, another user's space or pool as user--space (only ports its template declares shared), or a space ID."""
    ...
def port_list(name: str) -> builtins.list[dict[str, Any]]:
    """List port forwards for a space: local_port, space, remote_port, persistent, mode ("direct", "relay" or "—" before first use) and the throttle settings latency_ms, jitter_ms, bandwidth_kb, timeout_ms and down. For a stopped space its saved persistent forwards, with mode "" and zero throttle settings."""
    ...
def port_stop(name: str, local_port: int) -> bool:
    """Stop a port forward"""
    ...
def port_throttle(name: str, local_port: int, latency_ms: int = ..., jitter_ms: int = ..., bandwidth_kb: int = ..., timeout_ms: int = ..., down: bool = ..., reset: bool = ...) -> bool:
    """Apply latency, jitter, bandwidth limits, connection timeout, and/or traffic blocking (down) to a port forward, replacing its current settings. Pass reset=True to clear. Only connections opened while the forward has a throttle are throttled, and they follow later changes. jitter_ms varies the latency either way and does nothing without latency_ms; timeout_ms closes a connection the first time it carries data more than that long after it opened. Raises with the reason if the throttle is not applied, for example the port has no forward."""
    ...
def port_apply(source_space: str, forwards: builtins.list[dict[str, Any]]) -> dict[str, Any]:
    """Replace all port forwards for a space. Returns a dict with applied and stopped (lists of port_list-shaped entries, or None when empty) and errors (a list, absent when there were none)."""
    ...
def tunnel_start(space: str, protocol: str, port: int, name: str, server: str = ..., token: str = ...) -> str:
    """Start an agent-owned web tunnel in a space, exposing <port> as <user>--<name>.<domain>. Owned by the space's agent; not persisted. Pass both server and token to create the tunnel on a different knot server the space can reach."""
    ...
def tunnel_list(space: str) -> builtins.list[dict[str, Any]]:
    """List agent-owned web tunnels in a space"""
    ...
def tunnel_stop(space: str, name: str) -> bool:
    """Stop an agent-owned web tunnel in a space by name"""
    ...
def emit_event(name: str, event_type: str, payload: dict[str, Any] | None = ...) -> bool:
    """Raise a custom event for a space (name or ID) as if the space raised it: it belongs to the owner and carries the space; "custom." is prepended to event_type. Use knot.event.emit for an event with no space"""
    ...
def list_methods() -> builtins.list[dict[str, Any]]:
    """List the JSON-RPC methods running spaces offer that you may call: name, local_name, description, keywords, scope ("private"/"shared"), groups, mcp_tool, events, event_sinks, params_schema, result_schema, owner_id, owner, provider_count"""
    ...
def call_method(method: str, params: dict[str, Any] | builtins.list[Any] | None = ..., space: str | None = ..., timeout: float = ...) -> Any:
    """Call a space method over JSON-RPC and return its result. space (name or ID) pins the call to one providing space, e.g. a leased pool member; otherwise the server picks one. Raises with the JSON-RPC error message when the call fails"""
    ...
