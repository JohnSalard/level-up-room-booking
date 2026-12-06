import type { Equipment } from "./types";

export const EQUIPMENT: { value: Equipment; label: string }[] = [
  { value: "projector", label: "Projector" },
  { value: "video", label: "Video call" },
  { value: "whiteboard", label: "Whiteboard" },
  { value: "tv", label: "TV screen" },
];

export function equipmentLabel(value: Equipment): string {
  return EQUIPMENT.find((item) => item.value === value)?.label ?? value;
}

/** keeps only known equipment values from form or query input */
export function pickEquipment(values: unknown): Equipment[] {
  const list = (Array.isArray(values) ? values : typeof values === "string" ? values.split(",") : []).map(String);
  return EQUIPMENT.map((item) => item.value).filter((value) => list.includes(value));
}
