import { Agent } from "@opencode/plugin";
import { expect, test, vi } from "vitest";
import type { Status } from "./rpc/contract.js";
import type { Runtime } from "./runtime.js";
import { setup } from "./setup.js";

type Apply = Parameters<Runtime["transform"]>[0];
type Editor = Parameters<Apply>[0];
type Draft = Parameters<Parameters<Editor["update"]>[1]>[0];

function fixture(resolve: Runtime["resolve"]) {
  let apply: Apply | undefined;
  let status: (() => Status) | undefined;
  const dispose = vi.fn(async () => {});
  const runtime: Runtime = {
    resolve,
    transform: vi.fn(async (callback) => {
      apply = callback;
      return { dispose };
    }),
    register: async (read) => {
      status = read;
      return { dispose };
    },
  };
  const replay = () => {
    const agents = new Map<string, Draft>();
    apply?.({
      get: (id) => agents.get(id),
      list: () => [...agents.values()],
      default: vi.fn(),
      remove: vi.fn(),
      update(id, update) {
        const agent: Draft = agents.get(id) ?? {
          id: Agent.ID.make(id),
          name: Agent.Name.make(id),
          mode: "primary",
          hidden: false,
          permissions: [],
          request: { headers: { existing: "kept" }, settings: {}, body: {} },
        };
        update(agent);
        agents.set(id, agent);
      },
    });
    return agents;
  };
  return { runtime, replay, status: () => status?.(), dispose };
}

test("When configs update an agent then replay should overlay fields in order on each fresh editor", async () => {
  const central = {
    description: "Review changes",
    request: { headers: { team: "central", extra: "kept" } },
    permissions: [{ action: "edit", resource: "*", effect: "deny" }],
    instructions: "Review",
  };
  const instructions = { selected: "Start review", unselected: "End review" };
  const local = { request: { headers: { team: "local" } }, permissions: [], instructions };
  const f = fixture(async () => ({ config: { agents: { reviewer: central } } }));

  await setup(f.runtime, { agents: { reviewer: local } });
  const first = f.replay().get("reviewer");

  expect(first).toMatchObject({
    name: "reviewer",
    description: "Review changes",
    permissions: [],
    instructions,
    request: { headers: { existing: "kept", team: "local", extra: "kept" } },
  });
  if (typeof first?.instructions === "object") {
    first.instructions.selected = "changed after replay";
  }
  expect(f.replay().get("reviewer")?.instructions).toEqual(instructions);
  expect(f.runtime.transform).toHaveBeenCalledTimes(1);
  expect(f.status()).toEqual({ state: "ready", resolver: "available" });
});

test("When the resolver is unavailable then local options should create an agent", async () => {
  const f = fixture(async () => {
    throw { type: "rpc.unavailable" };
  });

  const cleanup = await setup(f.runtime, {
    agents: { planner: { name: "Planner", mode: "all", instructions: "Plan" } },
  });

  expect(f.replay().get("planner")).toMatchObject({
    name: "Planner",
    mode: "all",
    instructions: "Plan",
  });
  expect(f.status()).toEqual({ state: "ready", resolver: "unavailable" });
  await cleanup();
  expect(f.dispose).toHaveBeenCalled();
});

test.each([
  { response: {}, options: {}, stage: "resolver" },
  { response: { config: { agents: { bad: false } } }, options: {}, stage: "central" },
  {
    response: { config: { agents: { reviewer: {} } } },
    options: { agents: { bad: false } },
    stage: "local",
  },
])(
  "When preparation fails at $stage then setup should report it without registering a transform",
  async ({ response, options, stage }) => {
    const f = fixture(async () => response);

    await setup(f.runtime, options);

    expect(f.runtime.transform).not.toHaveBeenCalled();
    expect(f.status()).toMatchObject({ state: "failed", error: { stage } });
  },
);

test("When transform registration fails then setup should report application failure", async () => {
  const f = fixture(async () => ({ config: {} }));
  f.runtime.transform = async () => {
    throw new Error("private detail");
  };

  await setup(f.runtime, { agents: { planner: {} } });

  expect(f.status()).toMatchObject({ state: "failed", error: { stage: "application" } });
  expect(f.status()?.error?.message).not.toContain("private detail");
});
