// node --import tsx --test server/tests/undoWarehouseDelivery.node.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { router } from "../routers/_shared/procedures.ts";
import { createUndoWarehouseDelivery } from "../routers/purchase/undo-warehouse-delivery.ts";
import { users, purchaseOrders, purchaseOrderItems, warehouseReceiptItems, inventoryTransactions, auditLogs } from "../../drizzle/schema.ts";

const dialect = new MySqlDialect();
const row = (id, purchaseOrderId = 7) => ({
  id, purchaseOrderId, status: "delivered_to_warehouse", supplierInvoiceNumber: "31562",
  receivedById: 92, receivedAt: "2026-12-30 10:00:04", receivedQuantity: 4,
});
const selection = rows => ({ invoiceNumber: "31562", items: rows.map(item => ({ itemId: item.id, purchaseOrderId: item.purchaseOrderId })) });

function setup(rows = [row(1)], role = "senior_management") {
  const user = { id: 42, role, isActive: 1 };
  const orders = [...new Set(rows.map(item => item.purchaseOrderId))].sort((a,b) => a-b)
    .map(id => ({ id, status: id === 7 ? "received" : "partial_purchase", ticketId: null }));
  const data = new Map([[users, [{...user}]], [purchaseOrders, orders], [purchaseOrderItems, rows],
    [warehouseReceiptItems, []], [inventoryTransactions, []]]);
  const reads = [], writes = [], tickets = [];
  const tx = {
    select() {
      return {
        from(table) { this.table = table; return this; },
        innerJoin() { return this; }, orderBy() { return this; }, limit() { return this; },
        where(condition) { this.whereSql = dialect.sqlToQuery(condition); return this; },
        for(lock) {
          assert.equal(lock, "update");
          reads.push(this.whereSql);
          return data.get(this.table);
        },
      };
    },
    update(table) {
      return { set: changes => ({ where: condition => writes.push({ table, changes, ...dialect.sqlToQuery(condition) }) }) };
    },
    insert(table) { return { values: logs => writes.push({ table, logs }) }; },
  };
  const transaction = async run => run(tx);
  const api = router({ purchaseOrders: router({
    undoWarehouseDelivery: createUndoWarehouseDelivery(transaction, async (po, actor, note, connection) => {
      assert.equal(connection, tx);
      tickets.push([po, actor]);
    }),
  }) });
  const undo = api.createCaller({ user }).purchaseOrders.undoWarehouseDelivery;
  return { undo, data, reads, writes, tickets, orders };
}

for (const role of ["senior_management", "owner", "admin"]) {
  test(role + " can return only the selected item and preserve the purchase and photos", async () => {
    const { undo, writes, orders, tickets, reads } = setup([row(1)], role);
    orders[0].ticketId = 30;
    assert.deepEqual(await undo(selection([row(1)])), { itemIds: [1], orderIds: [7] });
    assert.equal(writes[0].table, purchaseOrderItems);
    assert.deepEqual(writes[0].params, [1]);
    assert.deepEqual(writes[0].changes, { status: "purchased", receivedQuantity: null, receivedAt: null,
      supplierInvoiceNumber: null, receivedById: null });
    assert.equal(writes[1].table, purchaseOrders);
    assert.deepEqual(writes[1].changes, {status:"purchased"});
    assert.equal(writes[2].table, auditLogs);
    assert.deepEqual(writes[2].logs[0].oldValues, row(1));
    assert.equal(writes[2].logs[0].userId, 42);
    assert.deepEqual(tickets, [[7, 42]]);
    assert.deepEqual(reads[3].params, [1, "confirmed"]);
    assert.deepEqual(reads[4].params, [1, "in"]);
  });
}
for (const role of ["delegate","delegate_manager","accountant","warehouse","executive_director","food_warehouse_assistant","technician","observer"]) {
  test(role + " cannot undo via a direct RPC", async () => {
    const { undo, writes } = setup([row(1)], role);
    await assert.rejects(undo(selection([row(1)])), e => e.code === "FORBIDDEN");
    assert.equal(writes.length, 0);
  });
}
test("a full group with repeated and mixed parent IDs uses bounded locked reads and preserves partial headers", async () => {
  const rows = Array.from({length:500}, (_,i) => row(i+1, 7 + i%2));
  const { undo, reads, writes } = setup(rows);
  await undo(selection([...rows].reverse()));
  assert.equal(reads.length, 5);
  assert.deepEqual(reads[1].params, [7,8]);
  assert.deepEqual(writes[0].params, rows.map(item => item.id));
  assert.deepEqual(writes[1].params, [7]);
  assert.equal(writes[2].logs.length, 500);
});
for (const [label, change] of [
  ["missing order", data => data.get(purchaseOrders).pop()],
  ["closed order", data => data.get(purchaseOrders)[0].status = "closed"],
  ["wrong parent", data => data.get(purchaseOrderItems)[1].purchaseOrderId = 8],
  ["missing item", data => data.get(purchaseOrderItems).pop()],
  ["other invoice", data => data.get(purchaseOrderItems)[1].supplierInvoiceNumber = "31563"],
  ["already returned", data => data.get(purchaseOrderItems)[1].status = "purchased"],
  ["already issued", data => data.get(purchaseOrderItems)[1].deliveredQuantity = 1],
  ["confirmed receipt", data => data.get(warehouseReceiptItems).push({id:12})],
  ["existing stock movement", data => data.get(inventoryTransactions).push({id:10})],
  ["inactive account", data => data.get(users)[0].isActive = 0],
  ["changed role", data => data.get(users)[0].role = "delegate"],
]) {
  test(label + " blocks the entire group before any write, also for owner", async () => {
    const { undo, data, writes } = setup([row(1), row(2)], "owner");
    change(data);
    await assert.rejects(undo(selection([row(1),row(2)])), e => ["CONFLICT","FORBIDDEN"].includes(e.code));
    assert.equal(writes.length, 0);
  });
}
test("rechecks eligibility on each request and rejects duplicate IDs", async () => {
  const { undo, data, writes } = setup();
  await assert.rejects(undo(selection([row(1), row(1)])), e => e.code === "BAD_REQUEST");
  await undo(selection([row(1)]));
  data.get(warehouseReceiptItems).push({id:13});
  await assert.rejects(undo(selection([row(1)])), e => e.code === "CONFLICT");
  assert.equal(writes.length, 3);
});

test("management permission revoked between viewing the group and confirming never writes", async () => {
  const { undo, data, writes } = setup();
  data.get(users)[0].role = "warehouse";
  await assert.rejects(undo(selection([row(1)])), e => e.code === "FORBIDDEN");
  assert.equal(writes.length, 0);
});
