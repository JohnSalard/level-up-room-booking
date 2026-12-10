import type { Room } from "@/lib/types";

/** Paper and ink of a room's plan. A room keeps its colours because they come from its name. */
const TINTS = [
  { paper: "#e3f1e4", ink: "#1f5b43", seat: "#8fc3a0" },
  { paper: "#e2ecfa", ink: "#2b4a86", seat: "#97b6e6" },
  { paper: "#fdebdc", ink: "#8a4a1f", seat: "#edb488" },
  { paper: "#ede8fb", ink: "#4f3d92", seat: "#b7a6ec" },
  { paper: "#fbf2cf", ink: "#735812", seat: "#dfc15e" },
  { paper: "#fbe4ea", ink: "#8b3150", seat: "#e9a0b6" },
];

export function roomTint(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  return TINTS[hash % TINTS.length];
}

interface Seat {
  x: number;
  y: number;
  /** degrees the chair is turned, 0 = its back to the top wall */
  turn: number;
}

const MIDDLE = { x: 160, y: 108 };

/** Where the table and the chairs go: a round table for up to four, then a long one with a chair at each end. */
function layOut(capacity: number): { table: { w: number; h: number; round: boolean }; seats: Seat[] } {
  if (capacity <= 4) {
    const radius = capacity <= 2 ? 20 : 25;
    const turns = [270, 90, 0, 180].slice(0, Math.max(capacity, 1));
    const seats = turns.map((turn) => {
      const angle = ((turn - 90) * Math.PI) / 180;
      return { x: MIDDLE.x + Math.cos(angle) * (radius + 13), y: MIDDLE.y + Math.sin(angle) * (radius + 13), turn };
    });
    return { table: { w: radius * 2, h: radius * 2, round: true }, seats };
  }
  const count = Math.min(capacity, 20);
  const ends = count >= 6 ? 2 : 0;
  const top = Math.ceil((count - ends) / 2);
  const bottom = count - ends - top;
  const w = Math.min(196, top * 23 + 14);
  const h = 38;
  const side = (n: number, y: number, turn: number): Seat[] =>
    Array.from({ length: n }, (_, i) => ({ x: MIDDLE.x - w / 2 + ((i + 0.5) * w) / n, y, turn }));
  const seats = [...side(top, MIDDLE.y - h / 2 - 12, 0), ...side(bottom, MIDDLE.y + h / 2 + 12, 180)];
  if (ends) seats.push({ x: MIDDLE.x - w / 2 - 12, y: MIDDLE.y, turn: 270 }, { x: MIDDLE.x + w / 2 + 12, y: MIDDLE.y, turn: 90 });
  return { table: { w, h, round: false }, seats };
}

/**
 * The room from above, drawn from its data: one chair per seat (up to 20), the screen, camera and whiteboard it
 * has, the window and the door. Decorative, so hidden from screen readers. `headroom` adds empty paper above the
 * plan, for a card that puts its status there.
 */
export function RoomIllustration({ room, className, headroom = 0 }: { room: Room; className?: string; headroom?: number }) {
  const { paper, ink, seat } = roomTint(room.name);
  const { table, seats } = layOut(room.capacity);
  const has = (item: Room["equipment"][number]) => room.equipment.includes(item);
  const screen = has("tv") || has("projector");

  return (
    <svg viewBox={`0 ${-headroom} 320 ${200 + headroom}`} className={className} aria-hidden="true" focusable="false">
      <rect y={-headroom} width="320" height={200 + headroom} fill={paper} />
      {/* floor, and the walls with a gap for the door at the bottom right */}
      <rect x="26" y="22" width="268" height="156" rx="4" fill="#ffffff" fillOpacity="0.72" />
      <path d="M232 178H28.5A2.5 2.5 0 0 1 26 175.5V24.5A2.5 2.5 0 0 1 28.5 22h263A2.5 2.5 0 0 1 294 24.5v151A2.5 2.5 0 0 1 291.5 178H268" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" />
      <path d="M268 178V142 A36 36 0 0 0 232 178" fill="none" stroke={ink} strokeWidth="1.5" strokeDasharray="3 4" opacity="0.6" />
      <path d="M268 178V142" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
      {/* window */}
      <path d="M26 62v64" stroke={paper} strokeWidth="5" />
      <path d="M24 62v64 M28 62v64" stroke={ink} strokeWidth="1.5" />
      {/* what a projector throws on the wall */}
      {has("projector") && <path d={`M${MIDDLE.x} ${MIDDLE.y - 24} L120 30 H200 Z`} fill={seat} opacity="0.35" />}
      {screen && <rect x="116" y="26" width="88" height="7" rx="3.5" fill={ink} />}
      {has("video") && <circle cx="160" cy={screen ? 41 : 33} r="4.5" fill={ink} />}
      {has("whiteboard") && <rect x="280" y="62" width="9" height="62" rx="3" fill="#ffffff" stroke={ink} strokeWidth="1.8" />}
      {/* plant */}
      <g transform="translate(48 46)" fill={seat}>
        {[0, 60, 120, 180, 240, 300].map((turn) => (
          <ellipse key={turn} cx="0" cy="-8" rx="4.5" ry="8" transform={`rotate(${turn})`} />
        ))}
        <circle r="3.5" fill={ink} />
      </g>
      {/* chairs, then the table on top of them */}
      {seats.map((chair, i) => (
        <g key={i} transform={`translate(${chair.x.toFixed(1)} ${chair.y.toFixed(1)}) rotate(${chair.turn})`}>
          <rect x="-7.5" y="-5" width="15" height="13" rx="4.5" fill={seat} />
          <path d="M-7.5 -5.5q7.5 -4 15 0" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ))}
      <rect
        x={MIDDLE.x - table.w / 2}
        y={MIDDLE.y - table.h / 2}
        width={table.w}
        height={table.h}
        rx={table.round ? table.w / 2 : 12}
        fill="#ffffff"
        stroke={ink}
        strokeWidth="2.4"
      />
    </svg>
  );
}
