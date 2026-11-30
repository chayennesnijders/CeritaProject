import { X } from "lucide-react";

/** The small ✕ that puts a notice away. */
export function DismissButton({
  onClick,
  className = "",
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label="Weghalen"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      className={`grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted active:scale-90 ${className}`}
    >
      <X className="size-4" />
    </button>
  );
}
