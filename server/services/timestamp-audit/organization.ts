import { z } from "zod";
import { field, id } from "./fields";

const positive = z.number().int().positive().safe();
function rule<T extends z.ZodRawShape>(
  status: string,
  fields: T,
  canBeUnchanged = false
) {
  return {
    status,
    after: z.strictObject({ status: z.literal(status), ...fields }),
    canBeUnchanged,
  };
}
// Only team management reports whether a requested change took effect.
export const organizationRules = {
  "maintenanceTeams.create": rule("created", {}),
  "maintenanceTeams.save": rule("team_saved", {}, true),
  "maintenanceTeams.setActive": rule(
    "team_activity_changed",
    { active: z.boolean() },
    true
  ),
  "maintenanceTeams.setMembership": rule(
    "membership_changed",
    { memberUserId: positive, active: z.boolean() },
    true
  ),
  "sections.create": rule("created", { siteId: positive }),
  "sections.update": rule("update_accepted", {}),
  "sections.delete": rule("delete_accepted", {}),
  "sites.create": rule("created", {}),
  "sites.update": rule("update_accepted", {}),
  "sites.delete": rule("delete_accepted", {}),
  "technicians.create": rule("created", {}),
  "technicians.update": rule("update_accepted", {}),
  "technicians.delete": rule("delete_accepted", {}),
  "users.updateSpecialty": rule("specialty_update_accepted", {}),
};

export function organizationRule(path: string) {
  return Object.hasOwn(organizationRules, path)
    ? organizationRules[path as keyof typeof organizationRules]
    : undefined;
}

type Meta = {
  siteId?: number;
  active?: boolean;
  memberUserId?: number;
  hasUpdate?: boolean;
};
export function organizationInput(path: string, input: unknown): Meta {
  const has = (...keys: string[]) =>
    keys.some(key => field(input, key) !== undefined);
  switch (path) {
    case "maintenanceTeams.setActive":
    case "maintenanceTeams.setMembership": {
      const active = field(input, "active");
      return {
        active: typeof active === "boolean" ? active : undefined,
        memberUserId:
          path === "maintenanceTeams.setMembership"
            ? id(field(input, "userId"))
            : undefined,
      };
    }
    case "sections.create":
      return { siteId: id(field(input, "siteId")) };
    case "sections.update":
      return { hasUpdate: has("name", "description", "isActive") };
    case "sites.update":
      return { hasUpdate: has("name", "description", "address") };
    case "technicians.update":
      return { hasUpdate: has("name", "specialty", "status") };
    case "users.updateSpecialty":
      return { hasUpdate: has("specialty", "specialtyEn", "specialtyUr") };
    default:
      return {};
  }
}

export function organizationDetails(
  path: string,
  target: number | undefined,
  meta: Meta,
  data: unknown
) {
  const incomplete = {
    outcome: "not_completed" as const,
    reasonCode: "INCOMPLETE",
  };
  const action = organizationRule(path);
  if (!target || !action) return incomplete;
  const done = (extra: Record<string, number | boolean> = {}) => ({
    outcome: "success" as const,
    entityId: target,
    after: { status: action.status, ...extra },
  });
  if (action.canBeUnchanged) {
    const { active, memberUserId } = meta;
    if (
      (path !== "maintenanceTeams.save" && active === undefined) ||
      (path === "maintenanceTeams.setMembership" && !memberUserId)
    )
      return incomplete;
    const changed = field(data, "changed");
    if (changed === false)
      return { ...incomplete, entityId: target, reasonCode: "NO_CHANGE" };
    if (changed !== true) return incomplete;
    if (active === undefined) return done();
    return memberUserId ? done({ active, memberUserId }) : done({ active });
  }
  switch (path) {
    case "sections.create":
      return meta.siteId && field(data, "id") === target
        ? done({ siteId: meta.siteId })
        : incomplete;
    case "maintenanceTeams.create":
    case "sites.create":
    case "technicians.create":
      return field(data, "id") === target ? done() : incomplete;
    case "sections.update":
    case "sites.update":
    case "technicians.update":
    case "users.updateSpecialty":
      return meta.hasUpdate && field(data, "success") === true
        ? done()
        : incomplete;
    case "sections.delete":
    case "sites.delete":
    case "technicians.delete":
      return field(data, "success") === true ? done() : incomplete;
    default:
      return incomplete;
  }
}
