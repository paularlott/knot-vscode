"""Knot event functions.

emit() raises custom events from scripts in a space, MCP tools and scripts
run elsewhere; sink scripts don't have it.
Server-side (sink scripts only): get_*() accessors and metadata functions.
"""
from typing import Any

# Emit a custom event (available everywhere but sink scripts)
def emit(event_type: str, payload: dict[str, Any] | None = ...) -> bool:
    """Emit a custom event and return True; the 'custom.' prefix is added automatically. From any script or process in a space, restricted or not, it goes through the space's agent and carries the space; elsewhere it goes to the server through knot.apiclient as your own event, with no space. Raises when it isn't delivered, with the reason given, such as the server's refusal in a restricted space whose template does not enable events. Not available in sink scripts."""
    ...

# Server-side: payload accessors (available in sink scripts only)
def get_string(name: str, /, default: str = "") -> str:
    """Get a payload parameter as string (sink scripts only)"""
    ...
def get_int(name: str, /, default: int = 0) -> int:
    """Get a payload parameter as integer (sink scripts only)"""
    ...
def get_bool(name: str, /, default: bool = False) -> bool:
    """Get a payload parameter as boolean (sink scripts only)"""
    ...
def get_list(name: str, /, default: list[Any] | None = None) -> list[Any]:
    """Get a payload parameter as list (sink scripts only)"""
    ...
def get_dict(name: str, /, default: dict[str, Any] | None = None) -> dict[str, Any]:
    """Get a payload parameter as dict (sink scripts only)"""
    ...

# Server-side: metadata functions (available in sink scripts only)
def type() -> str:
    """Get the event type string (sink scripts only)"""
    ...
def id() -> str:
    """Get the event UUIDv7 id (sink scripts only)"""
    ...
def ts() -> str:
    """Get when the event was raised, an RFC 3339 string in UTC (sink scripts only)"""
    ...
def space() -> dict[str, Any]:
    """Get the source space: id, name, default_url (its default web port's URL) and urls (as space_urls() returns); name and URLs are empty for an event with no space (sink scripts only)"""
    ...
def space_urls() -> dict[str, str]:
    """Get the URL of each web (http or https) port the source space's template declares, by port name; empty without a wildcard domain (sink scripts only)"""
    ...
def actor() -> dict[str, Any]:
    """Get the actor dict with id, username, kind (sink scripts only)"""
    ...
def custom() -> dict[str, str]:
    """Get custom fields dict (sink scripts only)"""
    ...
