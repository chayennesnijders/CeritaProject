import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export type ChatMenuItem =
  { emoji: string; label: string; onSelect: () => void; danger?: boolean } | "divider";

/**
 * The "⋯ Meer" button at the top of a chat: mute, block, report and the rest are always one tap away,
 * without scrolling back up through the conversation.
 */
export function ChatMoreMenu({ items, light = false }: { items: ChatMenuItem[]; light?: boolean }) {
  return (
    // Not modal, and the chosen action runs after the menu has closed: a dialog opened from a closing
    // modal menu can leave the page unclickable (pointer-events stuck on body), especially on iPhone.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Meer opties"
        className={`grid size-9 shrink-0 place-items-center rounded-full active:scale-95 ${light ? "bg-foreground/15" : "border border-input bg-card"}`}
      >
        <MoreHorizontal className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-2xl">
        {items.map((it, i) =>
          it === "divider" ? (
            <DropdownMenuSeparator key={`d${i}`} />
          ) : (
            <DropdownMenuItem
              key={it.label}
              onSelect={() => setTimeout(it.onSelect, 0)}
              className={`gap-2 rounded-xl py-2.5 ${it.danger ? "text-destructive focus:text-destructive" : ""}`}
            >
              <span className="text-base">{it.emoji}</span>
              {it.label}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Pick a group member (to report or block), with a search box for bigger groups. */
export function useMemberPicker(
  members: { user_id: string; display_name: string }[],
  uid: string | undefined,
) {
  const [state, setState] = useState<{
    title: string;
    resolve: (id: string | null) => void;
  } | null>(null);
  const [q, setQ] = useState("");
  const pick = (title: string) =>
    new Promise<string | null>((resolve) => {
      setQ("");
      setState({ title, resolve });
    });
  const close = (id: string | null) => {
    state?.resolve(id);
    setState(null);
  };
  const shown = members
    .filter(
      (m) => m.user_id !== uid && m.display_name.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => a.display_name.localeCompare(b.display_name, "nl"));
  const dialog = (
    <Dialog open={!!state} onOpenChange={(o) => !o && close(null)}>
      <DialogContent className="max-w-sm rounded-3xl">
        <DialogHeader>
          <DialogTitle>{state?.title}</DialogTitle>
          <DialogDescription>
            Kies wie je bedoelt. Diegene ziet niet dat jij dit doet.
          </DialogDescription>
        </DialogHeader>
        {members.length > 8 && (
          <Input
            placeholder="Zoek een naam"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="rounded-xl"
          />
        )}
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {shown.map((m) => (
            <button
              key={m.user_id}
              onClick={() => close(m.user_id)}
              className="w-full rounded-xl bg-secondary px-3 py-2.5 text-left text-sm font-semibold active:scale-[0.99]"
            >
              {m.display_name}
            </button>
          ))}
          {shown.length === 0 && <p className="text-sm text-muted-foreground">Niemand gevonden.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
  return { pick, dialog };
}
