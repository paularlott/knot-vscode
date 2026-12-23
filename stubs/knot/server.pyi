"""Server information, and the hosts space web ports are reached at."""
import builtins
from typing import Any
def info() -> dict[str, Any]:
    """Get server-wide information: version, wildcard_domain (space web-port URLs, e.g. "*.knot.example.com"), user_domain (the domain of per-user hosts, in the same form: the wildcard domain unless the server sets another) and tunnel_domain (dot-prefixed suffix, e.g. ".tunnel.example.com", appended straight after a tunnel name) — the domains are empty when not configured."""
    ...
def host_label(user: str, name: str, port: int | str) -> str:
    """The first label of the host a space's web port is reached at, before the wildcard domain: "<user>--<name>--<port>", lowercased; name is a space, alt name or pool, port the port number, "vnc" for web VNC or "code" for code-server. A label longer than the 63 characters DNS allows has the name cut short and ended with a hyphen and an 8-character hash, which knot routes by. A username with a dot becomes one without, ending in a hash of it: john.smith is 0-john-smith-f10b01a9"""
    ...
def default_host_label(user: str, name: str) -> str:
    """The first label of the host a space's default web port is reached at, before the wildcard domain: "<user>--<name>", lowercased, shortened as host_label does. The default web port is the template's http/https port marked default, else its first http/https port; for a space whose template declares none, the agent's first --http-port, or its first --https-port when it has no --http-port"""
    ...
def user_host_label(name: str, port: int | str = ...) -> str:
    """The first label of a host under the owner's own subdomain, for owners the server's user_subdomains setting gives per-user hosts (a space's user_subdomains is True): "<name>--<port>", or "<name>" for the default web port when port is empty; the owner's username and the user_domain of info() follow it, e.g. web-app--8080.alice.knot.example.com"""
    ...
def ping() -> dict[str, Any]:
    """Check the server is reachable and the credentials work: status, version, zone"""
    ...
def cluster_info() -> builtins.list[dict[str, Any]]:
    """List the cluster's server nodes (needs view cluster info): id, address, state, zone, hostname, allocated_spaces, running_spaces, runtimes, restricted, metadata. runtimes lists the runtimes the node offers, e.g. ["docker", "kvm"], as it gossips them; restricted lists the runtimes the node can run restricted spaces on, e.g. ["docker", "kvm"] on Linux or ["apple"] on macOS, empty when none"""
    ...
def search(query: str) -> dict[str, Any]:
    """Search everything you may see by name (case-insensitive substring, at most 5 hits per type): query plus lists of {id, name, description} for pages, spaces, templates, variables, volumes, stacks, scripts, skills, commands, mcp_servers, event_sinks, users, groups, roles, tokens"""
    ...
def plugins() -> dict[str, Any]:
    """List loaded server plugins (needs manage roles): count, plugins (name, version, description, permissions, menus, pages, peers, mcp_tools, handlers, field_handlers, libs, ...), failed, warnings. Raises when no plugins are loaded"""
    ...
