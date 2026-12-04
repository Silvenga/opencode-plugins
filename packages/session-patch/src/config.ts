import { z } from "zod";

const ruleSchema = z
  .strictObject({
    pattern: z.string(),
    flags: z.string().optional(),
    replacement: z.string(),
  })
  .transform(({ pattern, flags, replacement }, ctx) => {
    try {
      return { regex: new RegExp(pattern, flags), replacement };
    } catch {
      ctx.addIssue({ code: "custom", message: "Invalid regular expression pattern or flags" });
      return z.NEVER;
    }
  });

export type Rule = z.output<typeof ruleSchema>;
export const pluginConfigSchema = z
  .strictObject({ patch: z.array(ruleSchema).optional() })
  .nullish();
