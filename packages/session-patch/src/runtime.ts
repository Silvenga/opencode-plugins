import type { Plugin } from "@opencode/plugin";
import { ConfigResolverRpc } from "@slvnco-opencode/config-resolver/rpc";
import type { PatchRequest } from "./patch.js";
import { SessionPatchRpc, type Status } from "./rpc/contract.js";

export interface Registration {
  dispose(): Promise<void>;
}

export interface Runtime {
  resolve(): Promise<unknown>;
  hook(
    name: "context" | "compaction" | "generate",
    callback: (event: PatchRequest) => void,
  ): Promise<Registration>;
  register(status: () => Status): Promise<Registration>;
}

export function makeRuntime(ctx: Plugin.Context): Runtime {
  return {
    resolve: () => ctx.rpc(ConfigResolverRpc).getConfig({ name: "session-patch" }),
    hook: (name, callback) => ctx.session.hook(name, callback),
    register: (status) => ctx.rpc.register(SessionPatchRpc, { status: async () => status() }),
  };
}
