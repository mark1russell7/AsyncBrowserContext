import { describe, expect, it, vi } from "vitest";
import { AsyncLocalStorage } from "./async-local-storage.js";
import { asyncGenerator, bindGenerator, coroutine } from "./coroutine.js";
import { addCallbackHook } from "./hooks.js";
import { Snapshot } from "./snapshot.js";
import { bindOneArgument, bindToFrame, createFrame, enter, findValue, getOrCreateStore, NOT_FOUND, store, type ContextStore, type Frame } from "./store.js";
import { enterValue, Variable } from "./variable.js";

describe("the context store", () => {
    it("is one object on globalThis with a Symbol.for key, which code cannot replace", () => {
        const key = Symbol.for("async-browser-context/store/v1");
        expect((globalThis as unknown as Record<symbol, unknown>)[key]).toBe(store);
        const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
        expect(descriptor?.writable).toBe(false);
        expect(descriptor?.configurable).toBe(false);
        expect(descriptor?.enumerable).toBe(false);
    });

    it("makes a store with the root frame for a global object without a store, and gives the same store later", () => {
        const holder = {};
        const created = getOrCreateStore(holder);
        expect(created.current).toBe(created.root);
        expect(created.idle).toBe(created.root);
        expect(created.root.parent).toBeNull();
        expect(Object.isFrozen(created.root)).toBe(true);
        expect(Object.prototype.hasOwnProperty.call(created, "hooks")).toBe(true);
        expect(created.inHook).toBe(false);
        expect(created.oldCopyPatches).toBeUndefined();
        expect(Object.getOwnPropertyDescriptor(holder, Symbol.for("async-browser-context/store/v1"))).toEqual({ value : created, writable : false, enumerable : false, configurable : false });
        expect(getOrCreateStore(holder)).toBe(created);
    });

    it("records the patches of a store of version 0.1, which has no hooks, one time", () => {
        const key = Symbol.for("async-browser-context/store/v1");
        const old = { patches : new Set(["timers"]) } as unknown as ContextStore;
        const holder = { [key] : old };
        expect(getOrCreateStore(holder)).toBe(old);
        expect([...(old.oldCopyPatches ?? [])]).toEqual(["timers"]);
        // A patch that the old copy installs later does not change the record
        old.patches.add("events");
        getOrCreateStore(holder);
        expect([...(old.oldCopyPatches ?? [])]).toEqual(["timers"]);
        // The store of version 0.2 and later has the own property hooks
        const newer = { patches : new Set(["timers"]), hooks : undefined } as unknown as ContextStore;
        getOrCreateStore({ [key] : newer });
        expect(newer.oldCopyPatches).toBeUndefined();
    });

    it("replaces a frame of the same variable, so many enterWith() calls do not make a long chain", () => {
        const storage = new AsyncLocalStorage<number>();
        const other = new Variable<string>();
        const depth = (frame : typeof store.current) : number => {
            let count = 0;
            for (let current : typeof frame | null = frame; current !== null; current = current.parent) {
                count++;
            }
            return count;
        };
        other.run("kept", () => {
            const start = depth(store.current);
            storage.run(0, () => {
                for (let index = 1; index <= 1000; index++) {
                    storage.enterWith(index);
                }
                expect(storage.getStore()).toBe(1000);
                expect(other.get()).toBe("kept");
                expect(depth(store.current)).toBe(start + 1);
            });
        });
    });

    it("makes frames that show only their parent", () => {
        const variable = {};
        const frame = createFrame(store.root, variable, "secret");
        expect(frame.parent).toBe(store.root);
        expect(Reflect.ownKeys(frame)).toEqual(["parent"]);
        expect(findValue(frame, variable)).toBe("secret");
        expect(findValue(frame, {})).toBe(NOT_FOUND);
        expect(store.root.parent).toBeNull();
    });

    it("skips the frames of another copy of the library", () => {
        const variable = {};
        const inner = createFrame(store.root, variable, "inner");
        const foreign = { parent : inner };
        expect(findValue(foreign, variable)).toBe("inner");
    });

    it("gives the previous frame from enter()", () => {
        const frame = createFrame(store.root, {}, 0);
        const previous = enter(frame);
        try {
            expect(store.current).toBe(frame);
        } finally {
            enter(previous);
        }
        expect(store.current).toBe(previous);
    });

    it("keeps this, the arguments and the result in bindToFrame and bindOneArgument", () => {
        const frame = createFrame(store.root, {}, 0);
        const many = bindToFrame(frame, function (this : { id : number }, a : number, b : number) : string {
            return `${this.id}:${a + b}:${store.current === frame ? "frame" : "other"}`;
        }, "test");
        const one = bindOneArgument(frame, function (this : { id : number }, a : number) : string {
            return `${this.id}:${a}:${store.current === frame ? "frame" : "other"}`;
        }, "test");
        expect(many.call({ id : 1 }, 2, 3)).toBe("1:5:frame");
        expect(one.call({ id : 4 }, 5)).toBe("4:5:frame");
        expect(store.current).toBe(store.root);
    });

    it("records the native functions before a patch replaces them", () => {
        expect(store.intrinsics.promiseThen).not.toBe(Promise.prototype.then);
        expect(store.intrinsics.Promise).toBe(Promise);
    });
});

describe("Variable lookup", () => {
    it("finds a value in a parent frame that another variable does not hide", () => {
        const variable = new Variable<string>();
        const other = new Variable<string>();
        variable.run("outer", () => {
            other.run("x", () => other.run("y", () => {
                expect(variable.get()).toBe("outer");
                expect(other.get()).toBe("y");
            }));
        });
    });

    it("finds the nearest frame when two frames set the same variable", () => {
        const variable = new Variable<string>();
        const other = new Variable<string>();
        variable.run("far", () => other.run("x", () => variable.run("near", () => other.run("y", () => {
            expect(variable.get()).toBe("near");
        }))));
    });

    it("finds a value behind the frames of two other variables", () => {
        const variable = new Variable<string>();
        const first = new Variable<number>();
        const second = new Variable<number>();
        variable.run("deep", () => first.run(1, () => second.run(2, () => {
            expect(variable.get()).toBe("deep");
            expect(first.get()).toBe(1);
        })));
    });

    it("gives the default value when no frame in the chain sets the variable", () => {
        const variable = new Variable({ defaultValue : "default" });
        const other = new Variable<string>();
        other.run("x", () => other.run("y", () => {
            expect(variable.get()).toBe("default");
        }));
    });

    it("sets a new current frame with enterValue", () => {
        const variable = new Variable<string>();
        const previous = store.current;
        enterValue(variable, "entered");
        try {
            expect(variable.get()).toBe("entered");
            expect(store.current.parent).toBe(previous);
        } finally {
            enter(previous);
        }
    });

    it("records the frame of an enterValue in a task without a wrapper as the idle frame, also in a later task", async () => {
        const variable = new Variable<string>();
        // A native timer has no wrapper, as the evaluation of a module
        const nativeSetTimeout = (store.originals.get(setTimeout) ?? setTimeout) as typeof setTimeout;
        const enterInTask = (value : string) : Promise<Frame> => new Promise((resolve) => nativeSetTimeout(() => {
            enterValue(variable, value);
            resolve(store.current);
        }, 0));
        try {
            const first = await enterInTask("first");
            expect(store.idle).toBe(first);
            const second = await enterInTask("second");
            expect(store.idle).toBe(second);
        } finally {
            // Also in a task without a wrapper: a step of this test sets its previous frame again at its end
            await new Promise<void>((resolve) => nativeSetTimeout(() => {
                store.current = store.root;
                store.idle = store.root;
                resolve();
            }, 0));
        }
    });
});

describe("coroutine", () => {
    it("gives the functions of coroutine and asyncGenerator the name and the length of the source, or the empty name", () => {
        const load = coroutine(function* (_id : number) : Generator<unknown, void, unknown> { /* No steps */ }, "load");
        const rows = asyncGenerator(function* (_from : number, _to : number) : Generator<unknown, void, unknown> { /* No steps */ }, "rows");
        const anonymous = asyncGenerator(function* () : Generator<unknown, void, unknown> { /* No steps */ });
        expect([load.name, load.length, rows.name, rows.length, anonymous.name, anonymous.length]).toEqual(["load", 1, "rows", 2, "", 0]);
    });

    it("gives this and the arguments to the generator function", async () => {
        const run = coroutine(function* (this : { id : number }, a : number) : Generator<unknown, string, unknown> {
            const value = (yield a) as number;
            return `${this.id}:${value}`;
        });
        expect(await run.call({ id : 7 }, 3)).toBe("7:3");
    });

    it("gives a rejected promise when the body throws before the first yield", async () => {
        // eslint-disable-next-line require-yield
        const run = coroutine(function* () : Generator<unknown, never, unknown> {
            throw new Error("early");
        });
        await expect(run()).rejects.toThrow("early");
    });

    it("throws the rejection into the body, and the body can catch it", async () => {
        const run = coroutine(function* () : Generator<unknown, string, unknown> {
            try {
                yield Promise.reject(new Error("stop"));
                return "not caught";
            } catch (error) {
                return (error as Error).message;
            }
        });
        expect(await run()).toBe("stop");
    });

    it("adopts a thenable that the body gives back", async () => {
        const run = coroutine(function* () : Generator<unknown, unknown, unknown> {
            yield null;
            return { then(resolve : (value : string) => void) { resolve("adopted"); } };
        });
        expect(await run()).toBe("adopted");
    });

    it("reads the then property of an awaited thenable in the context of the body", async () => {
        const variable = new Variable<string>();
        let seen : unknown;
        const thenable = {
            get then() {
                seen = variable.get();
                return (resolve : (value : number) => void) => resolve(1);
            },
        };
        const run = coroutine(function* () : Generator<unknown, unknown, unknown> {
            return yield thenable;
        });
        expect(await variable.run("body", () => run())).toBe(1);
        expect(seen).toBe("body");
    });

    it("keeps the store of enterWith in the next steps of the body, as on Node.js", async () => {
        const storage = new AsyncLocalStorage<string>();
        const run = coroutine(function* () : Generator<unknown, unknown, unknown> {
            storage.enterWith("entered");
            yield null;
            return storage.getStore();
        });
        expect(await storage.run("outer", () => run())).toBe("entered");
        expect(store.current).toBe(store.root);
    });
});

describe("bindGenerator", () => {
    it("runs next, throw and return in the context of the creation", () => {
        const variable = new Variable<string>();
        const seen : unknown[] = [];
        function* body() : Generator<number, string, unknown> {
            try {
                seen.push(variable.get());
                yield 1;
                seen.push(variable.get());
                yield 2;
                return "end";
            } finally {
                seen.push(`finally:${variable.get() ?? "none"}`);
            }
        }
        const generator = variable.run("created", () => bindGenerator(body()));
        variable.run("caller", () => {
            generator.next();
            generator.next();
            expect(generator.return("stopped")).toEqual({ value : "stopped", done : true });
            expect(variable.get()).toBe("caller");
        });
        expect(seen).toEqual(["created", "created", "finally:created"]);
    });

    it("keeps the context that the body had at its last yield", () => {
        const storage = new AsyncLocalStorage<string>();
        function* body() : Generator<string | undefined> {
            storage.enterWith("entered");
            yield storage.getStore();
            yield storage.getStore();
        }
        const generator = storage.run("created", () => bindGenerator(body()));
        expect(generator.next().value).toBe("entered");
        expect(generator.next().value).toBe("entered");
        expect(storage.getStore()).toBeUndefined();
    });

    it("inherits from the prototype of the generator", () => {
        function* body() : Generator<number> {
            yield 1;
        }
        const inner = body();
        const bound = bindGenerator(inner);
        // Compare booleans: the formatter of a failed assertion calls the methods of a generator prototype
        expect(Object.getPrototypeOf(bound) === Object.getPrototypeOf(inner)).toBe(true);
        expect(Object.prototype.toString.call(bound)).toBe("[object Generator]");
        expect(bound[Symbol.iterator]() === bound).toBe(true);
        for (const method of ["next", "throw", "return"] as const) {
            const descriptor = Object.getOwnPropertyDescriptor(bound, method);
            expect(descriptor?.writable).toBe(true);
            expect(descriptor?.configurable).toBe(true);
            expect(descriptor?.enumerable).toBe(false);
        }
        expect(bound.next.name).toBe("next");
        expect(bound.throw.name).toBe("throw");
        expect(bound.return.name).toBe("return");
    });
});

describe("callback hooks", () => {
    /** This function starts a callback of the library, so that the hooks operate. */
    const startCallback = () : void => {
        bindToFrame(store.root, () => undefined, "test")();
    };

    it("does not start the hooks again for a wrapper that a hook starts", () => {
        const many = bindToFrame(store.root, () => "many", "test");
        const one = bindOneArgument(store.root, (value : number) => value, "test");
        const results : unknown[] = [];
        let calls = 0;
        const remove = addCallbackHook({
            before() {
                calls++;
                results.push(many(), one(1));
            },
        });
        try {
            startCallback();
        } finally {
            remove();
        }
        expect(calls).toBe(1);
        expect(results).toEqual(["many", 1]);
    });

    it("gives the arguments to the wrappers that a hook makes", () => {
        let many : ((a : number, b : number) => number) | undefined;
        let one : ((value : number) => number) | undefined;
        const remove = addCallbackHook({
            before() {
                many ??= bindToFrame(store.root, (a : number, b : number) => a + b, "test");
                one ??= bindOneArgument(store.root, (value : number) => value * 2, "test");
            },
        });
        try {
            startCallback();
        } finally {
            remove();
        }
        expect([many?.(1, 2), one?.(4)]).toEqual([3, 8]);
    });

    it("gives an error of a hook to process.emitWarning when the host has no reportError", () => {
        vi.stubGlobal("reportError", undefined);
        const errors : unknown[] = [];
        const spy = vi.spyOn(process, "emitWarning").mockImplementation((error : string | Error) => { errors.push(error); });
        const error = new Error("hook");
        const remove = addCallbackHook({ before() { throw error; } });
        try {
            startCallback();
        } finally {
            remove();
            spy.mockRestore();
            vi.unstubAllGlobals();
        }
        expect(errors).toEqual([error]);
    });

    it("keeps no list of hooks after the last hook is removed, also after a second removal", () => {
        const before = store.hooks;
        const first = addCallbackHook({});
        const second = addCallbackHook({});
        first();
        first();
        expect(store.hooks?.length).toBe((before?.length ?? 0) + 1);
        second();
        expect(store.hooks).toBe(before);
        second();
        expect(store.hooks).toBe(before);
    });
});

describe("Snapshot.wrap", () => {
    it("throws a TypeError with a message for a value that is not a function", () => {
        expect(() => Snapshot.wrap(1 as unknown as () => void)).toThrow(new TypeError("Snapshot.wrap: the argument is not a function"));
    });

    it("names the wrapper of a function whose name is not a string \"wrapped \", as the TC39 draft does", () => {
        const fn = () : number => 1;
        Object.defineProperty(fn, "name", { value : 42 });
        expect(Snapshot.wrap(fn).name).toBe("wrapped ");
    });

    it("gives a wrapper with a configurable name and length", () => {
        const wrapped = Snapshot.wrap(function sum(a : number, b : number) : number {
            return a + b;
        });
        expect(Object.getOwnPropertyDescriptor(wrapped, "name")).toMatchObject({ value : "wrapped sum", configurable : true });
        expect(Object.getOwnPropertyDescriptor(wrapped, "length")).toMatchObject({ value : 2, configurable : true });
    });
});

describe("the classes of the TC39 proposal", () => {
    it("gives Variable and Snapshot a toStringTag that is configurable but not writable, as the TC39 draft does", () => {
        expect(Object.getOwnPropertyDescriptor(Variable.prototype, Symbol.toStringTag)).toEqual({ value : "AsyncContext.Variable", writable : false, enumerable : false, configurable : true });
        expect(Object.getOwnPropertyDescriptor(Snapshot.prototype, Symbol.toStringTag)).toEqual({ value : "AsyncContext.Snapshot", writable : false, enumerable : false, configurable : true });
    });
});
