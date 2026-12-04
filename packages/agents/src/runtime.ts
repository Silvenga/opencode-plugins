import type { Plugin } from "@opencode/plugin";
import { ConfigResolverRpc } from "@slvnco-opencode/config-resolver/rpc";
import { AgentsRpc, type Status } from "./rpc/contract.js";

export interface Runtime {
  resolve(): Promise<unknown>;
  transform: Plugin.Context["agent"]["transform"];
  register(status: () => Status): Promise<{ dispose(): Promise<void> }>;
}

export function makeRuntime(ctx: Plugin.Context): Runtime {
  return {
    resolve: () => ctx.rpc(ConfigResolverRpc).getConfig({ name: "agents" }),
    transform: (callback) => ctx.agent.transform(callback),
    register: (status) => ctx.rpc.register(AgentsRpc, { status: async () => status() }),
  };
}
