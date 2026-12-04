import { Plugin } from "@opencode/plugin/tui";
import { SessionPatchRpc } from "./rpc/contract.js";

export default Plugin.define({
  id: "slvn-opencode.session-patch-tui",
  async setup(context) {
    try {
      const status = await context.client.rpc(SessionPatchRpc).status({});
      if (status.state === "failed") {
        const detail = status.error ? `: ${status.error.stage}: ${status.error.message}` : "";
        context.ui.toast.show({
          variant: "error",
          message: `@slvnco-opencode/session-patch failed${detail}`,
        });
      }
    } catch {
      // An unavailable status RPC must not block the TUI.
    }
  },
});
