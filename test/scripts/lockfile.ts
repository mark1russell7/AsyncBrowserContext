/**
 * The reads of `pnpm-lock.yaml` (lockfile version 9) that the dependency checks use. These functions read only the
 * two parts that the checks need: the dependencies of the root importer and the dependencies of each snapshot.
 */

/** The copy of a shared package that the owner package uses and the copy that the user package uses. */
export interface CopyMismatch {
    /** The name of the shared package, for example `@babel/types`. */
    readonly name : string;
    /** The version that the owner package uses, or `undefined` if the owner does not use it. */
    readonly owner : string | undefined;
    /** The version that the user package uses, or `undefined` if the user does not use it. */
    readonly user : string | undefined;
}

/** The rule that two direct dependencies use one copy of each shared package. */
export interface OneCopyRule {
    /** The direct dependency that gives the types to the source, for example `@babel/core`. */
    readonly owner : string;
    /** The direct dependency that gets those types from the source, for example `@babel/helper-module-imports`. */
    readonly user : string;
    /** The packages that the two dependencies must share. */
    readonly shared : readonly string[];
}

const unquote = (text : string) : string => text.trim().replace(/^'(.*)'$/u, "$1");

/** This function removes the peer suffix of a version: `8.0.6(@babel/core@8.1.0)` becomes `8.0.6`. */
export function plainVersion(version : string) : string {
    const start = version.indexOf("(");
    return start === -1 ? version : version.slice(0, start);
}

/**
 * This function gives the lines of the document that holds the dependencies of the repository. pnpm 12 writes two YAML
 * documents in `pnpm-lock.yaml`: the first one holds pnpm itself, and the last one holds the dependencies. The file of
 * an earlier pnpm version has one document.
 */
function documentLines(lock : string) : readonly string[] {
    const lines = lock.split("\n");
    return lines.slice(lines.lastIndexOf("---") + 1);
}

/** This function gives the lines of a top-level section of the lockfile, with no header line. */
function sectionLines(lines : readonly string[], header : string) : readonly string[] {
    const start = lines.indexOf(`${header}:`);
    if (start === -1) {
        return [];
    }
    const end = lines.findIndex((line, index) => index > start && /^\S/u.test(line));
    return lines.slice(start + 1, end === -1 ? lines.length : end);
}

/** This function gives the lines of a block at an indent, with no header line. */
function blockLines(lines : readonly string[], indent : number, key : string) : readonly string[] {
    const pad = " ".repeat(indent);
    const start = lines.findIndex((line) => line.startsWith(pad) && !line.startsWith(`${pad} `) && unquote(line.slice(0, -1)) === key && line.endsWith(":"));
    if (start === -1) {
        return [];
    }
    const deeper = `${pad} `;
    const end = lines.findIndex((line, index) => index > start && line.length > 0 && !line.startsWith(deeper));
    return lines.slice(start + 1, end === -1 ? lines.length : end);
}

/** This function gives the resolved version of a direct dependency of the root importer, with its peer suffix. */
export function importerVersion(lock : string, name : string) : string | undefined {
    const root = blockLines(sectionLines(documentLines(lock), "importers"), 2, ".");
    for (const group of ["dependencies", "devDependencies", "optionalDependencies"]) {
        const entry = blockLines(blockLines(root, 4, group), 6, name);
        const line = entry.find((text) => text.trim().startsWith("version:"));
        if (line !== undefined) {
            return line.trim().slice("version:".length).trim();
        }
    }
    return undefined;
}

/** This function gives the dependencies of a snapshot (`<name>@<version>`) as a map of names to plain versions. */
export function snapshotDependencies(lock : string, key : string) : ReadonlyMap<string, string> {
    const entry = blockLines(sectionLines(documentLines(lock), "snapshots"), 2, key);
    const result = new Map<string, string>();
    for (const group of ["dependencies", "optionalDependencies"]) {
        for (const line of blockLines(entry, 4, group)) {
            const colon = line.lastIndexOf(": ");
            if (colon !== -1) {
                result.set(unquote(line.slice(0, colon)), plainVersion(line.slice(colon + 2).trim()));
            }
        }
    }
    return result;
}

/**
 * This function gives each shared package that the owner and the user resolve to different copies. TypeScript compares
 * two copies of `@babel/types` member by member. That comparison gives the error TS2769, or it uses all of the heap.
 */
export function copyMismatches(lock : string, rule : OneCopyRule) : readonly CopyMismatch[] {
    const ownerVersion = importerVersion(lock, rule.owner);
    const userVersion = importerVersion(lock, rule.user);
    if (ownerVersion === undefined || userVersion === undefined) {
        throw new Error(`pnpm-lock.yaml has no direct dependency ${ownerVersion === undefined ? rule.owner : rule.user}`);
    }
    const owner = snapshotDependencies(lock, `${rule.owner}@${ownerVersion}`);
    const user = snapshotDependencies(lock, `${rule.user}@${userVersion}`);
    return rule.shared
        .map((name) => ({ name, owner : owner.get(name), user : user.get(name) }))
        .filter((copy) => copy.owner !== copy.user);
}
