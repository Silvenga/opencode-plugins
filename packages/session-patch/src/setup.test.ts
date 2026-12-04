import { expect, test, vi } from "vitest";
import type { PatchRequest } from "./patch.js";
import type { Status } from "./rpc/contract.js";
import type { Runtime } from "./runtime.js";
import { setup } from "./setup.js";

function fixture(resolve: Runtime["resolve"]) {
  const callbacks = new Map<string, (request: PatchRequest) => void>();
  let status: (() => Status) | undefined;
  const runtime: Runtime = {
    resolve,
    hook: vi.fn(async (name, callback) => {
      callbacks.set(name, callback);
      return {
        dispose: async () => {
          callbacks.delete(name);
        },
      };
    }),
    register: async (read) => {
      status = read;
      return {
        dispose: async () => {
          status = undefined;
        },
      };
    },
  };
  return { runtime, callbacks, status: () => status?.() };
}

test("When both sources specify rules then all three hooks should apply them in configuration order", async () => {
  const f = fixture(async () => ({ config: { patch: [{ pattern: "a", replacement: "b" }] } }));

  const cleanup = await setup(f.runtime, { patch: [{ pattern: "b", replacement: "c" }] });

  expect([...f.callbacks.keys()]).toEqual(["context", "compaction", "generate"]);
  for (const callback of f.callbacks.values()) {
    const request = { system: [{ type: "text", text: "a" }], messages: [] };
    callback(request);
    expect(request.system[0]?.text).toBe("c");
  }
  expect(f.status()).toEqual({ state: "ready", resolver: "available" });
  await cleanup();
  expect(f.callbacks.size).toBe(0);
});

test.each([
  { stage: "central", central: { patch: [{ pattern: "(secret", replacement: "" }] }, local: {} },
  {
    stage: "local",
    central: { patch: [{ pattern: ".", replacement: "a" }] },
    local: { patch: [{ pattern: "secret", flags: "gg", replacement: "" }] },
  },
])(
  "When $stage has an invalid regex then setup should report its stage and install no hooks",
  async ({ stage, central, local }) => {
    const f = fixture(async () => ({ config: central }));

    await setup(f.runtime, local);

    expect(f.callbacks.size).toBe(0);
    expect(f.status()).toMatchObject({ state: "failed", resolver: "available", error: { stage } });
    expect(f.status()?.error?.message).not.toContain("secret");
  },
);

test("When the resolver is unavailable then setup should use local rules", async () => {
  const f = fixture(async () => {
    throw { type: "rpc.unavailable" };
  });

  await setup(f.runtime, { patch: [{ pattern: "a", replacement: "b" }] });

  expect(f.callbacks.size).toBe(3);
  expect(f.status()).toEqual({ state: "ready", resolver: "unavailable" });
});

test("When registering a later hook fails then setup should remove the earlier hook and report failure", async () => {
  const f = fixture(async () => ({ config: {} }));
  const hook = f.runtime.hook;
  f.runtime.hook = async (name, callback) => {
    if (name === "compaction") {
      throw new Error("secret");
    }
    return hook(name, callback);
  };

  await setup(f.runtime, { patch: [{ pattern: "a", replacement: "b" }] });

  expect(f.callbacks.size).toBe(0);
  expect(f.status()).toMatchObject({ state: "failed", error: { stage: "application" } });
});
