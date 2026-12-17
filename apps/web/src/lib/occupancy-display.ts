import type { OccupancyIndicator } from "./calendar-types";
import type { OccupancyDisplayStrength } from "./preferences";

/** Calendar cell outline from occupancy indicators and display preference. */
export function occupancyCellChrome(
  strength: OccupancyDisplayStrength,
  items: OccupancyIndicator[],
): string {
  if (items.length === 0) return "";

  const hasRed = items.some((o) => o.status === "red");
  const dominant = hasRed ? "red" : "green";

  if (strength === "subtle") {
    return dominant === "red" ? "ring-1 ring-inset ring-red-300/70" : "ring-1 ring-inset ring-green-300/70";
  }

  if (strength === "strong") {
    return dominant === "red"
      ? "ring-2 ring-inset ring-red-500/80 bg-red-50/90"
      : "ring-2 ring-inset ring-green-500/80 bg-green-50/90";
  }

  return dominant === "red"
    ? "ring-2 ring-inset ring-red-400/75 bg-red-50/70"
    : "ring-2 ring-inset ring-green-400/75 bg-green-50/70";
}
