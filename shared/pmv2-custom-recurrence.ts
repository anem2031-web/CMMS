export type SelectedDates = {
  kind: "custom";
  startDate: string;
  unit: "week" | "month";
  count: number;
  days: number[];
};

export type LegacyInterval = {
  kind: "custom";
  startDate: string;
  unit: "day" | "week" | "month";
  interval: number;
};

/** Weeks use JS weekdays (Sunday = 0). Months use calendar dates (1..31). */
export function validSelectedDates({ unit, count, days }: Pick<SelectedDates, "unit" | "count" | "days">) {
  const min = unit === "week" ? 0 : 1;
  const max = unit === "week" ? 6 : 31;
  return (unit === "week" || unit === "month") && Number.isInteger(count) && count > 0 &&
    count <= max - min + 1 && Array.isArray(days) && days.length === count &&
    new Set(days).size === count && days.every(day => Number.isInteger(day) && day >= min && day <= max);
}
