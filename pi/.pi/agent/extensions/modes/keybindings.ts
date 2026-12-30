import { readFileSync } from "node:fs";
import type { KeyId } from "@earendil-works/pi-tui";

export const cycleModeAction = "app.mode.cycle";

// Pi currently exposes only literal extension shortcuts. Resolve our action
// from the same user config without modifying Pi's built-in action registry.
export function loadCycleModeKeys(path: string): { keys: KeyId[]; error?: string } {
    try {
        const config = JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
        if (!config || typeof config !== "object" || Array.isArray(config)) {
            throw new Error("expected a JSON object");
        }
        const binding = config[cycleModeAction];
        if (binding === undefined) return { keys: [] };
        const keys = Array.isArray(binding) ? binding : [binding];
        if (!keys.every((key) => typeof key === "string" && key.trim().length > 0)) {
            throw new Error(`${cycleModeAction} must be a key string or an array of key strings`);
        }
        return { keys: [...new Set(keys)] as KeyId[] };
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return { keys: [] };
        return { keys: [], error: `Could not load mode keybinding from ${path}: ${String(error)}` };
    }
}
