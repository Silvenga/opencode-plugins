import { Rpc } from "@opencode/plugin/rpc";
import { z } from "zod";

const statusSchema = z.object({
  state: z.enum(["ready", "failed"]),
  resolver: z.enum(["available", "unavailable", "unknown"]),
  error: z
    .object({ stage: z.enum(["resolver", "central", "local", "application"]), message: z.string() })
    .optional(),
});
export type Status = z.output<typeof statusSchema>;
export const SessionPatchRpc = Rpc.define({
  id: "slvn-opencode.session-patch",
  methods: { status: { input: z.object({}), output: statusSchema } },
  events: {},
});
