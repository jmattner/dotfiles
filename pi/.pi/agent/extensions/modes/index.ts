import { join } from "node:path";
import { getAgentDir, type ExtensionAPI, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { parseColor, type Color } from "@earendil-works/pi-tui";
import { cycleModeAction, loadCycleModeKeys } from "./keybindings.ts";

interface Mode {
    name: string;
    instructions: string;
    tools: string[];
    color?: Color;
}

// Match the capsule palette in nvim/lua/config/highlight.lua.
const statusColors = {
    grey: parseColor("#A9ABAC"),
    text: parseColor("#1E1F29"),
    fallback: parseColor("#FFBFA9"),
};

// Append modes here. Tools are opt-in, including extension and MCP tools.
const modes: Mode[] = [
    {
        name: "plan",
        color: parseColor("#BAA0E8"),
        instructions:
            "Investigate the codebase, clarify requirements, and propose an actionable plan. " +
            "Do not make changes. If implementation is requested, explain that the user must switch to Build mode first.",
        tools: ["read", "grep", "find", "ls"],
    },
    {
        name: "build",
        color: parseColor("#87E58E"),
        instructions:
            "Implement the requested changes, validate where practical, and summarize the result. " +
            "Follow the agreed plan when one exists. Ask for clarification when requirements are ambiguous.",
        tools: ["read", "grep", "find", "ls", "bash", "edit", "write"],
    },
];

export default function (pi: ExtensionAPI) {
    let mode = modes[0];
    const { keys: cycleKeys, error: keybindingError } = loadCycleModeKeys(join(getAgentDir(), "keybindings.json"));

    function applyMode(ctx: ExtensionContext) {
        pi.setActiveTools(mode.tools);
        if (ctx.hasUI) {
            const theme = ctx.ui.theme;
            const color = mode.color ?? statusColors.fallback;
            const hint = cycleKeys.length ? ` (${cycleKeys.join(" / ")})` : "";
            const capsule =
                theme.style("", { fg: color }) +
                theme.style(mode.name.toUpperCase(), { fg: statusColors.text, bg: color, bold: true }) +
                theme.style("", { fg: color });
            ctx.ui.setStatus(
                "agent-mode",
                theme.style("mode: ", { fg: statusColors.grey }) +
                    capsule +
                    theme.style(hint, { fg: statusColors.grey }),
            );
        }
    }

    function switchMode(next: Mode, ctx: ExtensionContext) {
        // Avoid changing permissions underneath an executing tool batch.
        if (!ctx.isIdle()) {
            ctx.ui.notify("Wait for the agent to finish or abort before switching modes.", "warning");
            return;
        }
        mode = next;
        applyMode(ctx);
    }

    pi.on("session_start", (_event, ctx) => {
        mode = modes[0];
        applyMode(ctx);
        if (keybindingError && ctx.hasUI) {
            ctx.ui.notify(keybindingError, "warning");
        }
    });

    pi.on("before_agent_start", (event, ctx) => {
        applyMode(ctx);
        event.systemPromptOptions.sections.agent_mode =
            `Current mode: ${mode.name}\n${mode.instructions}\n` +
            `Only these tools are permitted: ${mode.tools.join(", ")}. ` +
            "Do not attempt to bypass mode restrictions. Only the user can switch modes.";
    });

    // Active tools control discovery; this gate also blocks newly registered or
    // nested tools that another extension might otherwise make callable.
    pi.on("tool_call", (event) => {
        if (!mode.tools.includes(event.toolName)) {
            return {
                block: true,
                reason: `${event.toolName} is not allowed in ${mode.name} mode. The user must switch modes or explicitly add it to the allowlist.`,
            };
        }
    });

    for (const key of cycleKeys) {
        pi.registerShortcut(key, {
            description: `Cycle agent mode (${cycleModeAction})`,
            handler: async (ctx) => {
                switchMode(modes[(modes.indexOf(mode) + 1) % modes.length], ctx);
            },
        });
    }

    pi.registerCommand("mode", {
        description: "Show or select agent mode: /mode [name]",
        getArgumentCompletions: (prefix) => {
            const matches = modes
                .filter((entry) => entry.name.startsWith(prefix))
                .map((entry) => ({ value: entry.name, label: entry.name }));
            return matches.length ? matches : null;
        },
        handler: async (args, ctx) => {
            const name = args.trim().toLowerCase();
            if (!name) {
                ctx.ui.notify(`Current mode: ${mode.name}. Available: ${modes.map((entry) => entry.name).join(", ")}`, "info");
                return;
            }
            const next = modes.find((entry) => entry.name === name);
            if (!next) {
                ctx.ui.notify(`Unknown mode: ${name}`, "warning");
                return;
            }
            switchMode(next, ctx);
        },
    });
}
