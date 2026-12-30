import type { Theme } from "@earendil-works/pi-coding-agent";
import { matchesKey, ScrollView, truncateToWidth, wrapTextWithAnsi, type TuiMouseEvent } from "@earendil-works/pi-tui";

const actions = [
  { value: "allow", label: "Allow", description: "Execute the command as-is" },
  { value: "always-accept", label: "Always Accept (Exact)", description: "Whitelist this exact command and execute" },
  { value: "always-accept-generic", label: "Always Accept (Generic)", description: "Review/edit a regex whitelist before execution; p previews it" },
  { value: "edit", label: "Edit", description: "Modify the command before execution" },
  { value: "block", label: "Block", description: "Cancel this command" },
  { value: "explain", label: "Explain command", description: "Ask the model without executing; e toggles explanation" },
];

// Commands and model output are data, never terminal control sequences.
function plain(text: string): string {
  return text.replace(/\t/g, "    ").replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");
}

export class ApprovalDialog {
  private selected = 0;
  private view: "command" | "explanation" | "pattern" = "command";
  private explanation?: string;
  private controller?: AbortController;
  private closed = false;
  private contentLines: string[] = [];
  private contentKey = "";
  private viewportHeight = 1;
  private readonly scroll = new ScrollView({ render: () => this.contentLines, invalidate() {} });

  constructor(private readonly options: {
    theme: Theme;
    matchesAction?: (data: string, action: "tui.select.cancel" | "tui.select.up" | "tui.select.down" | "tui.select.confirm") => boolean;
    rows: () => number;
    requestRender: () => void;
    command: string;
    cwd: string;
    patternPreview: string;
    explain: (signal: AbortSignal) => Promise<string>;
    onExplain: () => void;
    done: (value: string) => void;
  }) {}

  private changeView(view: typeof this.view): void {
    this.view = view;
    this.contentKey = "";
    this.scroll.scrollToStart();
    this.options.requestRender();
  }

  private async explain(): Promise<void> {
    this.options.onExplain();
    if (this.view === "explanation" && (this.controller || this.explanation)) {
      this.changeView("command");
      return;
    }
    this.changeView("explanation");
    if (this.explanation || this.controller) return;
    const controller = new AbortController();
    this.controller = controller;
    this.options.requestRender();
    try {
      const explanation = await this.options.explain(controller.signal);
      if (!this.closed && !controller.signal.aborted) this.explanation = explanation;
    } catch (error) {
      if (!this.closed && !controller.signal.aborted) {
        this.explanation = `Explanation unavailable: ${error instanceof Error ? error.message : String(error)}\n\nPress r to retry. The command has NOT been executed.`;
      }
    } finally {
      if (this.controller === controller) this.controller = undefined;
      if (!this.closed) {
        this.invalidate();
        this.options.requestRender();
      }
    }
  }

  private choose(index: number): void {
    this.selected = index;
    if (actions[index].value === "explain") void this.explain();
    else this.options.done(actions[index].value);
  }

  handleInput(data: string): void {
    if (this.closed) return;
    if (matchesKey(data, "e") || data === "6") { void this.explain(); return; }
    if (matchesKey(data, "c")) { this.changeView("command"); return; }
    if (matchesKey(data, "p")) { this.changeView("pattern"); return; }
    if (matchesKey(data, "r") && this.view === "explanation" && !this.controller) {
      this.explanation = undefined;
      this.view = "command";
      void this.explain();
      return;
    }
    if (this.options.matchesAction?.(data, "tui.select.cancel") || matchesKey(data, "escape")) {
      if (this.controller) {
        this.controller.abort();
        this.controller = undefined;
        this.changeView("command");
      } else this.options.done("cancel");
      return;
    }
    if (matchesKey(data, "pageUp")) this.scroll.scrollBy(-Math.max(1, this.viewportHeight - 1));
    else if (matchesKey(data, "pageDown")) this.scroll.scrollBy(Math.max(1, this.viewportHeight - 1));
    else if (matchesKey(data, "home")) this.scroll.scrollToStart();
    else if (matchesKey(data, "end")) this.scroll.scrollToEnd();
    else if (this.options.matchesAction?.(data, "tui.select.up") || matchesKey(data, "up") || matchesKey(data, "ctrl+p")) this.selected = Math.max(0, this.selected - 1);
    else if (this.options.matchesAction?.(data, "tui.select.down") || matchesKey(data, "down") || matchesKey(data, "ctrl+n")) this.selected = Math.min(actions.length - 1, this.selected + 1);
    else if (/^[1-5]$/.test(data)) { this.choose(Number(data) - 1); return; }
    else if (this.options.matchesAction?.(data, "tui.select.confirm") || matchesKey(data, "return")) { this.choose(this.selected); return; }
    else return;
    this.options.requestRender();
  }

  handleMouse(event: TuiMouseEvent) {
    if (event.type !== "wheel") return undefined;
    this.scroll.scrollBy(event.wheelDelta ?? 0);
    this.options.requestRender();
    return { handled: true as const };
  }

  render(width: number): string[] {
    const { theme } = this.options;
    // Must match the overlay's 90% maxHeight and one-cell margins. Overlays
    // call render(width), not the layout engine, so explicitly bound ScrollView.
    const height = Math.max(1, Math.min(Math.floor(this.options.rows() * 0.9), this.options.rows() - 2));
    const clip = (text: string) => truncateToWidth(text, width);
    const label = (index: number) => `${index === this.selected ? ">" : " "} ${index + 1}. ${actions[index].label}`;
    const footer = height >= 16
      ? [...actions.map((_, i) => theme.fg(i === this.selected ? "accent" : "text", label(i))),
         theme.fg("muted", actions[this.selected].description),
         "PgUp/PgDn/Home/End scroll | arrows select | Enter confirm",
         "1-5 quick pick | e explain | c command | p pattern | Esc cancel"]
      : [theme.fg("accent", label(this.selected)), "1 Allow  2 Exact  3 Generic  4 Edit  5 Block  6 Explain",
         "PgUp/PgDn scroll | arrows/Enter | e/c/p views | Esc cancel"];
    // Extremely short terminals still show the selected action and cancellation.
    if (height < 7) return [clip(theme.fg("warning", "Bash approval (resize for details)")),
      clip(label(this.selected)), clip("Arrows/Enter | 1-5 | e explain | Esc block")].slice(-height);

    const heading = [theme.fg("warning", theme.bold("Bash Command Confirmation")),
      `Working directory: ${plain(this.options.cwd)}`];
    const body = this.view === "command" ? this.options.command
      : this.view === "pattern" ? this.options.patternPreview
      : this.explanation ?? (this.controller ? "Asking model for an explanation... (Esc cancels request)" : "Press e to request an explanation.");
    const key = `${width}:${this.view}:${body}`;
    if (key !== this.contentKey) {
      this.contentKey = key;
      this.contentLines = wrapTextWithAnsi(plain(body), Math.max(1, width));
    }
    this.viewportHeight = Math.max(1, height - heading.length - footer.length - 1);
    this.scroll.updateLayout(this.contentLines.length, this.viewportHeight, this.options.requestRender);
    const start = this.scroll.scrollTop;
    const visible = this.contentLines.slice(start, start + this.viewportHeight);
    while (visible.length < this.viewportHeight) visible.push("");
    const status = `${this.view} | ${start + 1}-${Math.min(start + this.viewportHeight, this.contentLines.length)}/${this.contentLines.length}`
      + (this.view === "explanation" ? " | AI advice, not a safety guarantee" : "");
    return [...heading, theme.fg("dim", status), ...visible, ...footer].map(clip);
  }

  invalidate(): void { this.contentKey = ""; }
  dispose(): void {
    this.closed = true;
    this.controller?.abort();
  }
}
