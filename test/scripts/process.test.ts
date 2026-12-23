import { afterEach, describe, expect, it } from "vitest";
import { BROWSER_HOST, freePort } from "../vitest/free-port.js";
import { addressOf, startProcess, stopProcess, waitForServer, withServer, within, type StartedProcess } from "./process.js";

/** The processes of a test. Each test stops its processes, also when it fails. */
const started : StartedProcess[] = [];

/** This function starts Node.js with the script `code`. */
function node(code : string) : StartedProcess {
    const server = startProcess(process.execPath, ["-e", code], { cwd : process.cwd() });
    started.push(server);
    return server;
}

/** The code of an HTTP server that takes a port of the operating system and writes its address. */
const SERVER = `
    const server = require("node:http").createServer((request, response) => response.end("ok"));
    server.listen(0, "${BROWSER_HOST}", () => console.log(\`listening on http://${BROWSER_HOST}:\${server.address().port}/\`));
`;

/** This function waits until the output of `server` has `text`. */
async function outputHas(server : StartedProcess, text : string) : Promise<void> {
    while (!server.output().includes(text)) {
        if (await within(server.ended, 20) !== undefined) {
            throw new Error(`The process ended without "${text}" in its output: ${server.output()}`);
        }
    }
}

afterEach(async () => {
    await Promise.all(started.splice(0).map((server) => stopProcess(server, 2_000)));
});

describe("the server process of a test script", () => {
    it("rejects immediately with the output when the server ends before it answers", async () => {
        const url = `http://${BROWSER_HOST}:${await freePort()}/`;
        const server = node("console.log('starting'); console.error('the build output is missing'); process.exit(3);");
        const start = Date.now();
        const error : unknown = await waitForServer(server, url, 60_000).catch((reason : unknown) => reason);
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toContain(`The server ended before it answered on ${url} (exit code 3)`);
        expect((error as Error).message).toContain("the build output is missing");
        expect(Date.now() - start).toBeLessThan(30_000);
    });

    it("waits until the server answers, then stops it", async () => {
        const server = node(SERVER);
        await waitForServer(server, await addressOf(server));
        expect(await stopProcess(server)).toBe(true);
        expect(server.child.exitCode !== null || server.child.signalCode !== null).toBe(true);
    });

    it("rejects with the output when the server does not answer in time", async () => {
        const url = `http://${BROWSER_HOST}:${await freePort()}/`;
        const server = node("console.log('compiling'); setInterval(() => undefined, 1000);");
        await outputHas(server, "compiling");
        await expect(waitForServer(server, url, 300)).rejects.toThrow(/did not answer on .* in 300 ms\. The output of the server:\ncompiling/);
    });

    it("gives the address also when the server writes it in color and in two parts", async () => {
        const server = node("process.stdout.write('Local: http://127.0.0.1:\\u001b[1m43'); setTimeout(() => process.stdout.write('21\\u001b[22m/'), 200); setInterval(() => undefined, 1000);");
        expect(await addressOf(server)).toBe("http://127.0.0.1:4321/");
    });

    it("rejects with the output when the server ends before it gives its address", async () => {
        const server = node("console.error('the build output is missing'); process.exit(3);");
        await expect(addressOf(server)).rejects.toThrow(/ended before it gave its address \(exit code 3\)\. The output of the server:\nthe build output is missing/);
    });

    it("rejects with the output when the server gives no address in time", async () => {
        const server = node("console.log('compiling'); setInterval(() => undefined, 1000);");
        await outputHas(server, "compiling");
        await expect(addressOf(server, 200)).rejects.toThrow(/gave no address in 200 ms\. The output of the server:\ncompiling/);
    });

    it.skipIf(process.platform === "win32")("stops a process that does not end at SIGTERM with SIGKILL (POSIX: Windows ends each process at kill)", async () => {
        const server = node("process.on('SIGTERM', () => undefined); setInterval(() => undefined, 1000); console.log('ready');");
        await outputHas(server, "ready");
        expect(await stopProcess(server, 300)).toBe(true);
        expect(server.child.signalCode).toBe("SIGKILL");
    });

    it("gives true for a process that already ended", async () => {
        const server = node("process.exit(0);");
        expect(await server.ended).toBe("exit code 0");
        expect(await stopProcess(server)).toBe(true);
    });

    it("withServer gives the result of use, and stops the server also when use throws", async () => {
        const first = node(SERVER);
        expect(await withServer(first, async (address) => (await fetch(address)).text())).toBe("ok");
        expect(await within(first.ended, 0)).toBeDefined();
        const second = node(SERVER);
        await expect(withServer(second, () => Promise.reject(new Error("the page failed")))).rejects.toThrow("the page failed");
        expect(await within(second.ended, 0)).toBeDefined();
    });

    it("gives the spawn error when the program does not exist", async () => {
        const server = startProcess("a-program-that-does-not-exist-abc", [], { cwd : process.cwd() });
        expect(await server.ended).toMatch(/^spawn error: /);
        expect(await stopProcess(server)).toBe(true);
    });
});
