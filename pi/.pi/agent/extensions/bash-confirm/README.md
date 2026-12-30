# Local bash confirmation extension

Local fork of [mcollina/pi-bash-confirm](https://github.com/mcollina/pi-bash-confirm)
v3.3.3 (MIT; see LICENSE). Targets Pi 1.10.0. `index.ts` and
`command-splitter.ts` retain upstream policy, settings, notifications and whitelist
behavior. `dialog.ts` replaces the approval UI.

Pi auto-discovers this directory's `index.ts`. The `npm:pi-bash-confirm` entry
has been removed from `../../settings.json` so only one confirmation extension
loads. Do not enable both copies. Run `/reload` while idle (or restart Pi) after
installing/changing this fork.

## Approval controls

- **Up/Down**, **Ctrl+P/Ctrl+N**: select an action; **Enter** activates it.
  Configured Pi select navigation/confirm/cancel bindings are also respected.
- **1–5**: existing Allow, Always Accept Exact, Always Accept Generic, Edit, Block.
- **e** or **6**: request/toggle an AI explanation. This never approves a command.
- **c**: show the original command.
- **p**: preview the generated generic whitelist pattern, examples and warnings.
  Selecting action 3 still opens the upstream pattern editor before execution.
- **PgUp/PgDn**, **Home/End**: scroll the current content view.
- Mouse wheel: scroll the dialog in Pi fullscreen mode. Regular terminal
  scrollback remains terminal-owned; use the keyboard there.
- **Esc**: cancel an in-flight explanation and return to the command; otherwise
  cancel/block the command. **r** in explanation view retries the request.

The command/explanation/pattern viewport is bounded, with actions pinned below
it. Short terminals use a compact selected-action display (navigate to see each
action); extremely short terminals ask you to resize. Content rewraps on resize.

## Explanations

Uses a separate, tool-free request via Pi's model registry, defaulting to the
current session model. No conversation or external file contents are supplied:
only the full pending command and working directory are sent to the provider.
This may incur normal model costs and may transmit secrets embedded in commands.
Explanations are cached only for the current approval dialog, and usage is
recorded in Pi's session usage totals.

Optional setting, in global or project `settings.json`:

```json
{
  "bashConfirm": {
    "explanation": {
      "model": "github-copilot/gpt-6.1-sol"
    }
  }
}
```

Requests have a two-minute deadline and are cancelled on dialog disposal or
agent abort. Errors stay in the dialog and never permit execution. Asking for an
explanation cancels any pending auto-accept evaluation and prevents its late
result from approving this command while you read. Explicit approval is then
required. Explanations are advisory, not a safety guarantee; they cannot inspect
external scripts or discover hidden runtime side effects.

Existing `bashConfirm` settings, `/bash-confirm`,
`/bash-confirm-allow-directory`, and `.pi/bash-confirm-whitelist.json` remain
compatible. This fork intentionally retains upstream's other behavior,
including executing an edited command after the editor returns it.

## Validation

From the dotfiles root:

```sh
node pi/.pi/agent/extensions/bash-confirm/tests/run.mjs
```

The runner uses the managed Pi installation named by `install/current-version`;
no dependency install or live model requests are needed. Tests cover viewport
bounds/Unicode/resize, keyboard and wheel scrolling, pattern views, explanation
caching/cancellation/errors, explicit approval, terminal controls, actual Pi
extension loading, and the tool gate with a mocked provider.

For interactive verification after `/reload`, request a long multiline command,
check PgUp/PgDn and End/Home, request an explanation, resize the terminal, then
block it. Repeat in regular and fullscreen modes to check mouse behavior.

To update from upstream, compare its extension and splitter against the local
copies, preserving the `ApprovalDialog` integration, explanation request helper,
and manual-review guard on late auto-accept.
