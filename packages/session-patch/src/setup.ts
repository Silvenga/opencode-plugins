import { pluginConfigSchema, type Rule } from "./config.js";
import { patchRequest, type PatchRequest } from "./patch.js";
import type { Status } from "./rpc/contract.js";
import type { Registration, Runtime } from "./runtime.js";

export async function setup(runtime: Runtime, options: unknown): Promise<() => Promise<void>> {
  let status: Status = { state: "ready", resolver: "unknown" };
  const fail = (stage: NonNullable<Status["error"]>["stage"], message: string) => {
    status = { state: "failed", resolver: status.resolver, error: { stage, message } };
  };
  let central: unknown;
  try {
    const response = await runtime.resolve();
    if (response !== null && typeof response === "object" && "config" in response) {
      central = response.config;
      status.resolver = "available";
    } else {
      fail("resolver", "Incompatible resolver response");
    }
  } catch (error) {
    if (
      error !== null &&
      typeof error === "object" &&
      "type" in error &&
      error.type === "rpc.unavailable"
    ) {
      status.resolver = "unavailable";
    } else {
      fail("resolver", "Configuration resolver failed");
    }
  }

  const rules: Rule[] = [];
  if (status.state === "ready") {
    for (const [stage, config] of [
      ["central", central],
      ["local", options],
    ] as const) {
      const parsed = pluginConfigSchema.safeParse(config);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        fail(stage, `Invalid configuration at ${issue.path.join(".") || "(root)"}: ${issue.code}`);
        break;
      }
      for (const rule of parsed.data?.patch ?? []) {
        rules.push(rule);
      }
    }
  }

  const registrations: Registration[] = [];
  let active = false;
  const cleanup = async () => {
    active = false;
    await Promise.allSettled(
      registrations.splice(0).map(async (registration) => registration.dispose()),
    );
  };
  if (status.state === "ready" && rules.length > 0) {
    const apply = (event: PatchRequest) => {
      if (!active) {
        return;
      }
      try {
        patchRequest(event, rules);
      } catch {
        fail("application", "Failed to patch session request");
      }
    };
    try {
      for (const name of ["context", "compaction", "generate"] as const) {
        registrations.push(await runtime.hook(name, apply));
      }
      active = true;
    } catch {
      fail("application", "Failed to register session hooks");
      await cleanup();
    }
  }
  try {
    registrations.push(await runtime.register(() => structuredClone(status)));
  } catch {
    // Status reporting must not block the session hooks.
  }
  return cleanup;
}
