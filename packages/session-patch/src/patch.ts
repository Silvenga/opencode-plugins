import type { Rule } from "./config.js";

export interface PatchRequest {
  system: readonly Part[];
  messages: readonly { readonly content: readonly Part[] }[];
}

interface Part {
  readonly type: string;
  readonly text?: string | null;
}

function patchParts(parts: readonly Part[], rules: readonly Rule[]): readonly Part[] {
  let updated: Part[] | undefined;
  for (const [index, part] of parts.entries()) {
    if (part.type !== "text" || typeof part.text !== "string") {
      continue;
    }
    let text = part.text;
    for (const { regex, replacement } of rules) {
      regex.lastIndex = 0;
      text = text.replace(regex, replacement);
    }
    if (text !== part.text) {
      updated ??= [...parts];
      updated[index] = { ...part, text };
    }
  }
  return updated ?? parts;
}

export function patchRequest(request: PatchRequest, rules: readonly Rule[]): void {
  const system = patchParts(request.system, rules);
  const messages = request.messages.map((message) => {
    const content = patchParts(message.content, rules);
    return content === message.content ? message : { ...message, content };
  });
  request.system = system;
  request.messages = messages;
}
