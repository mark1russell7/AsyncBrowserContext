import { memoizePromise } from "@mark1russell7/site-pages/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadWithSecondTry } from "./second-try";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("loadWithSecondTry", () => {
    it("loads again after a failure that came before the call", async () => {
        const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("The network is off")).mockResolvedValue("index");
        const stored = memoizePromise(load);
        // The pointer on the search button starts the load, and the click comes before the store drops the rejection
        await expect(stored()).rejects.toThrow("The network is off");
        await vi.advanceTimersByTimeAsync(300);
        const opened = loadWithSecondTry(stored);
        await vi.advanceTimersByTimeAsync(2000);
        await expect(opened).resolves.toBe("index");
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("gives the error of the second failure, and does not start a third load", async () => {
        const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("first")).mockRejectedValue(new Error("second"));
        const result = expect(loadWithSecondTry(memoizePromise(load))).rejects.toThrow("second");
        await vi.advanceTimersByTimeAsync(5000);
        await result;
        expect(load).toHaveBeenCalledTimes(2);
    });
});
