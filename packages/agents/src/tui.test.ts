import { expect, test, vi } from "vitest";

vi.mock("@opencode/plugin/tui", () => ({ Plugin: { define: (plugin: unknown) => plugin } }));
import plugin from "./tui.js";

test.each(["ready", "failed", "unavailable"])(
  "When status is %s then the TUI should notify only on reported failure",
  async (state) => {
    const show = vi.fn();
    const context = {
      client: {
        rpc: () => ({
          status: async () => {
            if (state === "unavailable") {
              throw new Error("unavailable");
            }
            return { state, error: { stage: "local", message: "Invalid configuration" } };
          },
        }),
      },
      ui: { toast: { show } },
    };

    await plugin.setup(context as unknown as Parameters<typeof plugin.setup>[0]);

    expect(show).toHaveBeenCalledTimes(state === "failed" ? 1 : 0);
    if (state === "failed") {
      expect(show).toHaveBeenCalledWith({
        variant: "error",
        message: expect.stringContaining("local: Invalid configuration"),
      });
    }
  },
);
