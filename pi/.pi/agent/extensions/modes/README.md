# Agent modes

Automatically loaded from `~/.pi/agent/extensions/modes/index.ts` through the
Stow-managed `pi` package. Run `/reload` in Pi after installing or editing it.

- **Shift+Tab** cycles modes with the binding in this repository's `keybindings.json`.
  Tab completion stays unchanged.
- `/mode` shows the current mode; `/mode plan` and `/mode build` select one.
- Every session start, resume, fork, and reload starts in Plan.
- Switching is allowed only while idle; finish or abort the current run first.
- The footer shows a Neovim-style rounded capsule: purple **PLAN** or green
  **BUILD**, with a grey label and shortcut hint. Requires a font with the
  Powerline glyphs `` and ``. Switching does not submit a prompt.

## Keybinding

Set `app.mode.cycle` in `~/.pi/agent/keybindings.json` (Stow source:
`pi/.pi/agent/keybindings.json`):

```json
{
  "app.thinking.cycle": [],
  "app.mode.cycle": "shift+tab"
}
```

A string binds one key; an array such as `["shift+tab", "alt+m"]` binds multiple
keys. `[]` or an omitted setting disables keyboard cycling; `/mode` still works.
There is no hardcoded default binding. The footer displays the configured keys.
Use Pi's normal key syntax and avoid keys bound to other actions or extensions.
When binding Shift+Tab, disable or rebind `app.thinking.cycle` as shown above.

Pi 1.10.0 does not expose native action registration to extensions. This extension
reads the custom action from the agent directory's keybindings file and registers
literal Pi shortcuts for it. It respects `PI_CODING_AGENT_DIR` via `getAgentDir()`.
It does not add the action to Pi's built-in JSON schema/action registry; editors
may flag the custom ID. Run `/reload` after changes to re-register the shortcuts.
Malformed JSON or invalid value types disable cycling and produce a warning.

## Customization

Edit the `modes` array in `index.ts`. Each entry supplies a unique `name`, high-level
`instructions`, and an explicit `tools` allowlist. Append entries to extend the
cycle and command completions automatically. The first entry is the default.
Set an optional `color: parseColor("#rrggbb")` for each mode's capsule; additional
modes default to orange. The palette matches `nvim/.config/nvim/lua/config/highlight.lua`.
Use exact registered names for extension and MCP tools; there are no wildcard grants.

Plan allows `read`, `grep`, `find`, and `ls`. Build adds `bash`, `edit`, and `write`.
Tools outside the allowlist are blocked by a `tool_call` gate, including nested
calls and tools registered later by another extension. Active tool declarations
are reset to the allowlist at session start, mode changes, and before each run.

This controls agent tool calls, not OS permissions. Trusted extensions can execute
code independently, and user-entered `!` / `!!` shell commands are not restricted.
An allowlisted tool (especially Build's `bash`) may itself perform arbitrary
operations; allowlists do not sandbox tool internals.
