import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Group = {
  id: string;
  name: string;
  description: string | null;
  emoji: string | null;
  age_group: string;
  is_archived: boolean;
};

/** Beheer → Groepen: one group, with renaming (name, emoji, description) and archiving. */
export function AdminGroupRow({
  g,
  band,
  onChanged,
}: {
  g: Group;
  band: string;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(g.name);
  const [emoji, setEmoji] = useState(g.emoji ?? "");
  const [description, setDescription] = useState(g.description ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    const n = name.trim();
    if (n.length < 3 || n.length > 40)
      return void toast.error("Kies een naam van 3 tot 40 tekens.");
    setBusy(true);
    const { data, error } = await supabase
      .from("groups")
      .update({
        name: n,
        emoji: emoji.trim() || g.emoji || "💬",
        description: description.trim() || null,
      })
      .eq("id", g.id)
      .select("id");
    setBusy(false);
    if (error || !data?.length) return void toast.error(error?.message ?? "Opslaan lukte niet.");
    toast.success("Groep aangepast.");
    setEditing(false);
    onChanged();
  }

  async function archive() {
    const { error } = await supabase
      .from("groups")
      .update({ is_archived: !g.is_archived })
      .eq("id", g.id);
    if (error) toast.error(error.message);
    onChanged();
  }

  if (editing)
    return (
      <div className="space-y-2 rounded-2xl border p-3 text-sm">
        <div className="flex gap-2">
          <Input
            value={emoji}
            onChange={(e) => setEmoji(e.target.value)}
            maxLength={8}
            aria-label="Emoji"
            className="w-16 rounded-2xl text-center"
          />
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            aria-label="Groepsnaam"
            className="rounded-2xl"
          />
        </div>
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={140}
          placeholder="Beschrijving"
          className="rounded-2xl"
        />
        <div className="flex gap-2">
          <Button size="sm" className="flex-1 rounded-full" disabled={busy} onClick={save}>
            Opslaan
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full"
            onClick={() => {
              setEditing(false);
              setName(g.name);
              setEmoji(g.emoji ?? "");
              setDescription(g.description ?? "");
            }}
          >
            Annuleren
          </Button>
        </div>
      </div>
    );

  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="min-w-0">
        {g.emoji} {g.name} <span className="text-muted-foreground">({band})</span>
      </span>
      <span className="flex shrink-0 gap-3">
        <button className="text-xs text-primary underline" onClick={() => setEditing(true)}>
          Wijzigen
        </button>
        <button className="text-xs text-primary underline" onClick={archive}>
          {g.is_archived ? "Herstellen" : "Archiveren"}
        </button>
      </span>
    </div>
  );
}
