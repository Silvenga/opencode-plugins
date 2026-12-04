import { schema as agents } from "@slvnco-opencode/agents/schema";
import { schema as mcpServers } from "@slvnco-opencode/mcp-servers/schema";
import { schema as modelProviders } from "@slvnco-opencode/model-providers/schema";
import { schema as sessionPatch } from "@slvnco-opencode/session-patch/schema";
import type { z } from "zod";

export interface RegistryEntry {
  readonly name: string;
  readonly schema: z.ZodType;
}

const registry: ReadonlyArray<RegistryEntry> = [modelProviders, mcpServers, agents, sessionPatch];

export function entries(): ReadonlyArray<RegistryEntry> {
  return registry;
}

export function findSchema(name: string): z.ZodType | undefined {
  return registry.find((entry) => entry.name === name)?.schema;
}
