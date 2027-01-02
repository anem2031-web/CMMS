import test from "node:test";
import assert from "node:assert/strict";
import { fixture, issuance } from "../../tools/delegate-custody/fixture.mjs";
import { statementCode } from "../services/delegate-custody/numbering.ts";
import sharp from "sharp";
import { custodyScope, custodyRpcAllowed, custodyHttpAllowed } from "../../shared/delegate-custody.ts";
import { issueScope } from "../services/delegate-custody/access.ts";
import { candidates, late, delegates, checkTarget, checkPreview } from "../services/delegate-custody/browse.ts";
import { archive, detail, attachment, readDocument } from "../services/delegate-custody/archive.ts";
import { purchaseProof } from "../services/delegate-custody/history.ts";
import { reportHtml } from "../services/delegate-custody/report.ts";
import { amountWords } from "../services/delegate-custody/amount-words.ts";
import { example } from "../../tools/delegate-custody/print-fixture.mjs";
import { acceptImage, privatePhoto, reader } from "../services/delegate-custody/images.ts";
import { Readable } from "node:stream";

test("matches a supplier discount from receipt lines in receipt order", async t=>{
  const {exec,first}=await issuance(t);
  exec(`UPDATE warehouse_receipts SET invoiceDiscount='4.00',subtotal='36.00',taxAmount='5.40',grandTotal='41.40';
    UPDATE warehouse_receipt_items SET taxAmount=CASE id WHEN 30 THEN '2.70' ELSE '1.35' END,
      lineTotal=CASE id WHEN 30 THEN '20.70' ELSE '10.35' END;`);
  assert.equal((await first()).status,"available");
  exec("UPDATE warehouse_receipts SET invoiceDiscount='3.99'");
  assert.equal((await first()).status,"review");
});

test("direct catalogue receipts require an explicit non-registration flag, no VAT number and zero tax",async t=>{
  const {exec,first,issue,input,one}=await issuance(t);
  exec(`UPDATE warehouse_receipts SET vendorTaxNumber=NULL,catalogSupplierId=93,taxAmount='0.00',grandTotal='40.00';
    UPDATE warehouse_receipt_items SET taxRate='0',taxAmount='0.00',lineTotal=CASE id WHEN 30 THEN '20.00' ELSE '10.00' END;
    INSERT INTO catalog_suppliers VALUES(93,NULL,0);`);
  assert.equal((await first()).status,"review");
  exec("UPDATE catalog_suppliers SET vatUnregistered=1");
  assert.equal((await first()).status,"review","legacy missing number is not proof");
  exec("UPDATE warehouse_receipts SET vatUnregistered=1");
  assert.equal((await first()).status,"available");
  exec("UPDATE catalog_suppliers SET vatUnregistered=0,taxNumber='310000000000003'");
  assert.equal((await first()).status,"available","old VAT-free receipt survives registration");
  await issue(input());
  const row=one("SELECT unregisteredSupplierId,vendorTaxNumber FROM custody_statement_invoices");
  assert.equal(row.unregisteredSupplierId,93);
  assert.equal(row.vendorTaxNumber,null);
});

test("a registered invoice keeps its original VAT after deregistration and number changes",async t=>{
  const {exec,first,issue,input,one}=await issuance(t);
  exec("INSERT INTO catalog_suppliers VALUES(93,NULL,1); UPDATE warehouse_receipts SET catalogSupplierId=93");
  assert.equal((await first()).status,"available","legacy registered invoice");
  exec("UPDATE warehouse_receipts SET vatUnregistered=0");
  assert.equal((await first()).status,"available");
  await issue(input());
  exec("UPDATE catalog_suppliers SET vatUnregistered=0,taxNumber='320000000000003'");
  const row=one("SELECT vendorTaxNumber,unregisteredSupplierId FROM custody_statement_invoices");
  assert.equal(row.vendorTaxNumber,"310000000000003");
  assert.equal(row.unregisteredSupplierId,null);
});

test("non-registered supplier requires explicit approval, matching receipt and zero tax before issue",async t=>{
  const {exec,first,issue,input,one,port,actor}=await issuance(t);
  exec(`UPDATE warehouse_receipts SET vendorTaxNumber=NULL, supplierCandidateId=91,taxAmount='0.00',grandTotal='40.00';
    UPDATE warehouse_receipt_items SET taxRate='0',taxAmount='0.00',lineTotal=CASE id WHEN 30 THEN '20.00' ELSE '10.00' END;
    INSERT INTO catalog_supplier_candidates VALUES(91,1,1,'pending',NULL,NULL);`);
  assert.equal((await first()).status,"review");
  await assert.rejects(issue(input()));
  exec(`UPDATE catalog_supplier_candidates SET status='approved_new',resolvedSupplierId=93;
    INSERT INTO catalog_suppliers VALUES(93,NULL,1);
    UPDATE warehouse_receipts SET catalogSupplierId=93`);
  assert.equal((await first()).status,"available");
  exec("UPDATE catalog_suppliers SET vatUnregistered=0,taxNumber='310000000000003'");
  assert.equal((await first()).status,"available","legacy approval survives later registration");
  for(const change of ["UPDATE warehouse_receipts SET vatUnregistered=0",
    "UPDATE catalog_supplier_candidates SET receiptId=2","UPDATE catalog_supplier_candidates SET vatUnregistered=0",
    "UPDATE warehouse_receipt_items SET taxRate='15'","UPDATE catalog_supplier_candidates SET status='linked_existing'"]){
    exec("SAVEPOINT tmp");exec(change);
    assert.equal((await first()).status,"review",change);
    exec("ROLLBACK TO tmp;RELEASE tmp");
  }
  const {id}=await issue(input());
  const invoice=one("SELECT unregisteredSupplierId,vendorTaxNumber FROM custody_statement_invoices");
  assert.equal(invoice.vendorTaxNumber,null);
  assert.equal(invoice.unregisteredSupplierId,93);
  const snapshot=await port.transaction(tx=>readDocument(tx,actor,id));
  assert.match(reportHtml(snapshot,"both",Date.now()),/مورد غير مسجل ضريبيًا/);
});

test("print rechecks the entire frozen statement on every request and rejects missing evidence",async t=>{
  const {port,issue,input,exec,actor}=await issuance(t);
  const {id}=await issue(input());
  const own={id:5,role:"delegate"};
  const load=u=>port.transaction(tx=>readDocument(tx,u,id));
  await assert.rejects(load({id:6,role:"delegate"}));
  const data=await load(own);
  const stamp=Date.UTC(2027,0,28,21,5,1);
  const first=reportHtml(data,"both",stamp);
  assert.ok(first.includes("29/01/2027 · 00:05:01"));
  assert.equal(first.split('id="detail"')[0].split("الكهرباء").length-1,1);
  assert.match(first,/34\.50/);
  assert.doesNotMatch(first,/custody-v1|fileKey|idempotencyKey/);
  exec("UPDATE users SET isActive=0 WHERE id=5;UPDATE warehouse_receipts SET grandTotal='1200'");
  await assert.rejects(load(own));
  assert.equal(reportHtml(await load(actor),"both",stamp),first);
  exec("DELETE FROM custody_statement_items WHERE receiptItemId=30");
  await assert.rejects(load(actor));
});
test("three modes, no supplier on summary, protected Arabic fields, both kinds of refunds",()=>{
  const data=example(), now=Date.UTC(2027,0,6);
  data.invoices[0].lines[0].itemName="<علامة>&";
  const summary=reportHtml(data,"summary",now), annex=reportHtml(data,"detail",now);
  assert.ok(!summary.includes(data.invoices[0].vendorName));
  assert.ok(annex.includes(data.invoices[0].vendorName));
  assert.ok(annex.includes("310000000000003"));
  assert.equal((annex.match(/<article class="bill">/g)||[]).length,18);
  assert.ok(!annex.includes("الرئيس التنفيذي"));
  assert.ok(summary.includes("الرئيس التنفيذي"));
  for(const html of [summary,annex,reportHtml(data,"both",now)]){
    assert.match(html,/&lt;علامة&gt;&amp;/);
    assert.ok(html.includes("-115.00")&&html.includes("-35.75")&&html.includes("D01-27-001"));
    assert.ok(html.includes("7,209.25"));
  }
  data.statement.netTotal="7209.26";
  assert.throws(()=>reportHtml(data,"summary",now),/Incomplete/);
});
test("halalas and riyals are expressed without a second rounding step",()=>{
  assert.equal(amountWords(1437389),"فقط أربعة عشر ألفًا وثلاثمائة وثلاثة وسبعون ريالًا وتسع وثمانون هللة لا غير.");
  assert.equal(amountWords(0),"فقط صفر ريال لا غير.");
  assert.equal(amountWords(-202),"فقط سالب ريالان وهللتان لا غير.");
  assert.equal(amountWords(100000000),"فقط مليون ريال لا غير.");
  assert.equal(amountWords(200000),"فقط ألفا ريال لا غير.");
});

test("a valid replacement with different invoice details requires a new preview",async t=>{
  const {port,actor,exec,input,issue,one,refund,photo}=await issuance(t);
  refund();
  const preview=async()=>{
    const {invoices:[i]}=await port.transaction(tx=>candidates(tx,actor,{mode:"prepare",delegateId:5}));
    port.checkPreview=data=>checkPreview(data,{"1":i.version,"return-61":i.credits[0].version});
  };
  await preview();
  const req=input();req.photos.push(photo(61,"return_notice"));
  exec("UPDATE warehouse_receipts SET invoiceNumber='F-100'");
  await assert.rejects(issue(req),/تغيّرت/);
  assert.equal(one("SELECT COUNT(*) AS n FROM custody_statements").n,0);
  await preview();
  assert.equal((await issue(req)).statementCode,"D01-27-001");
});

test("inclusive supplier date cutoff also applies to direct requests, uploads and writes",async t=>{
  const {port,actor,exec,input,issue,addReceipt}=await issuance(t);
  addReceipt(2);
  exec("UPDATE warehouse_receipts SET invoiceDate=CASE id WHEN 1 THEN '2026-12-31' ELSE '2027-01-01' END");
  const read=f=>port.transaction(tx=>f(tx,actor));
  const ready=await read((tx,a)=>candidates(tx,a,{mode:"prepare",delegateId:5}));
  assert.deepEqual(ready.invoices.map(i=>i.header.id),[2]);
  assert.equal((await read(delegates))[0].id,5);
  await assert.rejects(read((tx,a)=>candidates(tx,a,{mode:"prepare",from:"2026-12-31"})));
  await assert.rejects(read((tx,a)=>checkTarget(tx,a,{delegateId:5,kind:"invoice",receiptId:1,sourceId:1})));
  await assert.rejects(issue(input()),/غير متاحة/);
  port.canIssue=issueScope;
  await assert.rejects(issue(input()),/غير مصرح/);
  await read((tx,a)=>checkTarget(tx,a,{delegateId:5,kind:"invoice",receiptId:2,sourceId:2}));
  assert.equal((await issue(input([2]))).statementCode,"D01-27-001");
});
test("bounded parent windows and billing guard incl repeated, foreign and missing parents",async t=>{
  const {actor,port,addReceipt,exec}=await issuance(t);
  for(let n=2;n<=505;n++) addReceipt(n,n===505?6:5);
  await port.transaction(async tx=>{
    const count=[];
    const db={execute:q=>{count.push(q);return tx.execute(q)}};
    const ids=Array.from({length:504},(_,i)=>i+1);
    assert.equal(await issueScope(db,actor,5,[...ids,...ids]),true);
    assert.equal(count.length,2);
    assert.equal(await issueScope(tx,actor,5,[1,505]),false);
    assert.equal(await issueScope(tx,actor,5,[1,999]),false);
    count.length=0;
    const page=await candidates(db,actor,{mode:"prepare",delegateId:5});
    assert.equal(page.more,true);
    assert.equal(page.invoices.length,20);
    const many=count.length;
    count.length=0;
    assert.equal((await candidates(db,actor,{mode:"prepare",delegateId:6})).invoices.length,1);
    assert.equal(count.length,many);
    exec("UPDATE purchase_order_items SET sectionId=NULL WHERE id=605");
    const review=await candidates(tx,actor,{mode:"review",delegateId:6});
    assert.equal(review.invoices[0].problems[0].code,"section");
  });
});
test("own statements only, frozen values, fresh download guard and role revocation",async t=>{
  const {port,actor,exec,input,issue,addReceipt}=await issuance(t);
  addReceipt(2,6);
  port.canIssue=issueScope;
  const a=await issue(input()),b=await issue(input([2],6));
  const own={id:5,role:"delegate"};
  const read=f=>port.transaction(tx=>f(tx,own));
  assert.equal((await read((tx,u)=>archive(tx,u,{}))).statements.length,1);
  await assert.rejects(read((tx,u)=>archive(tx,u,{delegateId:6})));
  await assert.rejects(read((tx,u)=>detail(tx,u,b.id)));
  await assert.rejects(read((tx,u)=>detail(tx,u,999)));
  await assert.rejects(read((tx,u)=>attachment(tx,u,2)));
  await assert.rejects(read((tx,u)=>candidates(tx,u,{mode:"prepare"})));
  await assert.rejects(read((tx,u)=>delegates(tx,u)));
  exec("UPDATE warehouse_receipts SET grandTotal='999';UPDATE users SET name='جديد' WHERE id=5");
  const snapshot=await read((tx,u)=>detail(tx,u,a.id));
  assert.equal(snapshot.statement.delegateName,"مندوب أ");
  assert.equal(snapshot.invoices[0].grandTotal,"46.00");
  assert.ok(!JSON.stringify(snapshot).includes("fileKey"));
  await read((tx,u)=>attachment(tx,u,1));
  exec("UPDATE users SET role='delegate_manager' WHERE id=5");
  await assert.rejects(read((tx,u)=>attachment(tx,u,1)));
  own.role="delegate_manager";
  assert.equal((await read((tx,u)=>archive(tx,u,{}))).statements.length,1);
  exec("UPDATE users SET isActive=0 WHERE id=5");
  await assert.rejects(read((tx,u)=>detail(tx,u,a.id)));
  await assert.rejects(read((tx,u)=>attachment(tx,u,1)));
  assert.equal((await port.transaction(tx=>archive(tx,actor,{}))).statements.length,2);
});
test("previous refund appears in the next snapshot and cannot be uploaded against another owner",async t=>{
  const {actor,port,refund,addReceipt,input,issue,photo}=await issuance(t);
  await issue(input());refund();addReceipt(2);
  const read=f=>port.transaction(tx=>f(tx,actor));
  const data=await read((tx,u)=>late(tx,u,5));
  assert.equal(data[0].credits[0].previousStatement,"D01-27-001");
  assert.equal((await read((tx,u)=>candidates(tx,u,{mode:"returns"}))).invoices[0].credits[0].amountHalalas,-1150);
  const target={kind:"return_notice",receiptId:1,sourceId:61,delegateId:5};
  await read((tx,u)=>checkTarget(tx,u,target));
  await assert.rejects(read((tx,u)=>checkTarget(tx,u,{...target,delegateId:6})));
  const req=input([2]);req.photos.push(photo(61,"return_notice"));req.lateReceiptIds=[1];
  const {id}=await issue(req);
  const frozen=await read((tx,u)=>detail(tx,u,id));
  assert.equal(frozen.refunds[0].deductionAmount,"-11.50");
  await read((tx,u)=>attachment(tx,u,frozen.refunds[0].attachmentId));
  assert.deepEqual(await read((tx,u)=>late(tx,u,5)),[]);
});
test("image handle binds uploader, target and type independently of client supplied metadata",async()=>{
  const bytes=await sharp({create:{width:3,height:3,channels:3,background:"red"}}).png().toBuffer();
  await assert.rejects(acceptImage(Buffer.from("broken")));
  const {uploadId}=await acceptImage(bytes);
  const p=privatePhoto(9,{kind:"invoice",sourceId:1,uploadId});
  const read=reader(async key=>{assert.equal(key,p.fileKey);return {stream:Readable.from([bytes])}});
  assert.deepEqual((await read(9,p)).bytes,bytes);
  await assert.rejects(read(9,{...p,sourceId:2}));
  await assert.rejects(read(9,{...p,kind:"return_notice"}));
  await assert.rejects(read(8,p));
});
for(const [role,expected] of Object.entries({admin:"issue",owner:"issue",accountant:"issue",warehouse:"issue",
    delegate:"own",delegate_manager:"own",executive_director:"read",senior_management:"read",observer:"none",
    technician:"none",user:"none",purchase_manager:"none",food_warehouse_assistant:"none"})){
  test("reviewed role grant "+role,()=>{
    assert.equal(custodyScope(role),expected);
    const user={role,isActive:1};
    assert.equal(custodyRpcAllowed(user,"query","delegateCustody.detail"),expected!=="none");
    assert.equal(custodyRpcAllowed(user,"query","delegateCustody.candidates"),["issue","read"].includes(expected));
    assert.equal(custodyRpcAllowed(user,"mutation","delegateCustody.issue"),expected==="issue");
    assert.equal(custodyRpcAllowed(user,"query","delegateCustody.issue"),false);
    assert.equal(custodyRpcAllowed(user,"query","delegateCustody.extra"),false);
    assert.equal(custodyHttpAllowed(user,"POST","/api/delegate-custody/upload"),expected==="issue");
    assert.equal(custodyHttpAllowed(user,"GET","/api/delegate-custody/attachments/1"),expected!=="none");
    assert.equal(custodyHttpAllowed(user,"GET","/api/delegate-custody/statements/1/pdf"),expected!=="none");
    assert.equal(custodyHttpAllowed(user,"POST","/api/delegate-custody/statements/1/pdf"),false);
    assert.equal(custodyHttpAllowed({...user,isActive:0},"GET","/api/delegate-custody/statements/1/pdf"),false);
    assert.equal(custodyRpcAllowed({...user,isActive:0},"query","delegateCustody.archive"),false);
  });
}

// Only synthetic rows. Run the actual SELECT projections without a CMMS client or environment.

test("one confirmed receipt spans two orders and two sections, never the supply grouping number", async t => {
  const { read } = fixture(t);
  const [r, other] = await read([1,1,900]);
  assert.equal(other, undefined);
  assert.equal(r.header.invoiceNumber, "F-99");
  assert.equal(r.status, "available");
  assert.equal(r.pendingHalalas, 4600);
  assert.deepEqual(r.owner, { id: 5, name: "مندوب أ" });
  assert.deepEqual(r.details.map(d => d.requester), ["مقدم أ","مقدم ب","مقدم ب"]);
  assert.deepEqual(r.costCenters.map(c => [c.sectionId,c.grossHalalas]), [[2,3450],[3,1150]]);
  assert.equal(r.details[0].recipients.label, "لم يُصرف");
  assert.equal(r.details[2].recipients.label, "غير محدد");
});

for (const condition of ["status='draft'", "status='rejected'", "purchaseOrderId=NULL"]) {
  test("excludes " + condition, async t => {
    const { read, exec } = fixture(t);
    exec("UPDATE warehouse_receipts SET " + condition);
    assert.deepEqual(await read(), []);
  });
}

for (const [sql, code] of [
  ["UPDATE purchase_order_items SET sectionId=NULL WHERE id=20","section"],
  ["DELETE FROM sections WHERE id=2","section"],
  ["DELETE FROM purchase_orders WHERE id=11","source"],
  ["DELETE FROM warehouse_receipt_items WHERE id=32","missing_lines"],
  ["UPDATE purchase_order_items SET purchasedById=6 WHERE id=20","buyer"],
  ["UPDATE delegate_pricing_bundle_items SET removedAt='2027-01-20' WHERE purchaseOrderItemId=20","bundle"],
  ["UPDATE delegate_pricing_bundles SET status='open' WHERE id=40","bundle"],
  ["INSERT INTO delegate_pricing_bundle_items VALUES (41,20,NULL)","bundle"],
  ["UPDATE purchase_order_items SET purchasedById=6 WHERE id=20; UPDATE delegate_pricing_bundles SET delegateId=6 WHERE id=40","multiple_owners"],
  ["UPDATE warehouse_receipts SET taxAmount='6.01',grandTotal='46.01'","totals"],
  ["UPDATE warehouse_receipts SET subtotal='39.99'","totals"],
  ["UPDATE warehouse_receipt_items SET lineTotal='23.01' WHERE id=30","totals"],
  ["UPDATE warehouse_receipts SET grandTotal=NULL","totals"],
  ["UPDATE warehouse_receipts SET vendorTaxNumber=NULL","header"],
  ["UPDATE warehouse_receipts SET isDuplicate=1","duplicate"],
  ["INSERT INTO supplier_return_replacement_links VALUES (1)","replacement"],
]) {
  test("requires review for " + sql, async t => {
    const { exec, first } = fixture(t);
    exec(sql);
    const row = await first();
    assert.equal(row.status, "review");
    assert.ok(row.problems.some(p => p.code === code));
    assert.equal(row.pendingHalalas, null);
    if (code === "section") assert.ok(!row.costCenters.some(c => c.sectionId === 9));
  });
}

test("a supplier VAT and invoice number collision outside the selected IDs is detected without exposing the other receipt", async t => {
  const { first, exec } = fixture(t);
  exec("INSERT INTO warehouse_receipts SELECT 2,'RCV-2',11,3,status,vendorName,vendorTaxNumber,invoiceNumber,invoiceDate,subtotal,taxAmount,grandTotal,0,NULL,NULL,NULL,'0.00',NULL FROM warehouse_receipts");
  assert.equal((await first()).status, "review");
  exec("UPDATE warehouse_receipts SET vendorTaxNumber='320000000000003' WHERE id=2");
  assert.equal((await first()).status, "available");
});

test("equal numbers from different suppliers stay independent and retain their own delegate", async t => {
  const { exec, read, history } = fixture(t);
  exec(`INSERT INTO warehouse_receipts VALUES (2,'RCV-2',12,1,'confirmed','مورد آخر','320000000000003','F-99','2027-01-20','1.01','0.15','1.16',0,NULL,NULL,NULL,'0.00',NULL);
    INSERT INTO purchase_orders VALUES (12,8,9);
    INSERT INTO purchase_order_items VALUES (23,12,3,6,'GROUP');
    INSERT INTO warehouse_receipt_items VALUES (33,2,'مفتاح','0.500','متر','2.0100','15','0.15','1.16',23);
    INSERT INTO delegate_pricing_bundles VALUES (42,6,'sent','2027-01-18');
    INSERT INTO delegate_pricing_bundle_items VALUES (42,23,NULL);`);
  history.receipts.set(1,{ statementNumber:"42", delegateId:5 });
  const rows = await read([2,1,2]);
  assert.deepEqual(rows.map(r => [r.header.id,r.owner.id,r.status,r.pendingHalalas]),
    [[2,6,"available",116],[1,5,"settled",0]]);
});

test("saved VAT corrections over one riyal are eligible only with matching invoice totals", async t => {
  const { exec, first } = fixture(t);
  exec("UPDATE warehouse_receipt_items SET taxAmount='3.50',lineTotal='23.50' WHERE id=30; UPDATE warehouse_receipt_items SET taxAmount='1.00',lineTotal='11.00' WHERE id=31");
  assert.equal((await first()).status, "available");
  exec("UPDATE warehouse_receipt_items SET taxAmount='3.51',lineTotal='23.51' WHERE id=30; UPDATE warehouse_receipts SET taxAmount='6.01',grandTotal='46.01'");
  const receipt = await first();
  assert.equal(receipt.status, "available");
  assert.equal(receipt.pendingHalalas, 4601);
  exec("UPDATE warehouse_receipts SET taxAmount='6.02',grandTotal='46.02'");
  assert.equal((await first()).status, "review");
});

test("groups partial issues by recipient and unit, ignoring other stock, transfers and non-delivery movements", async t => {
  const { exec, first } = fixture(t);
  exec(`UPDATE inventory_lots SET remainingQuantity='14.000' WHERE id=50;
    INSERT INTO inventory_transactions VALUES (1,50,3,'قطعة','out','delivery'),(2,50,2,'قطعة','out','delivery'),
      (3,50,5,'قطعة','out','delivery'),(4,55,3,'قطعة','out','delivery'),(5,50,10,'قطعة','out','transfer');
    INSERT INTO delivery_documents VALUES (1,1,50,'قطعة',1,'أ'),(2,2,50,'قطعة',1,'أ'),(3,3,50,'قطعة',2,'ب'),(4,4,55,'قطعة',1,'أ');`);
  const r = await first();
  assert.deepEqual(r.details[0].recipients.people.map(p => [p.name,p.quantity]), [["أ",5],["ب",5]]);
  assert.equal(r.pendingHalalas, 4600);
  exec("INSERT INTO delivery_documents VALUES (6,1,50,'قطعة',1,'أ')");
  assert.equal((await first()).details[0].recipients.incomplete, true);
});

test("an undocumented delivery is distinct from no delivery and cannot consume a different invoice", async t => {
  const { exec, first } = fixture(t);
  exec("INSERT INTO inventory_transactions VALUES (1,50,30,'قطعة','out','delivery')");
  const r = await first();
  assert.deepEqual(r.details[0].recipients.people, [{ userId:null, name:"غير محدد", unit:"قطعة", quantity:24 }]);
  assert.equal(r.details[0].recipients.incomplete, true);
  assert.equal(r.details[1].recipients.label, "لم يُصرف");
});

test("one completed refund is negative, the handover credit and a recipient return are not deductions", async t => {
  const { exec, first, refund } = fixture(t);
  refund();
  exec("INSERT INTO warehouse_returns VALUES (62,1,'RTN-62',50,20,1,7)");
  const r = await first();
  assert.equal(r.status, "available");
  assert.equal(r.pendingHalalas, 3450);
  assert.deepEqual(r.credits.map(c => [c.returnNumber,c.sectionId,c.amountHalalas]), [["RTN-61",3,-1150]]);
  assert.equal(r.costCenters[1].grossHalalas, 1150);
});

test("a historical owner conflict cannot pass a credit to a different delegate", async t => {
  const { history, first, refund } = fixture(t);
  history.receipts.set(1,{ statementNumber:"42",delegateId:6 });
  refund();
  const r = await first();
  assert.equal(r.status, "settled");
  assert.ok(r.problems.some(p => p.code === "owner_changed"));
  assert.equal(r.pendingHalalas, null);
  assert.deepEqual(r.credits, []);
});

test("a late refund is separate, linked to the settled invoice and absent once used", async t => {
  const { history, first, refund } = fixture(t);
  history.receipts.set(1,{ statementNumber:"42",delegateId:5 });
  assert.equal((await first()).pendingHalalas, 0);
  refund();
  const r = await first();
  assert.equal(r.status, "settled");
  assert.equal(r.pendingHalalas, -1150);
  assert.equal(r.credits[0].previousStatement, "42");
  assert.equal(r.credits[0].invoiceNumber, "F-99");
  history.returns.set(61,"43");
  assert.equal((await first()).pendingHalalas, 0);
  assert.deepEqual((await first()).credits, []);
});

for (const change of [
  "UPDATE supplier_return_cases SET delegateId=6",
  "UPDATE supplier_return_cases SET returnedQuantity='2.000'",
  "UPDATE supplier_return_cases SET lotId=50",
  "UPDATE supplier_return_cases SET resolution='replace'",
  "UPDATE supplier_return_settlements SET status='pending'",
  "UPDATE supplier_return_settlements SET referenceNumber=NULL",
  "UPDATE supplier_return_settlements SET currency='USD'",
  "UPDATE supplier_return_settlements SET amount='11.5100'; UPDATE supplier_return_cases SET originalPurchaseValue='11.5100'",
  "UPDATE supplier_return_settlements SET amount='11.4999'; UPDATE supplier_return_cases SET originalPurchaseValue='11.4999'",
  "UPDATE supplier_return_settlements SET completedById=6 WHERE id=81",
  "UPDATE supplier_return_settlements SET sourceCreditId=NULL",
  "INSERT INTO supplier_return_settlements VALUES (83,71,'REF-83','11.5000','cash_refund','completed','SAR','tax_inclusive',82,5,'2027-01-20')",
  "DROP TABLE supplier_return_cases",
]) {
  test("no automatic deduction for " + change, async t => {
    const { source, first, refund, exec } = fixture(t);
    refund();
    if (change.startsWith("DROP")) source.supplierFollowup = false;
    exec(change);
    const r = await first();
    assert.equal(r.status, "review");
    assert.equal(r.pendingHalalas, null);
    assert.deepEqual(r.credits, []);
  });
}

test("bounds bulk reads by chunks, deduplicates IDs and never consults another call's snapshot", async t => {
  const { read, queries, exec } = fixture(t);
  assert.deepEqual(await read([]), []);
  assert.equal(queries.length, 0);
  const ids = Array.from({length:501}, (_,i) => i+1);
  for (const id of ids.slice(1)) exec(`INSERT INTO warehouse_receipts VALUES (${id},'RCV-${id}',10,1,'confirmed','مورد','310000000000003','N-${id}','2027-01-19','1.00','0.15','1.15',0,NULL,NULL,NULL,'0.00',NULL)`);
  const invoices = await read([...ids,...ids]);
  assert.equal(invoices.length,501);
  assert.equal(queries.length,10);
  assert.ok(queries.every(q => q.params.length <= 500));
  assert.equal(invoices[0].status, "available");
  exec("UPDATE purchase_order_items SET purchasedById=NULL");
  assert.equal((await read())[0].status, "review");
});

test("propagates read failures and rejects invalid parent IDs", async t => {
  const { source, read } = fixture(t);
  source.select = async () => { throw Error("read failed"); };
  await assert.rejects(read([0]), /Invalid receipt scope/);
  await assert.rejects(read([1]), /read failed/);
});


test("distinct codes, stable identities across renaming and role changes, and no renumbering on replay", async t => {
  const {input,issue,one,addReceipt,exec,port} = await issuance(t);
  const request = input();
  const first = await issue(request);
  assert.equal(first.statementCode,"D01-27-001");
  const h = one("SELECT * FROM custody_statements");
  assert.equal(h.statementDate,"2027-01-27");
  assert.equal(h.preparedByName,"أمين المستودع");
  assert.equal(h.netTotal,"46.00");
  assert.equal(h.invoiceCount,1);
  const detail = one("SELECT * FROM custody_statement_items WHERE receiptItemId=30");
  assert.equal(JSON.parse(detail.recipientsSnapshot).label,"لم يُصرف");
  assert.equal(JSON.parse(detail.lotsSnapshot)[0].id,50);
  assert.equal(one("SELECT mimeType FROM custody_statement_attachments").mimeType,"image/png");
  assert.deepEqual(await issue(request),first);
  await assert.rejects(issue({...request,notes:"different"}),/مفتاح الإصدار/);
  await assert.rejects(issue(input()),/سبق تصفية/);
  exec("UPDATE users SET role='accountant' WHERE id=5");
  addReceipt(2,6);
  assert.equal((await issue(input([2],6))).statementCode,"D02-27-001");
  addReceipt(3);
  await assert.rejects(issue(input([3])),/إثبات/);
  exec("UPDATE users SET role='delegate_manager',name='اسم جديد' WHERE id=5");
  assert.equal((await issue(input([3]))).statementCode,"D01-27-002");
  assert.equal(one("SELECT delegateName FROM custody_statements WHERE id=1").delegateName,"مندوب أ");
  port.canIssue = async () => false;
  await assert.rejects(issue(request),/مصرح/);
  assert.equal(statementCode(101,2027,1000),"D101-27-1000");
});

test("Riyadh midnight resets each delegate independently, including a skipped year and a replay",async t=>{
  const {input,issue,one,addReceipt,port,actor,exec}=await issuance(t);
  const midnight=Date.parse("2027-12-31T21:00:00.000Z");
  port.now=()=>midnight-1;
  const old=input();
  const first=await issue(old);
  assert.equal(first.statementCode,"D01-27-001");
  assert.equal(one("SELECT statementDate FROM custody_statements").statementDate,"2027-12-31");
  addReceipt(2);
  assert.equal((await issue(input([2]))).statementCode,"D01-27-002");
  addReceipt(3,6);
  assert.equal((await issue(input([3],6))).statementCode,"D02-27-001");
  port.now=()=>midnight;
  assert.deepEqual(await issue(old),first);
  addReceipt(4);
  assert.equal((await issue(input([4]))).statementCode,"D01-28-001");
  assert.equal(one("SELECT statementDate FROM custody_statements WHERE statementYear=2028").statementDate,"2028-01-01");
  addReceipt(5);
  assert.equal((await issue(input([5]))).statementCode,"D01-28-002");
  assert.throws(()=>exec("UPDATE custody_statements SET statementNumber=1 WHERE statementCode='D01-28-002'"),/UNIQUE/);
  port.now=()=>Date.parse("2029-06-01T12:00:00Z");
  addReceipt(6,6);
  assert.equal((await issue(input([6],6))).statementCode,"D02-29-001");
  const result=await port.transaction(tx=>archive(tx,actor,{search:"D01-28-001"}));
  assert.deepEqual(result.statements.map(s=>s.statementCode),["D01-28-001"]);
});

test("legacy codes are preserved, including retries and late refunds, and occupy their original sequence",async t=>{
  const {input,issue,exec,addReceipt,port,actor,refund}=await issuance(t);
  const old=input();
  await issue(old);
  exec("UPDATE custody_statements SET statementCode='D01-001'");
  assert.equal((await issue(old)).statementCode,"D01-001");
  addReceipt(2);
  assert.equal((await issue(input([2]))).statementCode,"D01-27-002");
  refund();
  const [invoice]=await port.transaction(tx=>late(tx,actor,5));
  assert.equal(invoice.credits[0].previousStatement,"D01-001");
});

test("a clock rollback or a code with a mismatched year cannot reset a counter",async t=>{
  const {input,issue,exec,port,addReceipt,one}=await issuance(t);
  port.now=()=>Date.parse("2028-01-01T00:00:00Z");
  await issue(input());
  addReceipt(2);
  port.now=()=>Date.parse("2027-12-31T20:59:59Z");
  await assert.rejects(issue(input([2])),/سنة الإصدار/);
  port.now=()=>Date.parse("2029-01-01T00:00:00Z");
  exec("UPDATE custody_statements SET statementCode='D01-27-001'");
  await assert.rejects(issue(input([2])),/تسلسل المندوب/);
  assert.equal(one("SELECT lastNumber FROM custody_delegate_sequences").lastNumber,1);
});

test("an inactive owner is flagged before upload and reconsidered on the next request",async t=>{
  const {actor,port,exec,addReceipt}=await issuance(t);
  addReceipt(2,6);
  const read=mode=>port.transaction(tx=>candidates(tx,actor,{mode}));
  const upload=()=>port.transaction(tx=>checkTarget(tx,actor,{delegateId:5,kind:"invoice",receiptId:1,sourceId:1}));
  await upload();
  exec("UPDATE users SET isActive=0 WHERE id=5");
  assert.deepEqual((await read("prepare")).invoices.map(i=>i.header.id),[2]);
  assert.equal((await read("review")).invoices[0].problems[0].code,"inactive_owner");
  await assert.rejects(upload());
  exec("UPDATE users SET isActive=1 WHERE id=5");
  await upload();
  assert.equal((await read("review")).invoices.length,0);
});
test("each former buyer needs independent proof for every item before attaching a photo",async t=>{
  const {actor,port,exec,addReceipt,input,issue}=await issuance(t);
  addReceipt(2,6);
  const read=mode=>port.transaction(tx=>candidates(tx,actor,{mode}));
  const upload=()=>port.transaction(tx=>checkTarget(tx,actor,{delegateId:5,kind:"invoice",receiptId:1,sourceId:1}));
  exec(`UPDATE users SET role='accountant' WHERE id IN (5,6);
    INSERT INTO timestamp_audit_events SELECT purchasedById,id,'purchase_order_item','purchaseOrders.confirmItemPurchase',
      'success','delegate',purchasedAt-10,purchasedAt FROM purchase_order_items;
    INSERT INTO timestamp_audit_events SELECT 5,id,'purchase_order_item','purchaseOrders.confirmItemPurchase',
      'success','admin',purchasedAt-10,purchasedAt FROM purchase_order_items WHERE id=20;`);
  assert.deepEqual((await read("prepare")).invoices.map(i=>i.header.id),[2]);
  const review=(await read("review")).invoices;
  assert.equal(review.length,1);
  assert.equal(review[0].problems[0].lineId,30);
  assert.equal(review[0].problems[0].code,"purchase_role");
  await assert.rejects(upload());
  await assert.rejects(issue(input()),/صفة المندوب/);
  exec("UPDATE timestamp_audit_events SET roleSnapshot='delegate_manager' WHERE entityId=20");
  await upload();
  assert.equal((await read("prepare")).invoices.length,2);
  await issue(input());
});
test("historical proof batches repeated parent IDs and fails closed on reader failure",async t=>{
  const {port}=await issuance(t);
  const ids=Array.from({length:1001},(_,n)=>n+1);
  await port.transaction(async tx=>{
    let count=0;
    const check=await purchaseProof({execute:q=>{count++;return tx.execute(q)}},[...ids,...ids]);
    assert.equal(count,3);
    assert.equal(check(5,999),false);
    await assert.rejects(purchaseProof({execute:async()=>{throw Error("offline")}},[1]),/offline/);
  });
});

test("only contemporaneous successful delegate purchase evidence clears former-role receipts", async t => {
  const {input,issue,exec} = await issuance(t);
  exec(`UPDATE users SET role='accountant' WHERE id=5;
    INSERT INTO timestamp_audit_events SELECT 5,id,'purchase_order_item','purchaseOrders.confirmItemPurchase',
      'success','delegate',purchasedAt-10,purchasedAt-1 FROM purchase_order_items;`);
  await assert.rejects(issue(input()),/إثبات/);
  exec("UPDATE timestamp_audit_events SET completedAt=1750000000,roleSnapshot='admin'");
  await assert.rejects(issue(input()),/إثبات/);
  exec("UPDATE timestamp_audit_events SET roleSnapshot='delegate'");
  assert.equal((await issue(input())).statementCode,"D01-27-001");
});

test("a failed final attachment rolls back all six tables and both new and existing counters", async t => {
  const {input,issue,one,exec,addReceipt,port} = await issuance(t);
  const fail = () => exec("CREATE TRIGGER bad BEFORE INSERT ON custody_statement_attachments BEGIN SELECT RAISE(ABORT,'attachment failure'); END");
  fail();
  await assert.rejects(issue(input()),/attachment failure/);
  for (const table of ["delegate_sequences","statements","statement_items","statement_invoices","statement_returns","statement_attachments"])
    assert.equal(one("SELECT COUNT(*) AS n FROM custody_"+table).n,0);
  exec("DROP TRIGGER bad");
  assert.equal((await issue(input())).statementCode,"D01-27-001");
  addReceipt(2);
  fail();
  await assert.rejects(issue(input([2])),/attachment failure/);
  assert.equal(one("SELECT lastNumber FROM custody_delegate_sequences").lastNumber,1);
  exec("DROP TRIGGER bad");
  assert.equal((await issue(input([2]))).statementCode,"D01-27-002");
  addReceipt(3);
  port.now=()=>Date.parse("2027-12-31T21:00:00Z");
  const nextYear=input([3]);
  fail();
  await assert.rejects(issue(nextYear),/attachment failure/);
  assert.equal(one("SELECT lastNumber FROM custody_delegate_sequences").lastNumber,2);
  exec("DROP TRIGGER bad");
  assert.equal((await issue(nextYear)).statementCode,"D01-28-001");
});

test("mandatory evidence for a refund and a negative entry under the original invoice", async t => {
  const {input,issue,one,photo,refund} = await issuance(t);
  refund();
  const req = input();
  await assert.rejects(issue(req),/إشعار/);
  req.photos.push(photo(61,"return_notice"));
  await issue(req);
  assert.equal(one("SELECT netTotal FROM custody_statements").netTotal,"34.50");
  assert.equal(one("SELECT deductionAmount FROM custody_statement_returns").deductionAmount,"-11.50");
  const notice = one("SELECT * FROM custody_statement_attachments WHERE attachmentType='return_notice'");
  assert.equal(notice.statementInvoiceId,null);
  assert.equal(notice.statementReturnId,1);
});

test("late refund is mandatory exactly once and links to the earlier frozen item", async t => {
  const {input,issue,one,photo,refund,addReceipt} = await issuance(t);
  await issue(input());
  refund(); addReceipt(2); addReceipt(3);
  const req = input([2]);
  await assert.rejects(issue(req),/كشف سابق/);
  req.lateReceiptIds=[1];
  req.photos.push(photo(61,"return_notice"));
  assert.equal((await issue(req)).statementCode,"D01-27-002");
  assert.equal(one("SELECT netTotal FROM custody_statements WHERE id=1").netTotal,"46.00");
  assert.equal(one("SELECT netTotal FROM custody_statements WHERE id=2").netTotal,"0.00");
  assert.equal(one("SELECT originalStatementItemId FROM custody_statement_returns").originalStatementItemId,2);
  await assert.rejects(issue({...input([3]),lateReceiptIds:[1]}),/مرتجع جديد/);
  assert.equal((await issue(input([3]))).statementCode,"D01-27-003");
});

test("rejects invalid input, duplicate evidence, missing receipts and mixed ownership; accepts 18 invoices", async t => {
  const {input,issue,one,addReceipt} = await issuance(t);
  const ids = Array.from({length:18},(_,i)=>i+1);
  for (const id of ids.slice(1)) addReceipt(id);
  addReceipt(19,6);
  await assert.rejects(issue(input([])));
  await assert.rejects(issue(input([...ids,19])));
  await assert.rejects(issue(input([1,1])));
  await assert.rejects(issue({...input(),photos:[]}));
  await assert.rejects(issue({...input(),netTotal:0}));
  await assert.rejects(issue(input([1,19])),/المندوب نفسه/);
  await assert.rejects(issue(input([99])),/غير مؤكدة/);
  const duplicate = input([1,2]);
  duplicate.photos[1].fileKey=duplicate.photos[0].fileKey;
  await assert.rejects(issue(duplicate));
  await issue(input(ids));
  assert.equal(one("SELECT invoiceCount FROM custody_statements").invoiceCount,18);
  assert.equal(one("SELECT COUNT(*) AS n FROM custody_statement_items").n,20);
});

for (const change of [
  "UPDATE users SET isActive=0 WHERE id=9",
  "UPDATE users SET role='accountant' WHERE id=9",
  "UPDATE users SET isActive=0 WHERE id=5",
  "UPDATE warehouse_receipts SET grandTotal='46.01'",
  "UPDATE purchase_order_items SET sectionId=NULL WHERE id=20",
  "UPDATE purchase_order_items SET purchasedById=6 WHERE id=21",
]) {
  test("rechecks live actor and source in the writer: " + change,async t => {
    const {input,issue,port,exec,one} = await issuance(t);
    const read = port.readUpload;
    port.readUpload = async (...args) => { exec(change); return read(...args); };
    await assert.rejects(issue(input()));
    assert.equal(one("SELECT count(*) AS n FROM custody_delegate_sequences").n,0);
  });
}

for (const what of ["owner","kind","target","key","bytes"]) {
  test("rejects invalid server evidence: " + what,async t => {
    const {input,issue,port,one} = await issuance(t);
    const read = port.readUpload;
    port.readUpload = async (...args) => {
      const file = await read(...args);
      if (what === "owner") file.uploaderId=5;
      if (what === "kind") file.kind="return_notice";
      if (what === "target") file.sourceId=2;
      if (what === "key") file.fileKey="another.png";
      if (what === "bytes") file.bytes=Buffer.from("not an image");
      return file;
    };
    await assert.rejects(issue(input()));
    assert.equal(one("SELECT count(*) AS n FROM custody_statements").n,0);
  });
}

test("no storage reads for an unauthorized caller or an external path",async t => {
  const {input,issue,port} = await issuance(t);
  let read = 0;
  port.readUpload = async () => { read++; throw Error(); };
  const req=input();
  req.photos[0].fileKey="https://invalid.example/path";
  await assert.rejects(issue(req),/مسار/);
  port.canIssue = async () => false;
  await assert.rejects(issue(input()),/مصرح/);
  assert.equal(read,0);
});

test("a retry after contention gets a fresh transaction and does not consume the first code",async t => {
  const {input,issue,port,one} = await issuance(t);
  const transaction=port.transaction;
  let conflict=true;
  port.transaction = work => transaction(tx => work({
    async execute(q) {
      const result = await tx.execute(q);
      if (conflict && result[0].affectedRows) {
        conflict=false;
        throw Object.assign(Error("lock"),{errno:1213});
      }
      return result;
    },
  }));
  assert.equal((await issue(input())).statementCode,"D01-27-001");
  assert.equal(one("SELECT COUNT(*) AS n FROM custody_statements").n,1);
});

test("a stale counter cannot silently reuse an old number",async t => {
  const {input,issue,exec,addReceipt} = await issuance(t);
  await issue(input());
  addReceipt(2);
  exec("UPDATE custody_delegate_sequences SET lastNumber=3");
  await assert.rejects(issue(input([2])),/تسلسل المندوب/);
});
