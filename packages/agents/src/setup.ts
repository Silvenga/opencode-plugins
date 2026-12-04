import { type AgentConfig, pluginConfigSchema } from "./config.js";
import type { Status } from "./rpc/contract.js";
import type { Runtime } from "./runtime.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function overlay(target: object, fields: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) {
      continue;
    }
    const existing: unknown = Object.getOwnPropertyDescriptor(target, key)?.value;
    if (isRecord(existing) && isRecord(value)) {
      overlay(existing, value);
      continue;
    }
    // Request maps can contain any JSON key, including __proto__.
    Object.defineProperty(target, key, {
      value: structuredClone(value),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
}

export async function setup(runtime: Runtime, options: unknown): Promise<() => Promise<void>> {
  let status: Status = { state: "ready", resolver: "unknown" };
  const fail = (stage: NonNullable<Status["error"]>["stage"], message: string) => {
    status = { state: "failed", resolver: status.resolver, error: { stage, message } };
  };
  let central: unknown;
  try {
    const response = await runtime.resolve();
    if (isRecord(response) && Object.hasOwn(response, "config")) {
      central = response.config;
      status.resolver = "available";
    } else {
      fail("resolver", "Incompatible resolver response");
    }
  } catch (error) {
    if (isRecord(error) && error.type === "rpc.unavailable") {
      status.resolver = "unavailable";
    } else {
      fail("resolver", "Configuration resolver failed");
    }
  }

  const configurations: Record<string, AgentConfig>[] = [];
  if (status.state === "ready") {
    for (const [stage, raw] of [
      ["central", central],
      ["local", options],
    ] as const) {
      const parsed = pluginConfigSchema.safeParse(raw);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        fail(stage, `Invalid configuration at ${issue.path.join(".") || "(root)"}: ${issue.code}`);
        break;
      }
      if (parsed.data?.agents) {
        configurations.push(parsed.data.agents);
      }
    }
  }

  let transform: Awaited<ReturnType<Runtime["transform"]>> | undefined;
  if (status.state === "ready") {
    try {
      transform = await runtime.transform((editor) => {
        try {
          for (const agents of configurations) {
            for (const [id, fields] of Object.entries(agents)) {
              editor.update(id, (agent) => overlay(agent, fields));
            }
          }
        } catch {
          fail("application", "Failed to apply agent configuration");
        }
      });
    } catch {
      fail("application", "Failed to register agent transform");
    }
  }

  const registration = await runtime.register(() => structuredClone(status)).catch(() => undefined);
  return async () => {
    await registration?.dispose().catch(() => undefined);
    await transform?.dispose().catch(() => undefined);
  };
}
