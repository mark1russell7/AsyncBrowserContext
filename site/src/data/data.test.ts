import { readFileSync } from "node:fs";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { createHttpDataSource, createMemoryDataSource } from "./source";
import type { SiteDataName } from "./types";
import { validateDataFile } from "./validate";

/** The files in public/data. Vite does not let a module import a file of the public folder, so the test reads them. */
function dataFile(name : SiteDataName) : unknown {
    return JSON.parse(readFileSync(new URL(`../../public/data/${name}.json`, import.meta.url), "utf8")) as unknown;
}

const probes = dataFile("probes");
const bench = validateDataFile("bench", dataFile("bench"));

const MUTATION = { generated : "x", rows : [{ mutant : "m1", description : "d", suite : "old", passed : 1, total : 2 }] };
const STRYKER = { score : 90, killed : 9, survived : 1, timeout : 0, noCoverage : 0, total : 10, scope : ["src/a.ts"] };

describe("data files", () => {
    it("accepts each file in public/data", () => {
        expect(validateDataFile("probes", probes).probes.length).toBeGreaterThan(0);
        expect(validateDataFile("mutation", dataFile("mutation")).rows.length).toBeGreaterThan(0);
        expect(validateDataFile("browsers", dataFile("browsers")).rows.length).toBeGreaterThan(0);
        expect(bench.rows.length).toBeGreaterThan(0);
        expect(validateDataFile("size", dataFile("size")).transform.length).toBeGreaterThan(0);
        expect(validateDataFile("browser-bench", dataFile("browser-bench")).rows.length).toBeGreaterThan(0);
    });

    it("gives the first problem of a file with an incorrect shape", () => {
        expect(() => validateDataFile("probes", [])).toThrow("is not an object");
        expect(() => validateDataFile("probes", { probes : [] })).toThrow("no \"generated\" time");
        expect(() => validateDataFile("mutation", { generated : "x", rows : [{ mutant : "m1" }] })).toThrow("row 1 has no string \"description\"");
        expect(() => validateDataFile("bench", { generated : "x", rows : [] })).toThrow("no \"environment\"");
    });

    it("refuses a value that the types do not have", () => {
        const probe = { id : "P1", scenario : "s", before : "a", after : "b", status : "fixed" };
        expect(() => validateDataFile("probes", { generated : "x", probes : [{ ...probe, status : "broken" }] })).toThrow("row 1 has the \"status\" \"broken\"");
        expect(() => validateDataFile("probes", { generated : "x", probes : [{ ...probe, rule : 4 }] })).toThrow("\"rule\" that is not text");
        expect(validateDataFile("probes", { generated : "x", probes : [{ ...probe, status : "correct", rule : "C4" }] }).probes).toHaveLength(1);
        expect(() => validateDataFile("mutation", { ...MUTATION, rows : [{ ...MUTATION.rows[0], suite : "newer" }] })).toThrow("\"suite\" \"newer\"");
    });

    it("examines the optional Stryker summary of the mutation file", () => {
        expect(validateDataFile("mutation", MUTATION).stryker).toBeUndefined();
        expect(validateDataFile("mutation", { ...MUTATION, stryker : STRYKER }).stryker).toEqual(STRYKER);
        expect(() => validateDataFile("mutation", { ...MUTATION, stryker : [] })).toThrow("\"stryker\" is not an object");
        expect(() => validateDataFile("mutation", { ...MUTATION, stryker : { ...STRYKER, score : "90%" } })).toThrow("\"stryker\" has no number \"score\"");
        expect(() => validateDataFile("mutation", { ...MUTATION, stryker : { ...STRYKER, scope : [1] } })).toThrow("\"stryker.scope\" is not a list");
    });

    it("examines the entries of the size file and the environment of the bench file", () => {
        const bundle = { minifiedBytes : 3, gzipBytes : 2, brotliBytes : 1 };
        const row = { name : "ky", version : "2.2.0", kind : "HTTP client", asyncFunctions : 2, native : bundle, transformed : bundle, transformedWithoutNames : bundle, loweredEs2016 : bundle };
        const size = { generated : "x", entries : ["a"], ...bundle, vite : "8.3.4", zone : { version : "0.16.3", ...bundle }, transform : [row] };
        expect(validateDataFile("size", size).entries).toEqual(["a"]);
        expect(() => validateDataFile("size", { ...size, vite : undefined })).toThrow("has no text \"vite\"");
        expect(() => validateDataFile("size", { ...size, zone : bundle })).toThrow("\"zone\" has no text \"version\"");
        expect(() => validateDataFile("size", { ...size, transform : [{ ...row, loweredEs2016 : undefined }] })).toThrow("row 1 has no \"loweredEs2016\"");
        expect(() => validateDataFile("size", { ...size, transform : [{ ...row, native : { ...bundle, gzipBytes : "2" } }] })).toThrow("row 1, \"native\" has no number \"gzipBytes\"");
        expect(() => validateDataFile("size", { ...size, entries : "a" })).toThrow("\"entries\" is not a list");
        expect(() => validateDataFile("size", { ...size, gzipBytes : null })).toThrow("has no number \"gzipBytes\"");
        expect(() => validateDataFile("bench", { generated : "x", environment : { node : "v24", os : "Linux" }, rows : [] })).toThrow("\"environment\" has no text \"cpu\"");
        expect(() => validateDataFile("bench", { generated : "x", environment : { node : "v24", os : "Linux", cpu : "x" }, rows : [{ benchmark : "b", plainMs : 1, transformOnlyMs : null, libraryMs : 2 }] }))
            .toThrow("row 1 has no number \"transformOnlyMs\"");
    });

    it("examines the rows of the browser benchmark", () => {
        const file = { generated : "x", count : 50_000, runs : 7, minRunMs : 100, rows : [{ engine : "WebKit", version : "27.2", workload : "then chain", ms : { Native : 2, "Babel helper" : 1.9, Library : 3 } }] };
        expect(validateDataFile("browser-bench", file).rows).toHaveLength(1);
        expect(() => validateDataFile("browser-bench", { ...file, runs : undefined })).toThrow("has no number \"runs\"");
        expect(() => validateDataFile("browser-bench", { ...file, rows : [{ ...file.rows[0], ms : { Native : 2, Library : 3 } }] })).toThrow("row 1, \"ms\" has no number \"Babel helper\"");
    });
});

describe("data sources", () => {
    it("loads each file one time from the base URL", async () => {
        const urls : string[] = [];
        const source = createHttpDataSource("/AsyncBrowserContext/", (url) => {
            urls.push(url);
            return Promise.resolve({ ok : true, status : 200, json : () => Promise.resolve(probes) });
        });
        await source.load("probes");
        await source.load("probes");
        expect(urls).toEqual(["/AsyncBrowserContext/data/probes.json"]);
    });

    it("gives an error for a failed load, keeps it for one second, and then loads the file again", async () => {
        vi.useFakeTimers();
        onTestFinished(() => { vi.useRealTimers(); });
        let attempts = 0;
        const source = createHttpDataSource("/", () => {
            attempts++;
            return Promise.resolve(attempts === 1
                ? { ok : false, status : 404, json : () => Promise.resolve(null) }
                : { ok : true, status : 200, json : () => Promise.resolve(bench as unknown) });
        });
        await expect(source.load("bench")).rejects.toThrow("HTTP 404");
        // A component that reads the error with `use()` gets the same promise, so the load does not start again with no end
        await expect(source.load("bench")).rejects.toThrow("HTTP 404");
        expect(attempts).toBe(1);
        vi.advanceTimersByTime(1000);
        await expect(source.load("bench")).resolves.toMatchObject({ rows : bench.rows });
    });

    it("gives an error for a file that the memory source does not have", async () => {
        await expect(createMemoryDataSource({}).load("bench")).rejects.toThrow("There is no file data/bench.json");
    });
});
