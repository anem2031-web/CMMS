// Offline PurchaseCycle UI check. Mock data and RPC only, no live cookies or backend.
import assert from "node:assert/strict";
import { build } from "esbuild";
import puppeteer from "puppeteer-core";

const mocks = {
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:{id:7,role:window.role,isActive:1},authenticatedUser:{id:7,role:window.actor,isActive:1}})",
  "@/contexts/LanguageContext": "import ar from '@/i18n/ar'; export const useTranslation=()=>({t:ar,dir:'rtl',language:'ar'}),useLanguage=useTranslation;",
  "@/components/purchase/SupplyWaitExplanation": "export const SupplyWaitProvider=({children})=>children, SupplyWaitExplanation=()=>null",
  "@/hooks/useContentTranslation": "export const useBatchTranslation=()=>({translationsMap:{}}),getLocalizedItemField=(i,k)=>i[k]",
  "@/lib/backStack": "export const readHistoryEntryState=()=>7,writeHistoryEntryState=()=>{}",
  "@/lib/trpc": `
    import {useState} from 'react';
    window.sent=[];
    const group = [1,2,3,4].map(id=>({id,purchaseOrderId:10+id%2,supplierInvoiceNumber:'31562',
      receivedQuantity:id,unit:'قطعة',itemName:'صنف '+id,status:'delivered_to_warehouse'}));
    const method = name => new Proxy(()=>{}, {get: (_, key) => {
      if(key==='useQuery')return (_,options)=>{
        const [data,setData]=useState(name==='pendingDeliveryItems' && options?.enabled?group:[]);
        if(name==='pendingDeliveryItems')window.updateItems=setData;
        return {data};
      };
      if(key==='useUtils')return ()=>method('utils');
      if(key==='setData')return (_,update)=>window.updateItems(update);
      if(key==='useMutation')return options=>({mutate:args=>{
        window.sent.push([name,args]);
        return options.onSuccess({itemIds:args.items.map(x=>x.itemId)});
      }});
      return method(key);
    }});
    export const trpc=method('trpc');
  `,
};
const bundle = await build({
  stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
    import {createRoot} from "react-dom/client";
    import Page from "./client/src/pages/purchase/PurchaseCycle";
    createRoot(document.getElementById('app')).render(<Page/>);
  `},
  write:false, bundle:true, jsx:"automatic", define:{"process.env.NODE_ENV":'"production"'},
  plugins:[{name:"fixtures",setup(b) {
    b.onResolve({filter:/.*/},a=>Object.hasOwn(mocks,a.path)?{path:a.path,namespace:"fixtures"}:undefined);
    b.onLoad({filter:/.*/,namespace:"fixtures"},a=>({contents:mocks[a.path],resolveDir:process.cwd()}));
  }}],
});
const browser = await puppeteer.launch({
  executablePath:process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless:true, args:["--disable-background-networking","--no-first-run"],
});
try {
  for (const [role,actor] of [["warehouse","warehouse"],["admin","admin"],["owner","owner"],["admin","observer"],["senior_management","senior_management"]]) {
  const page = await browser.newPage();
  await page.evaluate((role,actor)=>{window.role=role;window.actor=actor;},role,actor);
  page.on("pageerror", error=>console.error(error.message));
  await page.setOfflineMode(true);
  page.setDefaultTimeout(4000);
  await page.setContent('<div id="app"></div>');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.waitForFunction(()=>document.body.innerText.includes('31562'));
  const labels = await page.$$eval("button", buttons=>buttons.map(b=>b.textContent.trim()));
  const canUndo = ["owner","admin","senior_management"].includes(actor);
  assert.equal(labels.includes("إلغاء التجميع"),canUndo,actor);
  assert.equal(labels.filter(x=>x==="إعادة للتوريد").length,canUndo?4:0,actor);
  assert.equal(labels.includes("بدء الاستلام"),role!=="senior_management",actor);
  if (role!=="senior_management") { await page.close(); continue; }
  assert.equal(await page.$$eval('[role=tab]', tabs=>tabs.length),1);
  const click = async (text, dialog = false) => {
    const handle = await page.waitForFunction((label, inDialog) =>
      Array.from(document.querySelectorAll(inDialog?'[role=dialog] button':'#app button'))
        .find(button=>!button.disabled && button.textContent.trim()===label),{},text,dialog);
    await handle.asElement().click();
  };
  const count = async () => {
    await page.waitForSelector('[role=dialog] li');
    return page.$$eval('[role=dialog] li',items=>items.length);
  };
  await click("إعادة للتوريد");
  assert.equal(await count(),1);
  await page.keyboard.press("Escape");
  await page.waitForSelector('[role=dialog]',{hidden:true});
  assert.deepEqual(await page.evaluate(()=>window.sent),[]);
  for (const [label,n] of [["إعادة للتوريد",1],["إلغاء التجميع",3]]) {
    await click(label);
    assert.equal(await count(),n);
    await click(label,true);
    const [method,payload]=await page.evaluate(()=>window.sent.pop());
    assert.equal(method,"undoWarehouseDelivery");
    assert.equal(payload.invoiceNumber,"31562");
    assert.equal(payload.items.length,n);
    assert.equal(new Set(payload.items.map(row=>row.itemId)).size,n);
    for(const row of payload.items) assert.equal(row.purchaseOrderId,10+row.itemId%2);
    await page.waitForSelector('[role=dialog]',{hidden:true});
    await page.waitForFunction(expected=>Array.from(document.querySelectorAll("button"))
      .filter(button=>button.textContent.trim()==="إعادة للتوريد").length===expected,{},n===1?3:0);
  }
  assert.equal(await page.evaluate(()=>document.body.innerText.includes('31562')),false);
  await page.close();
  }
  console.log("Passed: role visibility, senior entry tab, dismiss, single item, remaining group across two orders");
} finally { await browser.close(); }
