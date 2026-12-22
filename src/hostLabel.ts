/**
 * The hosts knot serves spaces at under its wildcard domain. The labels must
 * match knot's internal/util/hostlabel, which also explains them: a label
 * longer than DNS allows has the space's name cut short and ended with a hash,
 * and a username with a dot is written in a form without one.
 */
const maxLabel = 63;
const hashLen = 8;
const dottedMark = '0-';
const maxDotted = 24;

/** FNV-1a, 32 bits, of the name lowercased, in hex. */
function hash(name: string): string {
    let h = 0x811c9dc5;
    for (const b of Buffer.from(name.toLowerCase(), 'utf8')) {
        h = Math.imul(h ^ b, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(hashLen, '0');
}

/** name in at most max characters: as much of it as fits, then a hyphen and its hash. */
function short(name: string, max: number): string {
    const keep = Math.max(Math.min(max - hashLen - 1, name.length), 1);
    return `${name.slice(0, keep).replace(/-+$/, '')}-${hash(name)}`;
}

function userPart(user: string): string {
    user = user.toLowerCase();
    if (!user.includes('.')) {
        return user;
    }
    let name = user.split(/[.-]+/).filter(Boolean).join('-');
    if (name.length > maxDotted) {
        name = name.slice(0, maxDotted).replace(/-+$/, '');
    }
    return `${dottedMark}${name}-${hash(user)}`;
}

/** <user>--<name>--<port>; port is a number, "vnc" or "code". */
export function hostLabel(user: string, name: string, port: string): string {
    user = userPart(user);
    name = name.toLowerCase();
    port = port.toLowerCase();
    const full = `${user}--${name}--${port}`;
    return full.length <= maxLabel ? full : `${user}--${short(name, maxLabel - user.length - port.length - 4)}--${port}`;
}

/** <name>--<port>, the first label under a user's own subdomain. */
export function userHostLabel(name: string, port: string): string {
    name = name.toLowerCase();
    port = port.toLowerCase();
    const full = `${name}--${port}`;
    return full.length <= maxLabel ? full : `${short(name, maxLabel - port.length - 2)}--${port}`;
}

/** The host for a label under a wildcard domain such as "*.knot.example.com", which can have a port. */
export function wildcardHost(wildcard: string, label: string): string {
    return `${label}.${wildcard.replace(/^\*?\.?/, '')}`;
}
