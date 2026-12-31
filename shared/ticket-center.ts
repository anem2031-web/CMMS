import { z } from "zod";

export const centerGroups = [
  "open",
  "triage",
  "teams",
  "purchases",
  "follow",
  "closure",
] as const;
export const centerBranches = {
  follow: ["warehouse", "external", "supervisor"],
  purchases: ["pricing", "approval", "buying", "delivery"],
} as const;
export const ticketCenterInput = z
  .object({
    group: z.enum([...centerGroups, "all", "closed"]),
    branch: z
      .enum([...centerBranches.follow, ...centerBranches.purchases])
      .optional(),
    // Restore retired sort values from older browser history and clients.
    order: z
      .enum(["newest", "oldest", "updated", "important", "longest"])
      .default("newest")
      .transform(order => order === "important" || order === "longest" ? "newest" : order),
    wait: z.enum(["short", "day", "long"]).optional(),
    team: z.string().trim().min(1).max(200).optional(),
    owner: z
      .enum([
        "warehouse",
        "external",
        "supervisor",
        "accounting",
        "management",
        "delegate",
        "team",
        "triage",
        "purchases",
      ])
      .optional(),
    from: z.string().date().optional(),
    to: z.string().date().optional(),
    attention: z.enum(["stale", "unassigned"]).optional(),
  })
  .strict()
  .refine(
    v =>
      !v.branch ||
      ((v.group === "follow" || v.group === "purchases") &&
        (centerBranches[v.group] as readonly string[]).includes(v.branch))
  );
export type CenterFilter = z.infer<typeof ticketCenterInput>;
export type CenterCounts = Record<
  | (typeof centerGroups)[number]
  | NonNullable<CenterFilter["branch"]>
  | "critical",
  number
>;
export type CenterRow = {
  sourceId: number;
  assignmentId: number | null;
  sourceNumber: string;
  sourceStatus: string;
  teamName: string | null;
  owner: CenterFilter["owner"] | null;
  person: string | null;
  stage: string | null;
  branch: CenterFilter["branch"] | null;
  started: number | null;
  created: number;
  ended: number | null;
  closed: boolean;
};
