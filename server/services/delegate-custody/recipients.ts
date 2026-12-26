import { groupReadRows } from "../../_core/authz/read-batch.ts";
import type { Delivery, Lot } from "./source.ts";

// A receipt quantity is in purchase units. Both originalQuantity and delivery
// movements are already in issue units. Never consume a different lot by SKU.
function thousandths(value: string) {
  const text = String(value);
  if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole + fraction.padEnd(3, "0"));
}

export function describeRecipients(lots: Lot[], byLot: Map<number, Delivery[]>) {
  const recipients = new Map<string, { userId: number | null; name: string; unit: string; quantity: number }>();
  let incomplete = !lots.length;
  for (const lot of lots) {
    const unit = lot.issueUnit?.trim();
    let capacity = thousandths(lot.originalQuantity);
    const remaining = thousandths(lot.remainingQuantity);
    if (!unit || !capacity || remaining == null || remaining > capacity) {
      incomplete = true;
      continue;
    }
    for (const rows of Array.from(groupReadRows(byLot.get(lot.id) ?? [], d => d.movementId).values())) {
      const d = rows[0];
      const quantity = thousandths(d.quantity);
      const mismatch = [d.unitSnapshot, d.documentUnit].some(u => u?.trim() && u.trim() !== unit);
      if (rows.length !== 1 || !quantity || mismatch || (d.documentLotId != null && d.documentLotId !== lot.id)) {
        incomplete = true;
        break;
      }
      const attributable = Math.min(capacity, quantity);
      capacity -= attributable;
      if (attributable !== quantity) incomplete = true;
      if (!attributable) continue;
      const name = d.deliveredToName?.trim() || "غير محدد";
      const userId = d.deliveredToId;
      const key = JSON.stringify([userId ?? name, unit]);
      const existing = recipients.get(key);
      recipients.set(key, { userId, name, unit, quantity: (existing?.quantity ?? 0) + attributable });
    }
    // A balance change alone proves neither delivery nor the recipient's identity.
    if (remaining < capacity) incomplete = true;
  }
  const people = Array.from(recipients.values(), r => ({ ...r, quantity: r.quantity / 1000 }));
  return { people, incomplete, label: people.length ? null : incomplete ? "غير محدد" : "لم يُصرف" };
}
