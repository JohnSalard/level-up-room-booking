import { describe, expect, it } from "vitest";
import { csvCell, escapeIcsText, foldIcsLine, icsFileName, toCsv } from "../../apps/api/src/bookings/exports.ts";
import type { Booking } from "../../apps/api/src/bookings/types.ts";

describe("iCalendar text", () => {
  it("escapes backslashes, commas, semicolons and line breaks", () => {
    expect(escapeIcsText("a\\b, c; d\r\ne")).toBe("a\\\\b\\, c\\; d\\ne");
  });

  it("folds long lines at 75 octets without splitting a character", () => {
    const line = `SUMMARY:${"ห้องประชุม".repeat(6)}`;
    const folded = foldIcsLine(line).split("\r\n");
    expect(folded.length).toBeGreaterThan(1);
    for (const part of folded) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.map((part, i) => (i === 0 ? part : part.slice(1))).join("")).toBe(line);
    expect(foldIcsLine("SHORT:1")).toBe("SHORT:1");
  });

  it("names the file after the date and the title", () => {
    const booking = { title: "Sprint planning!", startAt: new Date("2030-01-15T10:00:00+07:00") } as Booking;
    expect(icsFileName(booking)).toBe("booking-2030-01-15-sprint-planning.ics");
    expect(icsFileName({ ...booking, title: "ประชุม" })).toBe("booking-2030-01-15.ics");
  });
});

describe("CSV", () => {
  it("quotes cells that need it and defuses spreadsheet formulas", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
  });

  it("joins rows with CRLF", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x\r\n");
  });
});
