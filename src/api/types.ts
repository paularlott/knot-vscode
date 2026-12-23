// Types mirroring github.com/paularlott/knot/apiclient (Go structs).

export interface CustomFieldValue {
    name: string;
    value: string;
}

/** A custom field definition on a template. */
export interface CustomFieldDef {
    name: string;
    description: string;
    type?: string;
    default?: string;
    required?: boolean;
    options?: string[];
    /** An optional field asked for on create without opting in to the rest. */
    show_on_create?: boolean;
}

export interface AltNameEntry {
    name: string;
    port?: number;
}

export interface SpaceResourceUsage {
    cpu_percent: number;
    memory_used_bytes: number;
    memory_limit_bytes: number;
    disk_used_bytes: number;
    disk_limit_bytes: number;
}

// Lightweight space info as returned by GET /api/spaces (list).
export interface SpaceInfo {
    space_id: string;
    name: string;
    description: string;
    note: string;
    template_name: string;
    template_id: string;
    zone: string;
    username: string;
    user_id: string;
    platform: string;
    shares: string[];
    depends_on: string[];
    has_code_server: boolean;
    has_ssh: boolean;
    has_http_vnc: boolean;
    has_terminal: boolean;
    has_state: boolean;
    is_deployed: boolean;
    is_pending: boolean;
    is_deleting: boolean;
    tcp_ports: Record<string, string>;
    http_ports: Record<string, string>;
    /** URL of each of http_ports, by port number (knot 0.49.0 and later). */
    http_urls?: Record<string, string>;
    /** The port the space's host without a port opens; empty when none. */
    default_http_port?: string;
    /** URL of the space's default web port; empty when none. */
    default_url?: string;
    /** True when the space's URLs take the per-user form <space>.<user>.<domain>. */
    user_subdomains?: boolean;
    update_available: boolean;
    is_remote: boolean;
    has_vscode_tunnel: boolean;
    vscode_tunnel_name: string;
    started_at: string;
    icon_url: string;
    healthy: boolean;
    node_hostname: string;
    stack: string;
    pool_id: string;
    pool_name: string;
    alt_names: AltNameEntry[];
    custom_fields: CustomFieldValue[];
    resource_usage?: SpaceResourceUsage;
}

export interface SpaceInfoList {
    count: number;
    spaces: SpaceInfo[];
}

// Full space definition as returned by GET /api/spaces/{id}.
export interface SpaceDefinition extends SpaceInfo {
    shell: string;
    has_ever_started: boolean;
    created_at: string;
    created_at_formatted: string;
    startup_script_id: string;
    node_id: string;
}

export interface SpaceRequest {
    name: string;
    description?: string;
    template_id: string;
    shell?: string;
    user_id?: string;
    alt_names?: AltNameEntry[];
    icon_url?: string;
    custom_fields?: CustomFieldValue[];
    selected_node_id?: string;
    startup_script_id?: string;
    depends_on?: string[];
    stack?: string;
    /** The prefix of a stack's space names; only read on create. */
    stack_prefix?: string;
}

export interface CreateSpaceResponse {
    status: boolean;
    space_id: string;
    /** Set for a bridged KVM space made without an IP address: it can't start until it has one. */
    requires_ip?: boolean;
}

export interface RunCommandRequest {
    command: string;
    args?: string[];
    timeout?: number;
    workdir?: string;
}

export interface RunCommandResponse {
    output: string;
    success: boolean;
    error: string;
}

export interface ReadFileRequest {
    path: string;
}

export interface ReadFileResponse {
    success: boolean;
    content: string;
    size: number;
    error: string;
}

export interface WriteFileRequest {
    path: string;
    content: string;
}

export interface WriteFileResponse {
    success: boolean;
    bytes_written: number;
    error: string;
}

export interface UserResponse {
    user_id: string;
    username: string;
    email: string;
    service_password: string;
    roles: string[];
    groups: string[];
    active: boolean;
    max_spaces: number;
    compute_units: number;
    storage_units: number;
    ssh_public_key: string;
    ssh_private_key: string;
    github_username: string;
    preferred_shell: string;
    timezone: string;
    current: boolean;
    last_login_at?: string;
    created_at: string;
    updated_at: string;
}

export interface ServerInfo {
    /** Whether file storage is enabled on this server (absent on older servers). */
    files_enabled?: boolean;
    /** knot server version string. */
    version: string;
    /** Server wildcard domain for space web-port URLs (e.g. "*.knot.example.com"). */
    wildcard_domain: string;
    /** Server tunnel domain as a dot-prefixed suffix (e.g. ".tunnel.example.com"), appended straight after a tunnel name. */
    tunnel_domain: string;
}

export interface Template {
    template_id: string;
    name: string;
    description: string;
    platform: string;
    active: boolean;
    icon_url: string;
    usage: number;
    deployed: number;
    custom_fields?: CustomFieldDef[];
    [key: string]: unknown;
}

export interface TemplateList {
    count: number;
    templates: Template[];
}

export interface ApiError {
    error: string;
}

// ---- Stack definitions ----

export interface StackDefCustomField {
    name: string;
    value: string;
}

export interface StackDefPortForward {
    to_space: string;
    local_port: number;
    remote_port: number;
}

export interface StackDefSpace {
    name: string;
    template_id: string;
    description: string;
    shell: string;
    startup_script_id?: string;
    depends_on: string[];
    custom_fields: StackDefCustomField[];
    port_forwards: StackDefPortForward[];
}

export interface StackDefinitionInfo {
    stack_definition_id: string;
    user_id?: string;
    name: string;
    description: string;
    icon_url?: string;
    active: boolean;
    scope?: string;
    groups?: string[];
    zones?: string[];
    spaces: StackDefSpace[];
    is_managed?: boolean;
    [key: string]: unknown;
}

export interface StackDefinitionList {
    count: number;
    stack_definitions: StackDefinitionInfo[];
}

// ---- Port forwarding (space-io) ----

export interface PortForwardRequest {
    local_port: number;
    space: string;
    remote_port: number;
    persistent: boolean;
}

export interface PortApplyRequest {
    forwards: PortForwardRequest[];
}

// --- Pools ---

export interface PoolUtilization {
    combined_rps: number;
    method_rps: number;
    http_rps: number;
    tcp_rps: number;
    method_inflight: number;
    avg_cpu_percent: number;
    avg_memory_percent: number;
}

export interface PoolMemberInfo {
    space_id: string;
    name: string;
    state: string;
    combined_rps: number;
    method_rps: number;
    http_rps: number;
    tcprps: number;
    method_inflight: number;
    cpu_percent: number;
    memory_percent: number;
    healthy: boolean;
    is_pending: boolean;
    is_deleting: boolean;
    is_deployed: boolean;
    /** "" = free, "active" = exclusively leased, "draining" = lease ended, waiting for in-flight work. */
    lease_state?: string;
    lease_holder?: string;
    lease_expires_at?: string | null;
}

export interface PoolInfo {
    pool_id: string;
    name: string;
    template_id: string;
    startup_script_id: string;
    desired_count: number;
    alive_members: number;
    active: boolean;
    /** Lease maximum in seconds: 0 = leases disabled, -1 = no timeout. */
    lease_max_time: number;
    /** 0 = extending forbidden, -1 = unlimited. */
    lease_max_extensions: number;
    utilization: PoolUtilization;
    members: PoolMemberInfo[];
}

export interface PoolList {
    count: number;
    pools: PoolInfo[];
}

// ---- File storage ----

export interface FileBucketInfo {
    /** Fixed for the life of the bucket, whatever its name; change events name buckets by it. */
    id: string;
    /** Full name, "<owner>--<name>": what the file endpoints take. */
    name: string;
    /** The short name for the caller's own buckets, else the full name. */
    display_name: string;
    owner_name: string;
    /** The caller's access: "owner", "write" or "read". */
    access: string;
    size: number;
    count: number;
}

export interface FileBucketList {
    buckets: FileBucketInfo[];
}

export interface FileObjectInfo {
    key: string;
    size: number;
    etag: string;
    modified_at: string;
}

export interface FileChange extends FileObjectInfo {
    /** Set for a file that was deleted, which carries only key and modified_at. */
    deleted?: boolean;
}

/** A page of a bucket's change feed. */
export interface FileChangeList {
    changes: FileChange[];
    /** Continues the feed after these changes. */
    cursor: string;
    /** More changes are waiting: ask again at once. */
    more: boolean;
    /** The cursor can no longer be followed: start again without one. */
    reset: boolean;
}

export interface FileObjectList {
    objects: FileObjectInfo[];
    prefixes: string[];
    is_truncated: boolean;
    next: string;
}
