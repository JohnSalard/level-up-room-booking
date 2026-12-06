import type { Room } from "@/lib/types";

/** stable 0-359 hue from the room name, so every room keeps its colour */
export function roomHue(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

/**
 * A drawn "photo" of the room: wall colour from the name, a table with one chair per seat (up to 12),
 * and the screen, whiteboard or camera the room has. Decorative, so hidden from screen readers.
 */
export function RoomIllustration({ room, className }: { room: Room; className?: string }) {
  const hue = roomHue(room.name);
  const chairs = Math.min(room.capacity, 12);
  const perSide = Math.ceil(chairs / 2);
  const tableWidth = Math.max(70, perSide * 26);
  const tableX = 160 - tableWidth / 2;
  const has = (item: string) => room.equipment.includes(item as Room["equipment"][number]);

  return (
    <svg viewBox="0 0 320 180" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`wall-${room.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 55% 88%)`} />
          <stop offset="1" stopColor={`hsl(${hue} 45% 80%)`} />
        </linearGradient>
      </defs>
      <rect width="320" height="120" fill={`url(#wall-${room.id})`} />
      <rect y="120" width="320" height="60" fill={`hsl(${hue} 25% 70%)`} />
      {/* window */}
      <rect x="18" y="18" width="64" height="58" rx="4" fill="hsl(200 70% 92%)" stroke="#fff" strokeWidth="4" />
      <line x1="50" y1="18" x2="50" y2="76" stroke="#fff" strokeWidth="3" />
      {/* plant */}
      <rect x="282" y="96" width="18" height="24" rx="3" fill={`hsl(${(hue + 180) % 360} 30% 45%)`} />
      <circle cx="291" cy="88" r="14" fill="hsl(140 40% 45%)" />
      {(has("tv") || has("projector")) && (
        <g>
          <rect x="120" y="20" width="80" height="48" rx="4" fill={has("tv") ? "#1f2937" : "#f8fafc"} stroke="#334155" strokeWidth="3" />
          {has("projector") && <rect x="150" y="6" width="20" height="8" rx="2" fill="#475569" />}
        </g>
      )}
      {has("whiteboard") && (
        <g>
          <rect x="218" y="26" width="52" height="40" rx="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="3" />
          <path d="M226 40 q8 -8 16 0 t16 0" fill="none" stroke={`hsl(${hue} 60% 45%)`} strokeWidth="2" />
        </g>
      )}
      {has("video") && <circle cx="160" cy={has("tv") || has("projector") ? 76 : 40} r="5" fill="#0f172a" />}
      {/* table and chairs */}
      {[
        { count: perSide, y: 118 },
        { count: chairs - perSide, y: 160 },
      ].map((side) =>
        Array.from({ length: side.count }, (_, i) => (
          <circle
            key={`${side.y}-${i}`}
            cx={tableX + ((i + 0.5) * tableWidth) / side.count}
            cy={side.y}
            r="8"
            fill={`hsl(${hue} 50% 40%)`}
          />
        )),
      )}
      <rect x={tableX} y="124" width={tableWidth} height="28" rx="12" fill="#f5efe6" stroke="#cbb89d" strokeWidth="2" />
    </svg>
  );
}
