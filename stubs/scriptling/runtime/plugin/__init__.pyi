"""
Scriptling Runtime Plugin Library - Type stubs for IntelliSense support.

Declare a script as a Scriptling plugin server. When ``runtime.start_server()``
is called the CLI switches from the plain JSON-RPC loop to the full Scriptling
plugin protocol so that clients can load the script with ``scriptling=True``
and receive auto-generated proxy libraries.

Available in the **agent variant** of scriptling only. Everything must be
declared before ``runtime.start_server()``: later calls have no effect.

Example::

    import scriptling.runtime.plugin as plugin_srv
    import scriptling.runtime as runtime

    plugin_srv.serve("myservice", "1.0", "My service")
    plugin_srv.register_function("greet", "handlers.greet")
    plugin_srv.register_constant("VERSION", "1.0.0")
    plugin_srv.register_class("handlers.Config")
    runtime.start_server()
"""

from typing import Any, Callable, TypeVar, overload

_F = TypeVar("_F", bound=Callable[..., Any])
_C = TypeVar("_C", bound=type)


def serve(name: str, version: str = "", description: str = "", /, *, metadata: dict[str, Any] = ...) -> None:
    """
    Declare this script as a Scriptling plugin server.

    Parameters:
        name:        Library name (e.g. ``"myservice"``). Clients import it as
                     ``plugin.myservice``.
        version:     Optional version string (e.g. ``"1.0.0"``).
        description: Optional human-readable description.
        metadata:    Optional manifest data for the host, carried as given in
                     the plugin handshake. Scriptling never interprets it.
    """
    ...


@overload
def register_function(fn: _F, /) -> _F: ...
@overload
def register_function(name: str, /) -> Callable[[_F], _F]: ...
@overload
def register_function(name: str, handler: str, /) -> None:
    """
    Register a function for the plugin server, or use as a decorator:
    ``@register_function("add")``, or ``@register_function`` to use the
    function's own name.

    Parameters:
        name:    Function name exposed to plugin clients.
        handler: Handler as ``"library.function"`` string. The handler
                 receives individual positional arguments decoded from the
                 plugin transport. Callable arguments are passed as callback
                 objects; the handler can call them with ``cb(args)``.
                 Callbacks require the stdio transport.
    """
    ...


def register_fetcher(scheme: str, read_handler: str, glob_handler: str = "", /) -> None:
    """
    Serve files from this plugin server, so the host can ask it for
    ``<scheme>://<path>`` sources such as an icon.

    Parameters:
        scheme:       Source scheme to serve (e.g. ``"notes"``); not http,
                      https or file.
        read_handler: ``"library.function"`` called as ``fn(source, path)``.
                      Returns the contents (string or bytes), or ``None`` when
                      there is no such file.
        glob_handler: Optional ``"library.function"`` called as
                      ``fn(source, pattern)``. Returns a list of
                      ``{name, is_dir}`` dicts; without it nothing matches.
    """
    ...


def register_constant(name: str, value: Any, /) -> None:
    """
    Register a constant exported by the plugin server.

    Clients read it as ``plugin.myservice.NAME``.

    Parameters:
        name:  Constant name.
        value: Any JSON-serialisable value.
    """
    ...


@overload
def register_class(cls: _C, /) -> _C: ...
@overload
def register_class(handler: str, /) -> None:
    """
    Register a class exported by the plugin server, or use as a bare
    decorator: ``@register_class``.

    The exposed class name is the class's own (decorator) or the last segment
    of the handler (e.g. ``"mymodule.Config"`` → ``"Config"``). Clients
    instantiate it and call methods; instances are held server-side as remote
    objects.

    Parameters:
        handler: Class as ``"library.ClassName"`` string.
    """
    ...
