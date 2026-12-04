import { Plugin } from "@opencode/plugin/tui";
import { AgentsRpc } from "./rpc/contract.js";

export default Plugin.define({
  id: "slvn-opencode.agents-tui",
  async setup(context) {
    try {
      const status = await context.client.rpc(AgentsRpc).status({});
      if (status.state === "failed") {
        const detail = status.error ? `: ${status.error.stage}: ${status.error.message}` : "";
        context.ui.toast.show({
          variant: "error",
          message: `@slvnco-opencode/agents failed to apply config${detail}`,
        });
      }
    } catch {
      // Status reporting must not block the TUI.
    }
  },
});
