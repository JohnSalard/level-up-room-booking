import { equipmentLabel } from "@/lib/equipment";
import type { Equipment } from "@/lib/types";

const ICONS: Record<Equipment, string> = {
  projector: "M3 8h18v8H3z M16 12a2 2 0 1 0 0.01 0 M6 16v2 M18 16v2",
  video: "M3 7h12v10H3z M15 10l6-3v10l-6-3",
  whiteboard: "M3 4h18v12H3z M8 20l4-4 4 4 M7 9q3-3 6 0t5 0",
  tv: "M3 5h18v11H3z M8 20h8 M12 16v4",
};

export function EquipmentIcon({ item }: { item: Equipment }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" className="icon">
      <path d={ICONS[item]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EquipmentList({ items }: { items: Equipment[] }) {
  if (items.length === 0) return <p className="muted small">No equipment</p>;
  return (
    <ul className="chips" aria-label="Equipment">
      {items.map((item) => (
        <li key={item} className="chip">
          <EquipmentIcon item={item} />
          {equipmentLabel(item)}
        </li>
      ))}
    </ul>
  );
}
