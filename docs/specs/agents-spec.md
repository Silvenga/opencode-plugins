# @slvnco-opencode/agents

Configures OpenCode agents from central configuration and local plugin options.

## Configuration

The configuration sources, in order, are `getConfig({ name: "agents" })` and local plugin options. Both use the same shape.

The optional `agents` map is keyed by agent ID. Apply each available configuration in order, updating only the supplied fields for each agent. Later values win. Supplied arrays replace existing arrays.

A central configuration document can define a reviewer and change the display color of `build`:

```yaml
name: agents
config:
  agents:
    reviewer:
      name: Code Review
      description: Reviews changes for correctness and regressions.
      mode: primary
      instructions:
        selected: $(file:reviewer.md)
        unselected: Stop following the reviewer instructions.
    build:
      color: "#4A90E2"
```

## Agent Fields

All fields are optional.

| Field | Value |
|---|---|
| `name` | Display name as a string. |
| `description` | String. |
| `mode` | `primary`, `subagent`, or `all`. |
| `model` | Object with strings `providerID` and `id`, and an optional string `variant`. |
| `system` | String. |
| `instructions` | String, or an object with both `selected` and `unselected` strings. |
| `permissions` | Ordered array of rules. Each rule has strings `action` and `resource`, and an `effect` of `allow`, `ask`, or `deny`. |
| `request` | Object with optional `settings`, `headers`, and `body` maps. Settings accept OpenCode provider settings and provider-specific options. Header values are strings. Body values are JSON values. |
| `steps` | Positive integer. |
| `hidden` | Boolean. |
| `color` | String. |

With string `instructions`, OpenCode supplies the wording for entering and leaving the agent. With an explicit pair, OpenCode uses `selected` on entry and `unselected` on exit.

## Failure Handling

Plugin failure must not block OpenCode. The `status` RPC accepts `{}` and returns these fields:

| Field | Value |
|---|---|
| `state` | `ready` after configuration is applied, or `failed` if configuration lookup, validation, or application fails. |
| `resolver` | `available` after a compatible response, `unavailable` on `rpc.unavailable`, or `unknown` on any other resolver failure. |
| `error` | Present only when `state` is `failed`. Contains `stage` (`resolver`, `central`, `local`, or `application`) and a `message` describing the failure without exposing secrets or raw configuration values. |

On startup, the TUI calls `status` and shows an error toast only for `failed`. An unreachable status RPC produces no toast.
