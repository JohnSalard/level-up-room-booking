import type { Room } from "@/lib/types";

/** Every room is drawn as the same architect's plan, so the plans compare at a glance: light from the top left,
 *  slate walls on dotted drafting paper, furniture that casts a soft shadow. */
const PLAN = { ink: "#1f3f50", seat: "#c6d7e1", seatEdge: "#9db6c4", shadow: "#16313f", glass: ["#dff0f7", "#a6cde0"], leaf: "#8fb5a2" };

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
  const { ink, seat, seatEdge, shadow, glass, leaf } = PLAN;
  const { table, seats } = layOut(room.capacity);
  const has = (item: Room["equipment"][number]) => room.equipment.includes(item);
  const screen = has("tv") || has("projector");
  // ids of the paper, grid, glass and beam: unique per room, as a page shows many plans
  const id = `plan-${room.id}`;
  const top = -headroom;
  const height = 200 + headroom;
  const tableX = MIDDLE.x - table.w / 2;
  const tableY = MIDDLE.y - table.h / 2;
  const tableR = table.round ? table.w / 2 : 12;

  return (
    <svg viewBox={`0 ${top} 320 ${height}`} className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#f5f8fa" />
          <stop offset="1" stopColor="#e5edf2" />
        </linearGradient>
        <pattern id={`${id}-grid`} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.9" fill="#c3d2db" />
        </pattern>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={glass[0]} />
          <stop offset="1" stopColor={glass[1]} />
        </linearGradient>
        <linearGradient id={`${id}-beam`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#2e6f8e" stopOpacity="0" />
          <stop offset="1" stopColor="#2e6f8e" stopOpacity="0.26" />
        </linearGradient>
        <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f6f9fb" />
        </linearGradient>
      </defs>
      <rect y={top} width="320" height={height} fill={`url(#${id}-paper)`} />
      <rect y={top} width="320" height={height} fill={`url(#${id}-grid)`} />
      {/* the room sits on the paper: its shadow falls down and to the right */}
      <rect x="31" y="28" width="268" height="156" rx="6" fill={shadow} opacity="0.1" />
      <rect x="26" y="22" width="268" height="156" rx="4" fill={`url(#${id}-floor)`} />
      {/* walls, with a gap for the door at the bottom right, and a light edge on their inner side */}
      <path d="M232 178H28.5A2.5 2.5 0 0 1 26 175.5V24.5A2.5 2.5 0 0 1 28.5 22h263A2.5 2.5 0 0 1 294 24.5v151A2.5 2.5 0 0 1 291.5 178H268" fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round" />
      <path d="M232 174.5H30V25.5h260v149h-22" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.9" />
      <path d="M268 178V142 A36 36 0 0 0 232 178" fill="none" stroke={ink} strokeWidth="1.3" strokeDasharray="3 4" opacity="0.5" />
      <path d="M268 178V142" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
      {/* window: glass set in the left wall */}
      <rect x="22.5" y="60" width="7" height="68" rx="2" fill={`url(#${id}-glass)`} stroke={ink} strokeWidth="1.4" />
      <path d="M26 60v68" stroke="#ffffff" strokeWidth="0.8" opacity="0.8" />
      {/* what a projector throws on the wall */}
      {has("projector") && <path d={`M${MIDDLE.x} ${MIDDLE.y - 26} L118 34 H202 Z`} fill={`url(#${id}-beam)`} />}
      {screen && (
        <g>
          <rect x="114" y="26.5" width="92" height="8" rx="3" fill="#18262e" />
          <path d="M118 28.5h84" stroke="#6d8c9c" strokeWidth="1" strokeLinecap="round" />
        </g>
      )}
      {has("video") && (
        <g transform={`translate(160 ${screen ? 43 : 34})`}>
          <circle r="4.6" fill="#18262e" />
          <circle cx="-1.2" cy="-1.2" r="1.3" fill="#8fb3c6" />
        </g>
      )}
      {has("whiteboard") && (
        <g>
          <rect x="280.5" y="60" width="9" height="66" rx="2.5" fill="#ffffff" stroke={ink} strokeWidth="1.6" />
          <path d="M283.5 68v12 M286 72v18" stroke="#2e6f8e" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
        </g>
      )}
      {/* a plant by the window */}
      <g transform="translate(50 46)">
        <circle cx="1.5" cy="2" r="9" fill={shadow} opacity="0.08" />
        {[0, 72, 144, 216, 288].map((turn) => (
          <ellipse key={turn} cx="0" cy="-6.5" rx="3.6" ry="7" fill={leaf} transform={`rotate(${turn})`} />
        ))}
        <circle r="3" fill="#5f8c77" />
      </g>
      {/* chairs, each with its shadow, then the table on top of them */}
      {seats.map((chair, i) => (
        <g key={i} transform={`translate(${chair.x.toFixed(1)} ${chair.y.toFixed(1)}) rotate(${chair.turn})`}>
          <rect x="-6.5" y="-3.5" width="15" height="13" rx="4.5" fill={shadow} opacity="0.12" />
          <rect x="-7.5" y="-5" width="15" height="13" rx="4.5" fill={seat} stroke={seatEdge} strokeWidth="0.8" />
          <path d="M-7.5 -5.5q7.5 -4 15 0" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ))}
      <rect x={tableX + 2.5} y={tableY + 3.5} width={table.w} height={table.h} rx={tableR} fill={shadow} opacity="0.12" />
      <rect x={tableX} y={tableY} width={table.w} height={table.h} rx={tableR} fill="#fdfcfa" stroke={ink} strokeWidth="2.2" />
      {!table.round && table.w > 60 && (
        <path d={`M${tableX + 8} ${tableY + 6}h${table.w - 16}`} stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.9" />
      )}
    </svg>
  );
}
