import { z } from "zod";
import type { OperationalOrder } from "./operational-issues";

export const OPERATIONAL_QUEUE_PAGE_SIZE = 20;
const day = z.iso.date();
export const operationalQueueInputSchema = z.object({
  overview: z.boolean().optional(),
  status: z.enum(["pending","approved","completed","cancelled"]).optional(),
  oldest: z.boolean().optional(),
  search: z.string().max(200).optional(),
  page: z.number().int().min(1).max(1_000_000).optional(),
  recipientId: z.number().int().positive().optional(),
  dateFrom: day.optional(),
  dateTo: day.optional(),
  focusOrderId: z.number().int().positive().optional(),
}).refine(input => !input.dateFrom || !input.dateTo || input.dateFrom <= input.dateTo, {
  message: "تاريخ النهاية يجب ألا يسبق تاريخ البداية", path: ["dateTo"],
});
export type OperationalQueueInput = z.infer<typeof operationalQueueInputSchema>;
export type OperationalRecipient = { id: number; name: string };
export type OperationalQueuePage = {
  overviewCounts?: {pending:number;approved:number};
  orders: OperationalOrder[]; total: number; page: number; recipients: OperationalRecipient[];
};
export type OperationalListResponse = {
  overviewCounts?: OperationalQueuePage["overviewCounts"];
  enabled: boolean; orders: OperationalOrder[];
  total?: number; page?: number; recipients?: OperationalRecipient[];
};
export type OperationalDatePreset = "all" | "today" | "yesterday" | "custom";
export function operationalDateRange(preset: OperationalDatePreset, from = "", to = "", now = new Date()) {
  if (preset === "all") return {};
  if (preset === "custom") return { dateFrom: from || undefined, dateTo: to || undefined };
  const offset = preset === "yesterday" ? 86_400_000 : 0;
  const date = new Date(now.getTime() + 10_800_000 - offset).toISOString().slice(0, 10);
  return { dateFrom: date, dateTo: date };
}
/** Indexed UTC bounds for inclusive Riyadh calendar dates; never use device local time. */
export function operationalDateBound(date: string, end = false) {
  return new Date(Date.parse(`${date}T00:00:00+03:00`) + (end ? 86_400_000 : 0))
    .toISOString().slice(0, 19).replace("T", " ");
}
