const PATHS = {
  rooms: "M4 20V5.5A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5V20 M2 20h20 M16 9h2.5A1.5 1.5 0 0 1 20 10.5V20 M12.5 12.5v.01",
  find: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z M15.5 15.5L20.5 20.5",
  calendar: "M4.5 6.5A1.5 1.5 0 0 1 6 5h12a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 18 20H6a1.5 1.5 0 0 1-1.5-1.5z M4.5 10h15 M8.5 3v4 M15.5 3v4",
  bookings: "M5 4.5h14v16l-3.5-2-3.5 2-3.5-2-3.5 2z M9 9h6 M9 13h4",
  waitlist: "M7 3.5h10 M7 20.5h10 M8 3.5v3.2c0 2.3 4 3.2 4 5.3s-4 3-4 5.3v3.2 M16 3.5v3.2c0 2.3-4 3.2-4 5.3s4 3 4 5.3v3.2",
  admin: "M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z M9 12l2.2 2.2L15.2 10",
  dashboard: "M4 20h16 M6.5 20v-7 M12 20V5 M17.5 20v-10",
  audit: "M8 6h12 M8 12h12 M8 18h12 M4 6v.01 M4 12v.01 M4 18v.01",
  building: "M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21 M3.5 21h17 M9.5 7.5h1 M13.5 7.5h1 M9.5 11.5h1 M13.5 11.5h1 M10.5 21v-4.5h3V21",
  floor: "M4 19h4v-4h4v-4h4V7h4",
  people: "M9 5a3.25 3.25 0 1 1 0 6.5A3.25 3.25 0 0 1 9 5z M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5 M15.5 5.3a3.25 3.25 0 0 1 0 6 M17.5 14.9c1.9.7 3.1 2.3 3.5 4.6",
} as const;

export type IconName = keyof typeof PATHS;

/** One line icon, 24 by 24, in the colour of the text around it. Decorative: the text next to it carries the meaning. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" className="icon">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
