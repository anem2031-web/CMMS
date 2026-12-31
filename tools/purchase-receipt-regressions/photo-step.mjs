// Local, offline UI regression. Run from the project root with Node and Chrome.
import assert from "node:assert/strict";
import { build } from "esbuild";
import puppeteer from "puppeteer-core";

const mocks = {
  "@/contexts/LanguageContext": "export const useTranslation=()=>({language:'ar'})",
  "@/_core/hooks/useAuth": "export const useAuth = () => window.identity",
  "@/hooks/useYourWorkReturn": "export const useYourWorkReturn = () => ({})",
  "wouter": "export const useLocation=()=>['',()=>{}], useSearch=()=>'poId=1'",
  "@/components/common/DropZone": "export default () => 'UPLOAD'",
  "@/lib/printInventoryLabels": "export const printInventoryLabels=()=>{}",
  "@/lib/printReceiptDocument": "export const printReceiptDocument=()=>{}",
  "@/lib/mediaUrl": "export const mediaUrl=()=>''",
  "@/lib/trpc": `
    const po = { id:1, poNumber:'PR-A', stockSettings:[{catalogItemId:1,purchaseUnit:"قطعة",issueUnit:"حبة",conversionFactor:2}], items:[
      {id:1,catalogItemId:1,itemName:'صنف',quantity:1950,unit:'قطعة',actualUnitCost:'2.17'}
    ] };
    const none = {useQuery:()=>({data:[]})}, mutation = {useMutation:()=>({})};
    export const trpc = {
      useUtils:()=>({warehouseReceiptsV2:{purchaseReceiptContext:{fetch:async()=>po}}}),
      warehouseReceiptsV2:{
        purchaseReceiptContext:{useQuery:()=>({data:po})},findSimilarItems:none,
        checkSupplierVat:{useQuery:()=>({data:{error:null}})},
        analyzeInvoice:mutation,generateItemBarcodes:mutation,
        receiveFromPurchaseV2:{useMutation:()=>({mutate:data=>window.submitted=data})}
      },
      warehouseReceipts:{incrementPrint:mutation},
      catalog:{units:{list:{useQuery:()=>({data:[{nameAr:'قطعة'},{nameAr:'حبة'}]})}},
        items:{list:none},suppliers:{
          list:{useQuery:()=>({data:[
            {id:21,nameAr:"First",nameEn:"Supplier",taxNumber:"310000000000003",isActive:1,vatUnregistered:0},
            {id:22,nameAr:"Second",nameEn:"Other",taxNumber:"٣٢٠٠٠٠٠٠٠٠٠٠٠٠٣",isActive:0,vatUnregistered:0},
            {id:23,nameAr:"Third",nameEn:"Another",taxNumber:"320000000000003",isActive:1,vatUnregistered:0},
            {id:24,nameAr:"Fourth",nameEn:"Untaxed",taxNumber:null,isActive:1,vatUnregistered:1}
          ]})},
          update:{useMutation:()=>({mutateAsync:async data=>{window.updated=data;}})},delete:mutation,
          candidates:{listPending:none,approveNew:mutation,linkExisting:mutation},
          create:{useMutation:()=>({mutateAsync:async data=>{window.master=data;}})},
          match:{useQuery:()=>({data:window.master?[{...window.master,id:7,score:100,reason:'name_exact'}]:[]})}
        },itemSuppliers:{matchInvoiceItems:mutation}}
    };
  `,
};
const bundle = await build({
  stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
    import {flushSync} from "react-dom";
    import {createRoot} from "react-dom/client";
    import {APP_ROLE} from "@shared/roles";
    import SuppliersManager from "./client/src/components/catalog/SuppliersManager";
    import Page from "./client/src/pages/inventory/WarehouseReceiveV2";
    const root = createRoot(document.getElementById("app"));
    window.roles = Object.values(APP_ROLE);
    window.catalog = () => flushSync(()=>root.render(<SuppliersManager/>));
    window.renderIdentity = identity => {
      window.identity = {...identity, user:{role:"admin"}};
      flushSync(()=>root.render(<Page/>));
    };
  `},
  write:false, bundle:true, jsx:"automatic", define:{"process.env.NODE_ENV":'"production"'},
  plugins:[{name:"fixtures",setup(b) {
    b.onResolve({filter:/.*/},a=>Object.hasOwn(mocks,a.path)?{path:a.path,namespace:"fixtures"}:undefined);
    b.onLoad({filter:/.*/,namespace:"fixtures"},a=>({contents:mocks[a.path]}));
  }}],
});
const browser = await puppeteer.launch({
  executablePath:process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless:true, args:["--disable-background-networking","--no-first-run"],
});
try {
  const page = await browser.newPage();
  await page.setOfflineMode(true);
  page.setDefaultTimeout(4000);
  await page.setContent('<div id="app"></div>');
  await page.evaluate(()=>{Date.now=()=>Date.parse("2026-12-27T10:00:00Z")});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const text = () => page.evaluate(()=>document.body.innerText);
  const wait = label => page.waitForFunction(s=>document.body.innerText.includes(s),{},label);
  const click = async label => {
    const button = await page.waitForFunction(s=>[...document.querySelectorAll("button")]
      .find(b=>!b.disabled && b.textContent.trim().includes(s)),{},label);
    await button.asElement().click();
  };
  await page.evaluate(()=>window.renderIdentity({loading:true}));
  await wait("تحميل الحساب");
  assert.doesNotMatch(await text(),/UPLOAD|الصور/);
  const roles = await page.evaluate(()=>window.roles);
  for (const role of [...roles,"unknown","admin","warehouse"]) {
    const photos = role==="owner" || role==="admin";
    await page.evaluate(authenticatedUser=>window.renderIdentity({authenticatedUser}),{id:1,role,isActive:1});
    await wait(photos ? "صورة الفاتورة" : "بيانات الفاتورة");
    const content = await text();
    assert.match(content, photos ? /1\s*الصور\s*2\s*الفاتورة/ : /1\s*الفاتورة\s*2\s*الأصناف/);
    if (photos) {
      assert.equal((await text()).match(/UPLOAD/g)?.length,2);
      assert.match(await text(),/صورة البضاعة المستلمة/);
      await click("إدخال يدوي");
      await wait("بيانات الفاتورة");
      await click("رجوع");
      await wait("صورة الفاتورة");
    } else {
      assert.doesNotMatch(await text(),/UPLOAD|الصور|صورة البضاعة|صورة الفاتورة|إدخال يدوي|رجوع/);
    }
  }
  await page.click('[role=checkbox]');
  await page.type('[placeholder="اسم المورد"]',"Vendor");
  await page.type('[aria-label="الرقم الضريبي"]',"310000000000003");
  await page.type('[placeholder="INV-001"]',"2264");
  await page.type('[aria-label="الإجمالي قبل الخصم"]',"4231.50");
  assert.equal(await page.$eval('[aria-label="الإجمالي"]',e=>e.value),"4866.23");
  await page.type('[aria-label="خصم الفاتورة"]',"0.20");
  await page.keyboard.press("Tab");
  assert.equal(await page.$eval('[aria-label="الصافي قبل الضريبة"]',e=>e.value),"4231.30");
  assert.equal(await page.$eval('[aria-label="الإجمالي"]',e=>e.value),"4866.00");
  await page.$eval("input[type=date]",e=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"2026-12-27");
    e.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await click("مراجعة الأصناف");
  await wait("أصناف الفاتورة (1)");
  await wait("3900 حبة");
  assert.equal(await page.$('[aria-label="وحدة الصرف"], [aria-label="معامل التحويل"]'),null);
  await click("رجوع");
  await wait("بيانات الفاتورة");
  assert.doesNotMatch(await text(),/UPLOAD|الصور|رجوع/);
  await click("مراجعة الأصناف");
  await click("التالي: تأكيد الاستلام");
  await wait("ملاحظات (اختياري)");
  await click("تأكيد الاستلام");
  await page.waitForFunction(()=>window.submitted);
  const data = await page.evaluate(()=>window.submitted);
  assert.equal(data.items.length,1);
  assert.equal(data.items[0].issueUnit,"حبة");
  assert.equal(data.items[0].conversionFactor,2);
  assert.equal(data.invoiceNumber,"2264");
  assert.equal(data.invoiceDiscount,0.2);
  assert.equal(data.subtotal,4231.3);
  assert.equal(data.taxAmount,634.7);
  assert.equal(data.grandTotal,4866);
  assert.equal(Number(data.items[0].unitCost),2.17);
  assert.equal(data.items[0].lineTotal,"4866.00");
  for (const key of ["invoicePhotoUrl","goodsPhotoUrl","ocrJobId"]) assert.ok(!(key in data));
  await page.evaluate(()=>window.catalog());
  const box = '[role=dialog] [role=checkbox]', tax = '#catalog-supplier-tax';
  const disabled = label=>page.evaluate(s=>[...document.querySelectorAll('[role=dialog] button')]
    .find(b=>b.textContent.trim()===s)?.disabled,label);
  const changeNumber = async number => {
    await page.click(tax,{clickCount:3});
    await page.keyboard.press("Backspace");
    await page.type(tax,number);
  };
  const edit = async index => {
    await page.evaluate(i=>[...document.querySelectorAll("button")].filter(b=>b.textContent.trim()==="تعديل")[i].click(),index);
    await page.waitForSelector(box);
  };
  await edit(0);
  assert.equal(await page.$eval(box,e=>e.getAttribute("aria-checked")),"true");
  assert.equal(await disabled("تحديث المورد"),false,"own VAT is allowed");
  await changeNumber("123");
  assert.equal(await disabled("تحديث المورد"),true);
  await changeNumber("320000000000003");
  const message=await page.$eval("#catalog-supplier-tax-error",e=>e.textContent);
  assert.match(message,/Second.*غير نشط.*Third/);
  assert.doesNotMatch(message,/First/);
  assert.equal(await disabled("تحديث المورد"),true);
  await page.click(box);
  await page.waitForSelector(tax,{hidden:true});
  await click("تحديث المورد");
  const untaxed=await page.evaluate(()=>window.updated);
  assert.equal(untaxed.vatUnregistered,true);
  assert.equal(untaxed.taxNumber,undefined);
  await click("إلغاء");
  await edit(3);
  assert.equal(await page.$eval(box,e=>e.getAttribute("aria-checked")),"false");
  await page.click(box);
  assert.equal(await disabled("تحديث المورد"),true);
  await page.type(tax,"330000000000003");
  await click("تحديث المورد");
  const registered=await page.evaluate(()=>window.updated);
  assert.equal(registered.vatUnregistered,false);
  assert.equal(registered.taxNumber,"330000000000003");
  await click("إلغاء");
  console.log("PASS supplier edits, duplicate names, both registration changes and self exclusion");
  await click("إضافة مورد");
  await wait("مورد مسجل ضريبيًا");
  assert.equal(await page.$eval(box,e=>e.getAttribute("aria-checked")),"true");
  await page.type('[placeholder="مثال: شركة الخليج"]',"Vendor");
  await page.type('[placeholder="e.g. Gulf Co."]',"Vendor");
  await page.type(tax,"310000000000003");
  await page.click(box);
  await page.waitForSelector(tax,{hidden:true});
  await page.click(box);
  assert.equal(await page.$eval(tax,e=>e.value),"");
  assert.equal(await disabled("إضافة المورد"),true);
  assert.equal(await page.evaluate(()=>window.master),undefined);
  await page.click(box);
  await click("إضافة المورد");
  const master = await page.evaluate(()=>window.master);
  assert.equal(master.vatUnregistered,true);
  assert.equal(master.taxNumber,undefined);
  await page.evaluate(()=>window.renderIdentity({authenticatedUser:{id:1,role:"warehouse",isActive:1}}));
  await wait("بيانات الفاتورة");
  await page.type('[placeholder="اسم المورد"]',"Vendor");
  await click("Vendor");
  await wait("غير مسجل ضريبيًا");
  assert.equal(await page.$('[aria-label="الرقم الضريبي"]'),null);
  await page.type('[placeholder="INV-001"]',"2265");
  await page.type('[aria-label="الإجمالي قبل الخصم"]',"4231.50");
  await page.keyboard.press("Tab");
  assert.equal(await page.$eval('[aria-label="مبلغ الضريبة"]',e=>e.readOnly && e.value),"0.00");
  assert.equal(await page.$eval('[aria-label="الإجمالي"]',e=>e.value),"4231.50");
  await page.$eval("input[type=date]",e=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"2026-12-27");
    e.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await click("مراجعة الأصناف");
  await wait("أصناف الفاتورة (1)");
  assert.equal(await page.$eval('[aria-label="نوع الضريبة للبند 1"]',e=>e.disabled && e.value),"0");
  await click("التالي: تأكيد الاستلام");
  await wait("ملاحظات (اختياري)");
  await click("تأكيد الاستلام");
  await page.waitForFunction(()=>window.submitted.invoiceNumber==="2265");
  const receipt=await page.evaluate(()=>window.submitted);
  assert.equal(receipt.catalogSupplierId,7);
  assert.equal(receipt.vatUnregistered,true);
  assert.equal(receipt.items[0].taxAmount,"0.00");
  console.log("PASS catalogue VAT default, clear, required, VAT-free create and receipt");
  console.log("PASS",roles.length,"roles, observer identity, Back and manual warehouse submission without photos");
} finally {
  await browser.close();
}
