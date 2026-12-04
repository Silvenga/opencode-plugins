import { z } from "zod";

const agentSchema = z.strictObject({
  name: z.string().optional(),
  description: z.string().optional(),
  mode: z.enum(["primary", "subagent", "all"]).optional(),
  model: z
    .strictObject({ providerID: z.string(), id: z.string(), variant: z.string().optional() })
    .optional(),
  system: z.string().optional(),
  instructions: z
    .union([z.string(), z.strictObject({ selected: z.string(), unselected: z.string() })])
    .optional(),
  permissions: z
    .array(
      z.strictObject({
        action: z.string(),
        resource: z.string(),
        effect: z.enum(["allow", "ask", "deny"]),
      }),
    )
    .optional(),
  request: z
    .strictObject({
      settings: z.record(z.string(), z.json()).optional(),
      headers: z.record(z.string(), z.string()).optional(),
      body: z.record(z.string(), z.json()).optional(),
    })
    .optional(),
  steps: z.int().positive().optional(),
  hidden: z.boolean().optional(),
  color: z.string().optional(),
});

export const pluginConfigSchema = z
  .strictObject({ agents: z.record(z.string(), agentSchema).optional() })
  .nullish();
export type AgentConfig = z.output<typeof agentSchema>;
