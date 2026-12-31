import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { allocatePurchaseDiscount, discountedSubtotal, lineWithVat, purchaseLineTotals, purchaseReceiptError, purchaseReceiptReview, roundItemVat, riyadhInvoiceDay, suggestedInvoiceAmounts } from "../../shared/purchase-receipt-totals";
import { router } from "../routers/_shared/procedures";

const f = vi.hoisted(() => ({
  orders: [] as any[], items: [] as any[], receipts: [] as any[], lines: [] as any[],
  lots: [] as any[], movements: [] as any[], inventory: [] as any[], reads: [] as any[],
  suppliers: [] as any[], candidate: null as any, failVatRead: false,
  failLot: false, changeAtLock: false, lotsEnabled: true, tx: null as any,
}));
// No environment, connection pool, OCR, network or live DB is loaded.
vi.mock("../_core/db/client", () => ({ getDb: async () => { throw Error("live database forbidden"); } }));
vi.mock("../_core/llm", () => ({ invokeLLM: vi.fn() }));
vi.mock("../_core/ai-response-cache", () => ({ withAiResponseCache: vi.fn() }));
vi.mock("../services/ocr/invoiceOcr.service", () => ({ analyzeInvoiceFromUrl: vi.fn(), analyzeInvoiceFromBase64: vi.fn() }));
vi.mock("../_core/catalog-unit-governance", () => ({ getActiveCatalogUnitCanonicalName: async (unit: string) => unit }));
vi.mock("../_core/inventory-lots", () => ({
  isInventoryLotsEnabled: () => f.lotsEnabled,
  createReceiptInventoryLot: async (data: any) => {
    if (f.failLot && f.lots.length === 1) throw Error("second lot failed");
    f.lots.push(data);
    return { lotId: f.lots.length, lotCode: `LOT-${f.lots.length}`, trackingToken: `TOKEN-${f.lots.length}` };
  },
}));
vi.mock("../_core/db", () => ({
  getDb: async () => f.tx,
  getPurchaseOrderById: async (id: number) => f.orders.find(order => order.id === id),
  getPOItems: async (id: number) => f.items.filter(item => item.purchaseOrderId === id),
  checkDuplicateInvoice: async () => f.receipts.length ? f.receipts[0] : null,
  withTransaction: async (work: any) => {
    const before = structuredClone({ orders:f.orders,items:f.items,receipts:f.receipts,lines:f.lines,lots:f.lots,movements:f.movements,inventory:f.inventory });
    try { return await work(f.tx); } catch (error) { Object.assign(f, before); throw error; }
  },
  getNextReceiptNumber: async () => "RCV-TEST-1",
  createWarehouseReceiptV2: async (data: any) => { f.receipts.push({ ...data, id: 1 }); return 1; },
  createWarehouseReceiptItem: async (data: any) => { f.lines.push(data); return f.lines.length; },
  getInventoryMatchesByCatalogItemAndWarehouse: async (catalogId: number) =>
    f.inventory.filter(row => row.linkedItemId === catalogId && row.issueUnitApprovedAt).map(({id}) => ({ id })),
  getNextInventoryCode: async () => `INV-${f.inventory.length + 1}`,
  createInventoryItemV2: async (data: any) => { const id=f.inventory.length+1; f.inventory.push({...data,id}); return id; },
  addInventoryTransactionV2: async (data: any, _tx: any, discountedValue?: string) => {
    f.movements.push(data);
    if (discountedValue != null) f.inventory.find(i => i.id === data.inventoryId).totalCostValue = discountedValue;
  },
  updatePOItem: async (id: number, data: any) => { Object.assign(f.items.find(item => item.id === id), data); },
  updatePurchaseOrder: async (id: number, data: any) => { Object.assign(f.orders.find(order => order.id === id), data); },
  getManagerUsers: async () => [], createAuditLog: async () => 1,
  getInventoryItemById: async (id: number) => f.inventory.find(item => item.id === id),
  updateInventoryItemV2: async (id: number, patch: any) => Object.assign(f.inventory.find(item => item.id === id), patch),
}));
import { receiptsV2Router } from "../routers/inventory/receipts.v2.router";
const dialect = new MySqlDialect();
function txFixture() {
  return {
    // The existing supplier-return gate probes the database name even for an
    // ordinary receipt. Keep this fixture outside that unrelated workflow.
    execute: async (query:any) => {
      const statement = dialect.sqlToQuery(query);
      if(statement.sql.includes("SELECT DATABASE()")) return [[{databaseName:"isolated_receipt_fixture"}]];
      if(statement.sql.includes("SELECT id FROM inventory WHERE id")) return [[{id:statement.params[0]}],[]];
      // Optional emergency tables are absent in this ordinary receipt fixture.
      if (statement.sql.includes("information_schema.TABLES")) return [[], []];
      if (/SELECT id FROM purchase_order_items/.test(statement.sql) && statement.sql.includes("reviewRole=")) {
        return [f.items.filter(item => statement.params.includes(item.id) && item.reviewRole === "construction_procurement_manager").slice(0, 1).map(item => ({ id: item.id })), []];
      }
      throw Error("unexpected raw query in isolated grouped receipt fixture");
    },
    select(fields: any) {
      const keys=Object.keys(fields); const read:any={keys,params:[],locked:false}; f.reads.push(read);
      const q:any={ from:()=>q, innerJoin:()=>q, orderBy:()=>q, limit:()=>q,
        where:(sql:any)=>{ read.params=dialect.sqlToQuery(sql).params; return q; },
        for:()=>{read.locked=true; if(f.changeAtLock && keys.includes('purchaseOrderId')) f.items[1].supplierInvoiceNumber='CHANGED-AFTER-READ'; return q;},
        then:(resolve:any,reject:any)=>Promise.resolve().then(()=>{
          if (keys.includes("existingSupplierId")) return f.suppliers.filter(s=>read.params.includes(s.nameAr));
          if (keys.includes("taxNumber")) {
            if (f.failVatRead) throw Error("VAT lookup unavailable");
            if (read.params.length === 1 && typeof read.params[0] === "number") return f.suppliers.filter(s=>s.id===read.params[0]);
            const pattern = new RegExp(read.params.at(-1));
            return f.suppliers.filter(s => s.id === read.params[0] || pattern.test((s.taxNumber ?? "").trim()));
          }
          if (keys.includes("confirmationCount")) return [];
          if (keys.includes("poNumber")) return f.orders.filter(order=>read.params.includes(order.id));
          if (keys.includes("itemId")) return f.lines.filter(line=>f.receipts.some(receipt=>receipt.status==='confirmed' && receipt.id===line.receiptId)).map(line=>({itemId:line.purchaseOrderItemId}));
          if (keys.includes("purchaseOrderId")) return f.items.filter(item=> read.locked
            ? read.params.includes(item.id) && read.params.includes(item.purchaseOrderId)
            : read.params.includes(item.purchaseOrderId) && item.status==='delivered_to_warehouse');
          if (keys.includes("isActive")) return [{id:100,isActive:1}];
          if (keys.includes("unit")) return [{unit:"قطعة"}];
          if (keys.join(',')==='id') return [{id:1}];
          throw Error(`unexpected read ${keys}`);
        }).then(resolve,reject),
      }; return q;
    },
    insert:()=>({values:async(row:any)=>{if(row.extractedName)f.candidate=row;return [{insertId:1}]}}),
    update:()=>({set:()=>({where:async()=>[]})}),
  };
}
const api=router({warehouseReceiptsV2:receiptsV2Router});
const caller=(role='warehouse',isActive=1)=>api.createCaller({user:{id:50,role,isActive,name:'UAT'}} as any);
const input=()=>({purchaseOrderId:1,purchaseOrderIds:[1,2],sourceInvoiceNumber:'SAME-INVOICE',invoiceNumber:'SAME-INVOICE',vendorName:'UAT supplier',isNewSupplier:true,
  vendorTaxNumber:"310000000000003", invoiceDate:"2026-12-24", subtotal:2,taxAmount:0.30,grandTotal:2.30,
  items:[11,22].map(id=>({purchaseOrderItemId:id,linkedItemId:100,itemName:`item-${id}`,receivedQuantity:1,purchaseUnit:'قطعة',issueUnit:'قطعة',conversionFactor:1,unitCost:'1',taxRate:15,taxAmount:'0.15',lineTotal:'1.15'}))});
beforeEach(()=>{
  f.suppliers=[];f.failVatRead=false;f.candidate=null;
  f.orders=[{id:1,poNumber:'PR-A',status:'received'},{id:2,poNumber:'PR-B',status:'received'}];
  f.items=[{id:11,purchaseOrderId:1,status:'delivered_to_warehouse',supplierInvoiceNumber:'SAME-INVOICE',catalogItemId:100,unit:'قطعة',quantity:1},{id:22,purchaseOrderId:2,status:'delivered_to_warehouse',supplierInvoiceNumber:'SAME-INVOICE',catalogItemId:100,unit:'قطعة',quantity:1}];
  f.receipts=[];f.lines=[];f.lots=[];f.movements=[];f.inventory=[];f.reads=[];f.failLot=false;f.changeAtLock=false;f.lotsEnabled=true;f.tx=txFixture();
});
function approvedPack(issueUnit: string, conversionFactor: number) {
  f.inventory.push({ id:77, warehouseId:1, linkedItemId:100, unit:issueUnit, issueUnit, issueUnitApprovedAt:"2026-12-01",
    purchaseUnit:"كرتون", conversionFactor:String(conversionFactor), quantity:0, averageCost:"0", internalCode:"A" });
}

describe("purchase invoice discount", () => {
  const example = () => ({
    ...input(), purchaseOrderIds: undefined, sourceInvoiceNumber: undefined, invoiceNumber: "2264",
    invoiceDiscount: 0.20, subtotal: 4231.30, taxAmount: 634.70, grandTotal: 4866,
    items: [{ ...input().items[0], receivedQuantity: 1950, unitCost: "2.17", taxAmount: "634.70", lineTotal: "4866.00" }],
  });
  it.each([true, false])("keeps original price and exact net stock value for invoice 2264 (lots %s)", async enabled => {
    f.lotsEnabled = enabled;
    const data = example();
    expect(discountedSubtotal(4231.50,0.20)).toBe(4231.30);
    expect(suggestedInvoiceAmounts(4231.30)).toEqual({taxAmount:634.70,grandTotal:4866});
    expect(purchaseLineTotals(data.items[0],"0.20")).toEqual({taxAmount:"634.70",lineTotal:"4866.00"});
    expect(purchaseReceiptReview(data,data.items)).toMatchObject({error:null,netAmounts:["4231.30"],adjustments:["0.00"]});
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2(data);
    expect(f.receipts[0]).toMatchObject({invoiceDiscount:"0.20",subtotal:"4231.3",grandTotal:"4866"});
    expect(f.lines[0]).toMatchObject({unitCost:"2.17",lineTotal:"4866.00"});
    expect(f.movements[0]).toMatchObject({quantity:1950,unitCost:"2.1699",totalCost:"4231.30"});
    expect(f.inventory[0].totalCostValue).toBe("4231.30");
    if (enabled) expect(f.lots[0].issueUnitCost).toBe(2.1699);
  });
  it("adds only the discounted net to an existing inventory balance", async () => {
    f.inventory.push({id:77,warehouseId:1,linkedItemId:100,unit:"قطعة",issueUnit:"قطعة",issueUnitApprovedAt:"2026-12-01",quantity:50,
      averageCost:"2.0000",totalCostValue:"100.00",internalCode:"A"});
    const data = example();
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({...data,items:[{...data.items[0],inventoryId:77}]});
    expect(f.inventory[0]).toMatchObject({averageCost:"2.1657",totalCostValue:"4331.30"});
    expect(f.movements[0].totalCost).toBe("4231.30");
  });
  it("allocates proportionally across purchase orders before converting to issue units",async()=>{
    const data=input();
    approvedPack("قطعة", 10);
    const items=[{...data.items[0],purchaseUnit:"كرتون",conversionFactor:10,unitCost:"30",taxAmount:"4.05",lineTotal:"31.05"},
      {...data.items[1],unitCost:"10",taxAmount:"1.35",lineTotal:"10.35"}];
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({...data,items,invoiceDiscount:4,subtotal:36,taxAmount:5.40,grandTotal:41.40});
    expect(f.lots.map(l=>l.issueUnitCost)).toEqual([2.7,9]);
    expect(f.movements.map(l=>l.totalCost)).toEqual(["27.00","9.00"]);
    expect(f.lines.map(l=>l.unitCost)).toEqual(["30","10"]);
  });
  it("assigns the last halala predictably and permits exact zero-rated invoices",()=>{
    const line = {...input().items[0],taxRate:0,taxAmount:"0",lineTotal:"1"};
    expect(allocatePurchaseDiscount([line,line,line],0.02).shares).toEqual(["0.01","0.01","0.00"]);
    expect(purchaseReceiptError({vatUnregistered:true,invoiceDiscount:0.01,subtotal:1.99,taxAmount:0,grandTotal:1.99},
      [{...line,lineTotal:"0.99"},line])).toBeNull();
    expect(allocatePurchaseDiscount([line,input().items[0]],0.01).error).toBeTruthy();
  });
  it.each([-1,0.201,0.19,0.21,4231.51])("rejects invalid discounts or a one-halala mismatch (%s) before writes", async invoiceDiscount=>{
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({...example(),invoiceDiscount})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(f.reads).toHaveLength(0);
    expect(f.receipts).toHaveLength(0);
  });
});
describe("new non-registered supplier, line rates and invoice date",()=>{
  beforeEach(()=>{ vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date("2026-12-26T21:00:00Z")); });
  afterEach(()=>vi.useRealTimers());
  const untaxed=()=>({...input(),vendorTaxNumber:undefined,vatUnregistered:true,taxAmount:0,grandTotal:2,
    items:input().items.map(i=>({...i,taxRate:0,taxAmount:"0.00",lineTotal:"1.00"}))});
  it("keeps non-registration unavailable until midnight in Riyadh even with a later invoice date",async()=>{
    vi.setSystemTime(new Date("2026-12-26T20:59:59Z"));
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({...untaxed(),invoiceDate:"2026-12-27"})).rejects.toThrow("27 ديسمبر");
    expect(f.receipts).toHaveLength(0);
  });
  it("persists the explicit declaration and zero VAT without a fictitious VAT number",async()=>{
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2(untaxed());
    expect(f.candidate).toMatchObject({vatUnregistered:1,taxNumber:null,status:"pending"});
    expect(f.receipts[0].vatUnregistered).toBe(1);
    expect(f.receipts[0].vendorTaxNumber).toBeUndefined();
    expect(f.lines.map(i=>[i.taxRate,i.taxAmount,i.lineTotal])).toEqual([["0","0.00","1.00"],["0","0.00","1.00"]]);
  });
  it.each([{isNewSupplier:false,catalogSupplierId:7},{vendorTaxNumber:"310000000000003"},
    {taxAmount:0.01,grandTotal:2.01},{items:input().items,taxAmount:0.3,grandTotal:2.3}])("rejects a conflicting declaration %j",async patch=>{
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({...untaxed(),...patch})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(f.receipts).toHaveLength(0);
  });
  const untaxedMaster = {id:7,nameAr:"UAT supplier",nameEn:"Supplier",taxNumber:null,vatUnregistered:1,isActive:1};
  const fromMaster = () => ({...untaxed(),isNewSupplier:false,catalogSupplierId:7});
  it("reuses a declared VAT-free supplier without creating a candidate",async()=>{
    f.suppliers=[untaxedMaster];
    await caller("warehouse").warehouseReceiptsV2.receiveFromPurchaseV2(fromMaster());
    expect(f.receipts[0]).toMatchObject({catalogSupplierId:7,taxAmount:"0",vatUnregistered:1});
    expect(f.receipts[0].vendorTaxNumber).toBeUndefined();
    expect(f.candidate).toBeNull();
    expect(f.lines.map(l=>l.taxRate)).toEqual(["0","0"]);
  });
  it.each([{vatUnregistered:0},{isActive:0},{taxNumber:"310000000000003"},{nameAr:"Other"}])("rejects a false VAT-free master selection %j",async patch=>{
    f.suppliers=[{...untaxedMaster,...patch}];
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(fromMaster())).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(f.receipts).toHaveLength(0);
  });
  it("rejects a supplier already known to the catalogue by name even if inactive",async()=>{
    f.suppliers=[{id:7,isActive:0,nameAr:input().vendorName}];
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(untaxed())).rejects.toThrow("موجود في الكتالوج");
    expect(f.receipts).toHaveLength(0);
  });
  it.each([0,7])("cannot adjust a zero-rated line or submit an unsupported rate %d",async taxRate=>{
    const data=untaxed();
    Object.assign(data.items[0],{taxRate,taxAmount:"0.01",lineTotal:"1.01"});
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({...input(),items:data.items,taxAmount:0.01,grandTotal:2.01})).rejects.toThrow("البند 1");
    expect(f.reads).toHaveLength(0);
  });
  it("uses calendar midnight in Riyadh and denies tomorrow before doing any reads",async()=>{
    expect(riyadhInvoiceDay(Date.parse("2026-12-26T20:59:59Z"))).toBe("2026-12-26");
    expect(riyadhInvoiceDay(Date.parse("2026-12-26T21:00:00Z"))).toBe("2026-12-27");
    const tomorrow=riyadhInvoiceDay(Date.now()+86400000);
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({...input(),invoiceDate:tomorrow})).rejects.toThrow("تاريخ اليوم");
    expect(f.reads).toHaveLength(0);
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({...input(),invoiceDate:riyadhInvoiceDay()});
    expect(f.receipts).toHaveLength(1);
  });
});

describe("purchase supplier VAT in receipt review and at write time", () => {
  const vat = { vendorTaxNumber:"310000000000003" };
  const selected = { ...vat, catalogSupplierId:7 };
  const supplier = {id:7, nameAr:"UAT supplier", nameEn:"UAT supplier", taxNumber:vat.vendorTaxNumber, isActive:1};
  const stored = () => ({...input(),...selected,isNewSupplier:false});
  it.each(["warehouse","admin","owner"])("allows %s to review a unique match without counting itself",async role=>{
    f.suppliers=[supplier,{...supplier,id:8,taxNumber:"320000000000003"}];
    expect(await caller(role).warehouseReceiptsV2.checkSupplierVat(selected)).toEqual({error:null});
    await caller(role).warehouseReceiptsV2.receiveFromPurchaseV2(stored());
    expect(f.receipts[0]).toMatchObject({...selected,vatUnregistered:0});
    expect(f.reads.filter(r=>r.keys.includes("taxNumber"))).toHaveLength(2);
  });
  it.each(["delegate","accountant","senior_management","technician","food_warehouse_manager","food_warehouse_assistant"])("denies %s before supplier lookup",async role=>{
    await expect(caller(role).warehouseReceiptsV2.checkSupplierVat(vat)).rejects.toMatchObject({code:"FORBIDDEN"});
    expect(f.reads).toHaveLength(0);
  });
  it("rejects inactive actors and malformed numbers before lookup",async()=>{
    await expect(caller("warehouse",0).warehouseReceiptsV2.checkSupplierVat(vat)).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(caller().warehouseReceiptsV2.checkSupplierVat({vendorTaxNumber:"123"})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(f.reads).toHaveLength(0);
  });
  it("prevents a new supplier from using an inactive record's VAT",async()=>{
    f.suppliers=[{...supplier,isActive:0}];
    expect((await caller().warehouseReceiptsV2.checkSupplierVat(vat)).error).toContain("غير نشط");
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toThrow("UAT supplier");
    expect(f.receipts).toHaveLength(0);
  });
  it("checks again on write, returns all duplicate names beyond suggestions, and rechecks after correction",async()=>{
    const api=caller().warehouseReceiptsV2;
    f.suppliers=[supplier];
    expect((await api.checkSupplierVat(selected)).error).toBeNull();
    f.suppliers.push(...Array.from({length:7},(_,i)=>({...supplier,id:10+i,nameAr:"duplicate-"+i,isActive:i%2,taxNumber:" ٣1۰000000000003 "})));
    const result=await api.checkSupplierVat(selected);
    expect(result.error).toContain("UAT supplier");
    expect(result.error).toContain("duplicate-6");
    expect(result.error).toContain("غير نشط");
    await expect(api.receiveFromPurchaseV2(stored())).rejects.toThrow("duplicate-6");
    expect(f.receipts).toHaveLength(0);
    expect(f.movements).toHaveLength(0);
    f.suppliers=[supplier];
    expect((await api.checkSupplierVat(selected)).error).toBeNull();
    expect(f.reads.filter(r=>r.keys.includes("taxNumber"))).toHaveLength(4);
  });
  it.each([null,{taxNumber:null},{taxNumber:"000"},{taxNumber:"320000000000003"},{isActive:0}])("blocks missing, invalid, changed or disabled supplier %j",async patch=>{
    f.suppliers=patch ? [{...supplier,...patch}]:[];
    expect((await caller().warehouseReceiptsV2.checkSupplierVat(selected)).error).toBeTruthy();
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(stored())).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(f.receipts).toHaveLength(0);
  });
  it("does not interpret a failed supplier query as a free number",async()=>{
    f.failVatRead=true;
    await expect(caller().warehouseReceiptsV2.checkSupplierVat(vat)).rejects.toThrow("VAT lookup unavailable");
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toThrow("VAT lookup unavailable");
    expect(f.receipts).toHaveLength(0);
  });
});
describe("purchase invoice arithmetic", () => {
  it.each([["15.234","15.23"],["15.235","15.24"],["١٥٫٢٣٥","15.24"],["1.005","1.01"],["0","0.00"],["9.999","10.00"],["-1",null],["",null]])("normalizes item VAT %s once", (value, expected) => {
    expect(roundItemVat(value!)).toBe(expected);
  });
  it("keeps invoice amounts and detects opposite header differences even when totals agree", () => {
    const data = input();
    const header = Object.freeze({ subtotal:1.99,taxAmount:0.31,grandTotal:2.30 });
    expect(purchaseReceiptReview(header,data.items).rows.map(row=>row.gap)).toEqual(["+0.01","-0.01","0.00"]);
    const first = data.items[0];
    Object.assign(first,lineWithVat(first,"0.755"));
    expect(purchaseReceiptReview(header,data.items)).toMatchObject({adjustments:["0.61","0.00"]});
    Object.assign(first,lineWithVat(first,"0.15"));
    expect(purchaseReceiptReview(header,data.items)).toMatchObject({adjustments:["0.00","0.00"]});
  });
  it("uses decimal half-up rounding and allows an explicit zero tax", () => {
    expect(suggestedInvoiceAmounts(291.30)).toEqual({taxAmount:43.70, grandTotal:335});
    expect(suggestedInvoiceAmounts(291.30, 0)).toEqual({taxAmount:0, grandTotal:291.30});
    expect(suggestedInvoiceAmounts(0)).toEqual({taxAmount:0, grandTotal:0});
    expect(purchaseLineTotals({receivedQuantity:0.5,unitCost:"2.0100",taxRate:0}))
      .toEqual({taxAmount:"0.00",lineTotal:"1.01"});
  });
  it("sums rounded line tax without an invoice-level tolerance", () => {
    const line = {receivedQuantity:1,unitCost:"0.10",taxRate:15,taxAmount:"0.02",lineTotal:"0.12"};
    expect(purchaseReceiptError({subtotal:0.20,taxAmount:0.04,grandTotal:0.24},[line,line])).toBeNull();
    expect(purchaseReceiptError({subtotal:0.20,taxAmount:0.03,grandTotal:0.23},[line,line])).toContain("0.01");
  });
  it.each([{unitCost:"1.00001"},{receivedQuantity:1.0001},{taxRate:15.001},{taxAmount:"0.151"},
    {lineTotal:"1.149"},{unitCost:""},{unitCost:"-1"}])("rejects invalid or unstorable line precision %j", patch=>{
    const data=input();
    Object.assign(data.items[0],patch);
    expect(purchaseReceiptError(data,data.items)).toContain("البند 1");
  });
});
describe('real grouped receipt writer on disposable transactional data',()=>{
  it("rejects a stale or forged factor and uses the approved setting on retry", async () => {
    approvedPack("قطعة", 12);
    f.inventory[0].quantity = 30;
    f.lots.push({inventoryId:77,conversionFactor:12,remainingQuantity:30});
    f.items[0].unit="كرتون";
    const data=input();
    const post = (conversionFactor: number) => caller().warehouseReceiptsV2.receiveFromPurchaseV2({
      ...data,purchaseOrderIds:undefined,sourceInvoiceNumber:undefined,subtotal:1,taxAmount:0.15,grandTotal:1.15,
      items:[{...data.items[0],inventoryId:77,purchaseUnit:"كرتون",conversionFactor}],
    });
    await expect(post(8)).rejects.toThrow("اعتماد المستودع");
    expect(f.movements).toHaveLength(0);
    await post(12);
    expect(f.lots).toHaveLength(2);
    expect(f.lots[0]).toEqual({inventoryId:77,conversionFactor:12,remainingQuantity:30});
    expect(f.lots[1]).toMatchObject({inventoryId:77,issueQuantity:12,conversionFactor:12});
    expect(f.movements[0]).toMatchObject({inventoryId:77,quantity:12});
    expect(f.inventory[0].conversionFactor).toBe("12");
  });
  it("approves the catalog unit at one on first receipt, including future count eligibility", async () => {
    const data = input();
    const invalid = structuredClone(data);
    invalid.items[0].conversionFactor = 10;
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(invalid)).rejects.toThrow("اعتماد المستودع");
    expect(f.inventory).toHaveLength(0);
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2(data);
    expect(f.inventory).toHaveLength(1);
    expect(f.inventory[0]).toMatchObject({ purchaseUnit:"قطعة", issueUnit:"قطعة", conversionFactor:"1", issueUnitApprovedAt:expect.any(String) });
  });
  it.each(["000000000000000", "31000000000003", "3100000000000003", "210000000000003", "310000000000002", "31a000000000003"])("rejects malformed supplier VAT %s before any reads", async vendorTaxNumber => {
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({...input(),vendorTaxNumber}))
      .rejects.toMatchObject({code:"BAD_REQUEST", message:expect.stringContaining("15 رقمًا")});
    expect(f.reads).toHaveLength(0);
    expect(f.receipts).toHaveLength(0);
  });
  it.each([" ٣١٠٠٠٠٠٠٠٠٠٠٠٠٣ ", "۳۱۰۰۰۰۰۰۰۰۰۰۰۰۳"])("normalizes supplier VAT %s on purchase receipts", async vendorTaxNumber => {
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({...input(),vendorTaxNumber});
    expect(f.receipts[0].vendorTaxNumber).toBe(input().vendorTaxNumber);
  });
  it.each([{vendorName:" "},{vendorTaxNumber:""},{invoiceNumber:" "},{invoiceDate:""},{invoiceDate:"2026-02-30"},{isNewSupplier:false}])("requires invoice details before DB work %j",async patch=>{
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({...input(),...patch})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(f.reads).toHaveLength(0);
    expect(f.receipts).toHaveLength(0);
  });
  it("stores adjusted VAT across two POs and preserves net inventory costs",async()=>{
    const data=input();
    Object.assign(data.items[0],lineWithVat(data.items[0],"0.75"));
    Object.assign(data.items[1],lineWithVat(data.items[1],"0.55"));
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({...data,taxAmount:1.30,grandTotal:3.30});
    expect(f.lines.map(line=>line.taxAmount)).toEqual(["0.75","0.55"]);
    expect(f.movements.map(m=>m.totalCost)).toEqual(["1.00","1.00"]);
  });
  it.each([["0.75","0.56",1.31,3.31],["1.05","0.04",1.09,3.09],["1.16","0.15",1.31,3.31]] as const)("accepts cumulative changes over 1.00 with matching totals %s %s",async(first,second,taxAmount,grandTotal)=>{
    const data=input();
    Object.assign(data.items[0],lineWithVat(data.items[0],first));
    Object.assign(data.items[1],lineWithVat(data.items[1],second));
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({...data,taxAmount,grandTotal});
    expect(f.lines.map(line=>line.taxAmount)).toEqual([first,second]);
  });
  it("allows large offsetting VAT corrections only when totals match to the halala",async()=>{
    const data=input();
    for (const line of data.items) line.unitCost="100.00";
    Object.assign(data.items[0],lineWithVat(data.items[0],"26.25"));
    Object.assign(data.items[1],lineWithVat(data.items[1],"3.75"));
    const invoice={...data,subtotal:200,taxAmount:30,grandTotal:230};
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({...invoice,taxAmount:30.01,grandTotal:230.01}))
      .rejects.toMatchObject({code:'BAD_REQUEST',message:expect.stringContaining('0.01')});
    expect(f.receipts).toEqual([]);
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2(invoice);
    expect(f.lines.map(line=>line.taxAmount)).toEqual(["26.25","3.75"]);
  });
  it.each([
    {grandTotal:2.29}, {grandTotal:2.31}, {subtotal:2.01}, {taxAmount:0.29},
    {subtotal:1.99,taxAmount:0.31},
  ])('blocks even one halala difference before inventory work %j', async changes=>{
    const data = {...input(), ...changes};
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(data))
      .rejects.toMatchObject({code:'BAD_REQUEST',message:expect.stringContaining('0.01')});
    expect([f.receipts,f.lines,f.lots,f.movements,f.inventory,f.reads]).toEqual([[],[],[],[],[],[]]);
  });
  it.each(['grandTotal','subtotal','taxAmount'] as const)('does not bypass validation by omitting %s', async field=>{
    const data = {...input(), [field]:undefined};
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(data)).rejects.toMatchObject({code:'BAD_REQUEST'});
    expect(f.receipts).toHaveLength(0);
  });
  it('rejects inconsistent details even when the invoice matches their sum',async()=>{
    const data=input();
    data.items[0].lineTotal='1.16';
    data.items[1].lineTotal='1.14';
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(data))
      .rejects.toMatchObject({code:'BAD_REQUEST', message:expect.stringContaining('البند 1')});
    expect(f.receipts).toHaveLength(0);
    expect(f.movements).toHaveLength(0);
  });
  it('supports zero tax, decimal quantities and four-decimal invoice unit prices',async()=>{
    const data=input();
    Object.assign(data.items[0],{receivedQuantity:0.5,unitCost:'2.0100',taxRate:0,taxAmount:'0.00',lineTotal:'1.01'});
    Object.assign(data.items[1],{receivedQuantity:40,unitCost:'7.2825',taxAmount:'43.70',lineTotal:'335.00'});
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({...data,subtotal:292.31,taxAmount:43.70,grandTotal:336.01});
    expect(f.receipts).toHaveLength(1);
    expect(f.lines.map(x=>x.lineTotal)).toEqual(['1.01','335.00']);
  });
  it('refuses a construction receipt before any stock/header write if lot tracking is disabled',async()=>{
    f.lotsEnabled=false;
    f.items[1].reviewRole='construction_procurement_manager';
    const items=structuredClone(f.items),orders=structuredClone(f.orders);
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toMatchObject({code:'BAD_REQUEST'});
    expect([f.receipts.length,f.lines.length,f.lots.length,f.movements.length,f.inventory.length]).toEqual([0,0,0,0,0]);
    expect(f.items).toEqual(items); expect(f.orders).toEqual(orders);
  });
  it('preserves ordinary grouped receipt behavior when optional lot tracking is disabled',async()=>{
    f.lotsEnabled=false;
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2(input());
    expect(f.receipts).toHaveLength(1); expect(f.lines).toHaveLength(2);
    expect(f.movements).toHaveLength(2); expect(f.lots).toEqual([]);
  });
  it('saves both source links, lots and movements in one invoice without rewriting their parent',async()=>{
    const saved=await caller().warehouseReceiptsV2.receiveFromPurchaseV2(input());
    expect(saved.lotLabels).toHaveLength(2);
    expect(f.receipts).toHaveLength(1);
    expect(f.lines.map(line=>line.purchaseOrderItemId)).toEqual([11,22]);
    expect(f.lots.map(lot=>[lot.purchaseOrderId,lot.purchaseOrderItemId,lot.issueQuantity,lot.issueUnitCost])).toEqual([[1,11,1,1],[2,22,1,1]]);
    expect(f.movements.map(move=>[move.purchaseOrderItemId,move.lotId,move.totalCost])).toEqual([[11,1,'1.00'],[22,2,'1.00']]);
    expect(f.movements.map(move=>move.reason)).toEqual([expect.stringContaining('PR-A'),expect.stringContaining('PR-B')]);
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toMatchObject({code:'CONFLICT'});
    expect(f.receipts).toHaveLength(1);
  });
  it('rolls back every receipt, item and movement when the second lot fails',async()=>{
    f.failLot=true;
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toThrow('second lot failed');
    expect([f.receipts.length,f.lines.length,f.lots.length,f.movements.length,f.inventory.length]).toEqual([0,0,0,0,0]);
  });
  it('posts invoice quantities and keeps a per-lot conversion despite a different catalog unit', async () => {
    approvedPack("حبة", 8);
    const data = input();
    const line = {
      ...data.items[0],
      receivedQuantity: 3,
      purchaseUnit: "كرتون",
      issueUnit: "حبة",
      conversionFactor: 8,
      unitCost: "80",
      taxAmount: "36",
      lineTotal: "276",
    };
    f.items[0].unit = "كرتون";
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({
      ...data,
      subtotal:240,taxAmount:36,grandTotal:276,
      purchaseOrderIds: undefined,
      sourceInvoiceNumber: undefined,
      items: [line],
    });

    expect(f.lines[0]).toMatchObject({ purchaseUnit: "كرتون", receivedQuantity: "3" });
    expect(f.items[0].receivedQuantity).toBe(3);
    expect(f.inventory[0]).toMatchObject({
      unit: "حبة", issueUnit: "حبة", issueUnitApprovedAt: expect.any(String),
    });
    expect(f.lots[0]).toMatchObject({
      purchaseUnit: "كرتون", issueUnit: "حبة", issueQuantity: 24, conversionFactor: 8, issueUnitCost: 10,
    });
    expect(f.movements[0]).toMatchObject({ quantity: 24, totalCost: "240.00" });
  });
  it('rolls back when neither receiving unit maps to the linked order unit', async () => {
    approvedPack("حبة", 8);
    const data = input();
    const before = structuredClone(f.inventory);
    f.items[0].unit = "علبة";
    const line = { ...data.items[0], purchaseUnit: "كرتون", issueUnit: "حبة", conversionFactor: 8 };
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2({
      ...data, subtotal:1,taxAmount:0.15,grandTotal:1.15, purchaseOrderIds: undefined, sourceInvoiceNumber: undefined, items: [line],
    })).rejects.toMatchObject({ code: "BAD_REQUEST", message: expect.stringContaining("علبة") });
    expect([f.receipts.length, f.lines.length, f.lots.length]).toEqual([0, 0, 0]);
    expect(f.inventory).toEqual(before);
  });

  it('keeps optional legacy order unit blank while preserving the incoming lot units', async () => {
    const data = input();
    f.items[0].unit = null;
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({
      ...data, subtotal:1,taxAmount:0.15,grandTotal:1.15, purchaseOrderIds: undefined, sourceInvoiceNumber: undefined, items: [data.items[0]],
    });
    expect(f.lots[0]).toMatchObject({ purchaseUnit: "قطعة", issueUnit: "قطعة", issueQuantity: 1 });
    expect(f.items[0].receivedQuantity).toBeUndefined();
  });
  it('retains single-PO receipt behavior and conversion costing',async()=>{
    approvedPack("قطعة", 10);
    const data=input();
    const single:any={...data,purchaseOrderIds:undefined,sourceInvoiceNumber:undefined,
      subtotal:300,taxAmount:45,grandTotal:345,
      items:[{...data.items[0],purchaseUnit:'كرتون',conversionFactor:10,unitCost:'300',taxAmount:'45',lineTotal:'345'}]};
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2(single);
    expect(f.lots[0]).toMatchObject({purchaseOrderId:1,purchaseOrderItemId:11,issueQuantity:10,issueUnitCost:30,purchaseUnitCost:300});
    expect(f.movements[0]).toMatchObject({quantity:10,unitCost:'30.0000',totalCost:'300.00'});
  });
  it('does not use the receipt header to overwrite an extra item source',async()=>{
    const data=input();
    const extra={...data.items[0],purchaseOrderItemId:undefined,itemName:'invoice extra'};
    await caller().warehouseReceiptsV2.receiveFromPurchaseV2({...data,subtotal:3,taxAmount:0.45,grandTotal:3.45,items:[...data.items,extra]} as any);
    expect(f.lines[2].purchaseOrderItemId).toBeUndefined();
    expect(f.lots[1]).toMatchObject({purchaseOrderId:2,purchaseOrderItemId:22});
  });
  it.each(['delegate','accountant','senior_management','technician','food_warehouse_manager','food_warehouse_assistant'])('%s cannot bypass the receipt API',async role=>{
    await expect(caller(role).warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toMatchObject({code:'FORBIDDEN'});
    expect(f.receipts).toHaveLength(0);
  });
  it.each(['admin','owner'])('%s retains existing receipt access',async role=>{
    await caller(role).warehouseReceiptsV2.receiveFromPurchaseV2(input());
    expect(f.lines).toHaveLength(2);
  });
  it('disabled warehouse cannot write',async()=>{
    await expect(caller('warehouse',0).warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toMatchObject({code:'FORBIDDEN'});
    expect(f.reads).toHaveLength(0);
  });
  it('rechecks the invoice under lock after the earlier read has succeeded',async()=>{
    f.changeAtLock=true;
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toMatchObject({code:'BAD_REQUEST'});
    expect(f.receipts).toHaveLength(0);
    expect(f.movements).toHaveLength(0);
  });
  it.each(['parent','invoice','status'])('rejects changed %s membership before inventory writes',async change=>{
    if(change==='parent') f.items[1].purchaseOrderId=3;
    if(change==='invoice') f.items[1].supplierInvoiceNumber='FOREIGN';
    if(change==='status') f.items[1].status='approved';
    await expect(caller().warehouseReceiptsV2.receiveFromPurchaseV2(input())).rejects.toMatchObject({code:'BAD_REQUEST'});
    expect(f.receipts).toHaveLength(0);
  });
});
