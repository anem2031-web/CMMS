export const CUSTODY_START = "2027-01-01";
export const CUSTODY_PATH = "/delegate-custody";
export const CUSTODY_ROLES = [
  "owner",
  "admin",
  "accountant",
  "warehouse",
  "senior_management",
  "executive_director",
  "delegate",
  "delegate_manager",
] as const;
export function custodyScope(role?: string | null) {
  switch (role) {
    case "owner":
    case "admin":
    case "accountant":
    case "warehouse":
      return "issue";
    case "senior_management":
    case "executive_director":
      return "read";
    case "delegate":
    case "delegate_manager":
      return "own";
    default:
      return "none";
  }
}
type Identity = { role?: string | null; isActive?: number | null };
export function custodyRpcAllowed(user: Identity | null | undefined, type: string, path: string) {
  if (!path.startsWith("delegateCustody.")) return true;
  const scope = custodyScope(user?.role);
  if (user?.isActive !== 1 || scope === "none") return false;
  if (type === "mutation") return path === "delegateCustody.issue" && scope === "issue";
  if (type !== "query") return false;
  if (["delegateCustody.archive", "delegateCustody.detail"].includes(path)) return true;
  return (
    scope !== "own" &&
    ["delegateCustody.delegates", "delegateCustody.candidates", "delegateCustody.late"].includes(path)
  );
}
export function custodyHttpAllowed(user: Identity | null | undefined, method: string, path: string) {
  if (!path.startsWith("/api/delegate-custody/")) return true;
  const scope = custodyScope(user?.role);
  if (user?.isActive !== 1 || scope === "none") return false;
  return (
    (method === "POST" && scope === "issue" && path === "/api/delegate-custody/upload") ||
    (method === "GET" &&
      (/^\/api\/delegate-custody\/attachments\/[1-9]\d*$/.test(path) ||
        /^\/api\/delegate-custody\/statements\/[1-9]\d*\/pdf$/.test(path)))
  );
}
