import { expect, test } from "vitest";
import { patchRequest } from "./patch.js";

test("When rules match text parts then patching should apply native replacements in order only to outgoing text", () => {
  const text = { type: "text", text: "Old: cat\nOld: dog", metadata: { key: "keep" } };
  const reasoning = { type: "reasoning", text: "Old: cat" };
  const message = { role: "assistant", content: [reasoning, text] };
  const request = { system: [text], messages: [message] };
  const rules = [
    { regex: /^Old: (?<name>\w+)/gm, replacement: "New: $<name>" },
    { regex: /New: dog/, replacement: "" },
  ];

  patchRequest(request, rules);

  expect(request.system[0]).toEqual({ ...text, text: "New: cat\n" });
  expect(request.messages[0]?.content).toEqual([reasoning, request.system[0]]);
  expect(request.messages[0]?.role).toBe("assistant");
  expect(message.content[1]?.text).toBe("Old: cat\nOld: dog");
});

test("When a sticky rule is reused then each part should start matching at zero", () => {
  const part = { type: "text", text: "aa" };
  const request = { system: [part, part], messages: [{ content: [part] }] };

  patchRequest(request, [{ regex: /a/y, replacement: "b" }]);

  expect(request.system.map((p) => p.text)).toEqual(["ba", "ba"]);
  expect(request.messages[0]?.content[0]?.text).toBe("ba");
});
