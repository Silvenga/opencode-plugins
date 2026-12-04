import { Plugin } from "@opencode/plugin";
import { makeRuntime } from "./runtime.js";
import { setup } from "./setup.js";

export default Plugin.define({
  id: "slvn-opencode.session-patch",
  setup: (ctx) => setup(makeRuntime(ctx), ctx.options),
});
