import { z } from "zod";
import { field, id } from "./fields";

const status = "supply_form_prepared";
const positive = z.number().int().positive().safe();
const kind = z.enum(["purchase", "transfer"]);

export const preparationRule = {
  path: "ticketTeamExecution.prepareSupply",
  entityType: "ticket_material_need",
  status,
  after: z.strictObject({
    status: z.literal(status),
    assignmentId: positive,
    kind,
  }),
};

export function preparationInput(input: unknown) {
  const assignmentId = id(field(input, "assignmentId"));
  const needId = id(field(input, "needId"));
  const selected = kind.safeParse(field(input, "kind")).data;
  if (assignmentId && needId && selected)
    return { assignmentId, needId, kind: selected };
}

export function preparationDetails(
  entityId: number | undefined,
  meta: ReturnType<typeof preparationInput>,
  data: unknown
) {
  // No purchase, transfer, issue or assignment revision is implied by a prepared form.
  const quantity = field(data, "quantity");
  if (
    !meta ||
    entityId !== meta.needId ||
    field(data, "assignmentId") !== meta.assignmentId ||
    !id(field(data, "catalogItemId")) ||
    typeof quantity !== "number" ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    (field(data, "replacementFulfillment") === true && meta.kind !== "transfer")
  )
    return { outcome: "not_completed" as const, reasonCode: "INCOMPLETE" };
  return {
    outcome: "success" as const,
    entityId,
    after: { status, assignmentId: meta.assignmentId, kind: meta.kind },
  };
}
