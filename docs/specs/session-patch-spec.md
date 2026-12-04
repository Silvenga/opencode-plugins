# @slvnco-opencode/session-patch

Applies regular expression replacements to text in outgoing OpenCode session requests.

## Configuration

The configuration sources, in order, are `getConfig({ name: "session-patch" })` and local plugin options. Both use the same shape.

A rule can use a named capture in its replacement:

```yaml
name: session-patch
config:
  patch:
    - pattern: '^Old label: (?<Name>.+)$'
      flags: gm
      replacement: 'New label: $<Name>'
```

The optional `patch` list contains rules with these fields:

| Field | Value |
|---|---|
| `pattern` | Required string containing the JavaScript regular expression pattern, without `/` delimiters. |
| `flags` | Optional string of JavaScript regular expression flags. Defaults to `""`. |
| `replacement` | Required string using JavaScript replacement syntax. An empty string removes the match. |

Apply rules in configuration order, then in list order. Each rule sees the previous rule's result.

## Request Patching

Apply patches on the `context`, `compaction`, and `generate` hooks. For each `type: "text"` part in `system` or in a message's `content` array, replace its `text` using `text.replace(new RegExp(pattern, flags), replacement)`.

## Failure Handling

An invalid pattern or flag fails configuration. If configuration fails, apply no patches. Plugin failure must not block OpenCode.

The `status` RPC accepts `{}` and returns these fields:

| Field | Value |
|---|---|
| `state` | `ready` after patches are registered, or `failed` if configuration lookup, validation, or application fails. |
| `resolver` | `available` after a compatible response, `unavailable` on `rpc.unavailable`, or `unknown` on any other resolver failure. |
| `error` | Present only when `state` is `failed`. Contains `stage` (`resolver`, `central`, `local`, or `application`) and a `message` describing the failure without exposing secrets or raw configuration values. |

On startup, the TUI calls `status` and shows an error toast only for `failed`. An unreachable status RPC produces no toast.
