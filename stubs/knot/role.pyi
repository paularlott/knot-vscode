"""Manage roles."""
import builtins
from typing import Any
def list() -> builtins.list[dict[str, Any]]:
    """List all roles"""
    ...
def get(role_id: str) -> dict[str, Any]:
    """Get role by ID (UUID only)"""
    ...
def create(name: str, permissions: builtins.list[int] | None = ..., plugin_permissions: builtins.list[str] | None = ...) -> str:
    """Create a new role and return its ID. permissions are built-in permission IDs (the knot.permission constants); plugin_permissions are qualified grants such as "plugin.metrics.read" (see knot.permission.list_plugin())"""
    ...
def update(role_id: str, name: str | None = ..., permissions: builtins.list[int] | None = ..., plugin_permissions: builtins.list[str] | None = ...) -> bool:
    """Update role properties; arguments left as None keep their current values. permissions and plugin_permissions are as for create()"""
    ...
def delete(role_id: str) -> bool:
    """Delete a role by UUID"""
    ...
