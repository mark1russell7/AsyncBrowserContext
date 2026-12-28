import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { copyMismatches, importerVersion, plainVersion, snapshotDependencies, type OneCopyRule } from "./lockfile.js";

/**
 * The source gives the `NodePath` of `@babel/core` to `addNamed` of `@babel/helper-module-imports`. Thus the two
 * packages must use one copy of `@babel/types` and `@babel/traverse`. With two copies, `tsc` stops with TS2769 or
 * at the heap limit.
 */
const BABEL : OneCopyRule = {
    owner : "@babel/core",
    user : "@babel/helper-module-imports",
    shared : ["@babel/types", "@babel/traverse"],
};

const lock = (core : string, typesOfImports : string) : string => [
    "lockfileVersion: '9.0'",
    "",
    "importers:",
    "",
    "  .:",
    "    dependencies:",
    "      '@babel/core':",
    "        specifier: ^8.0.7",
    `        version: ${core}`,
    "      '@babel/helper-module-imports':",
    "        specifier: ^8.0.0",
    "        version: 8.0.0",
    "      '@babel/plugin-transform-async-to-generator':",
    "        specifier: ^8.0.1",
    `        version: 8.0.1(@babel/core@${core})`,
    "",
    "packages:",
    "",
    `  '@babel/core@${core}':`,
    "    resolution: {integrity: sha512-x}",
    "",
    "snapshots:",
    "",
    `  '@babel/core@${core}':`,
    "    dependencies:",
    "      '@babel/traverse': 8.1.8",
    "      '@babel/types': 8.1.8",
    "      json5: 2.2.3",
    "",
    "  '@babel/helper-module-imports@8.0.0':",
    "    dependencies:",
    `      '@babel/traverse': ${typesOfImports}`,
    `      '@babel/types': ${typesOfImports}`,
    "",
    "  '@babel/types@8.1.8':",
    "    dependencies:",
    "      '@babel/helper-string-parser': 8.1.8",
    "",
].join("\n");

/** The first document of the lockfile of pnpm 12, which holds pnpm itself. */
const PNPM_DOCUMENT = [
    "---",
    "lockfileVersion: '9.0'",
    "",
    "importers:",
    "",
    "  .:",
    "    packageManagerDependencies:",
    "      pnpm:",
    "        specifier: 12.30.1",
    "        version: 12.30.1",
    "",
    "snapshots:",
    "",
    "  'pnpm@12.30.1': {}",
    "",
    "---",
    "",
].join("\n");

describe("the reads of pnpm-lock.yaml", () => {
    it("gives the version of a direct dependency, with its peer suffix", () => {
        expect(importerVersion(lock("8.1.8", "8.1.8"), "@babel/core")).toBe("8.1.8");
        expect(importerVersion(lock("8.1.8", "8.1.8"), "@babel/plugin-transform-async-to-generator")).toBe("8.0.1(@babel/core@8.1.8)");
        expect(importerVersion(lock("8.1.8", "8.1.8"), "react")).toBeUndefined();
    });

    it("removes the peer suffix of a version", () => {
        expect(plainVersion("8.0.1(@babel/core@8.1.8)")).toBe("8.0.1");
        expect(plainVersion("8.1.8")).toBe("8.1.8");
    });

    it("gives the dependencies of a snapshot", () => {
        expect([...snapshotDependencies(lock("8.1.8", "8.1.2"), "@babel/helper-module-imports@8.0.0")]).toEqual([
            ["@babel/traverse", "8.1.2"],
            ["@babel/types", "8.1.2"],
        ]);
        expect(snapshotDependencies(lock("8.1.8", "8.1.2"), "@babel/missing@1.0.0").size).toBe(0);
    });

    it("reads the last document of a lockfile of pnpm 12", () => {
        const text = PNPM_DOCUMENT + lock("8.1.8", "8.1.2");
        expect(importerVersion(text, "@babel/core")).toBe("8.1.8");
        expect(snapshotDependencies(text, "@babel/helper-module-imports@8.0.0").get("@babel/types")).toBe("8.1.2");
        expect(copyMismatches(text, BABEL).map((copy) => copy.name)).toEqual(["@babel/types", "@babel/traverse"]);
    });

    it("finds no mismatch when the two packages share one copy", () => {
        expect(copyMismatches(lock("8.1.8", "8.1.8"), BABEL)).toEqual([]);
    });

    it("finds each shared package with two copies (the npm patch group of 2026-12-19)", () => {
        expect(copyMismatches(lock("8.1.8", "8.1.2"), BABEL)).toEqual([
            { name : "@babel/types", owner : "8.1.8", user : "8.1.2" },
            { name : "@babel/traverse", owner : "8.1.8", user : "8.1.2" },
        ]);
    });

    it("throws when a package of the rule is not a direct dependency", () => {
        expect(() => copyMismatches(lock("8.1.8", "8.1.8"), { ...BABEL, owner : "@babel/standalone" })).toThrow(/@babel\/standalone/u);
    });
});

describe("the lockfile of the repository", () => {
    it("gives @babel/core and @babel/helper-module-imports one copy of @babel/types and @babel/traverse", () => {
        const text = fs.readFileSync(path.resolve(import.meta.dirname, "../../pnpm-lock.yaml"), "utf8");
        // On a failure, run `pnpm dedupe` and commit pnpm-lock.yaml.
        expect(copyMismatches(text, BABEL)).toEqual([]);
    });
});
