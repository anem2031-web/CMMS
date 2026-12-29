import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { SimplifiedPlanForm, type SimplifiedPlanFormProps } from "../../client/src/pages/pmv2/SimplifiedPlanForm";

const ui = vi.hoisted(() => ({
  state: [] as any[], cursor: 0, controls: [] as any[], update: vi.fn(),
  capture(type: string, props: any) {
    if (["button","input","select"].includes(type)) this.controls.push({type,...props});
  },
}));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: any) => {
    const index = ui.cursor++;
    if (!(index in ui.state)) ui.state[index] = typeof initial === "function" ? initial() : initial;
    return [ui.state[index], (next: any) => {
      ui.state[index] = typeof next === "function" ? next(ui.state[index]) : next;
    }];
  },
}));
vi.mock("react/jsx-runtime", async original => {
  const runtime = await original<typeof import("react/jsx-runtime")>();
  return { ...runtime,
    jsx: (t:any,p:any,k:any) => {ui.capture(t,p);return runtime.jsx(t,p,k);},
    jsxs: (t:any,p:any,k:any) => {ui.capture(t,p);return runtime.jsxs(t,p,k);},
  };
});
vi.mock("react/jsx-dev-runtime", async original => {
  const runtime = await original<typeof import("react/jsx-dev-runtime")>();
  return { ...runtime, jsxDEV: (t:any,p:any,...rest:any[]) => {
    ui.capture(t,p);return (runtime.jsxDEV as any)(t,p,...rest);
  }};
});

function render() {
  ui.controls=[]; ui.cursor=0;
  const titles = { titleAr:"فحص",titleEn:"Inspect",titleUr:"کام" };
  const props = { sites:[],sections:[],teams:[],dir:"rtl",language:"ar",label:(s:string)=>s,
    updateSubtask:ui.update,initialPlan:{ id:1,state:"draft",title:"صيانة",titleEn:"Maintenance",titleUr:"دیکھ بھال",siteId:1,sectionId:2,teamId:3,
      items:[{...titles,id:2,isActive:true,recurrence:{kind:"daily",startDate:"2027-01-01"}}] },
  } as unknown as SimplifiedPlanFormProps;
  return renderToStaticMarkup(React.createElement(SimplifiedPlanForm,props));
}
const button = (label:string | number) => ui.controls.find(c => c.type==="button" && c.children===label);
const save = () => button("حفظ المهمة الفرعية");
const select = (fromEnd:number,value:string) => {
  ui.controls.filter(c=>c.type==="select").at(-fromEnd).onChange({target:{value}});
  return render();
};
const checks = () => ui.controls.filter(c=>c.type==="checkbox");
beforeEach(()=>{
  ui.state=[]; ui.update.mockClear();
  render();button("تعديل المهمة الفرعية").onClick();
  expect(render()).not.toContain("وحدة التكرار");
  const html = select(1,"custom");
  expect(html).toContain("وحدة التكرار");
  expect(html).not.toContain('value="day"');
  expect(html).not.toContain("عدد مرات التكرار");
  expect(save().disabled).toBe(true);
});
it("picks Saturday, Tuesday and Wednesday and prevents a fourth weekday",()=>{
  select(1,"week");select(1,"3");
  expect(checks()).toHaveLength(7);
  for(const index of [0,3,4]) {
    expect(save().disabled).toBe(true);
    checks()[index].onChange();render();
  }
  expect(checks()[1].disabled).toBe(true);
  expect(save().disabled).toBe(false);
  checks()[3].onChange();render();expect(save().disabled).toBe(true);
  checks()[3].onChange();render();save().onClick();
  expect(ui.update).toHaveBeenCalledWith(1,2,expect.objectContaining({
    recurrence:{kind:"custom",unit:"week",startDate:"2027-01-01",count:3,days:[2,3,6]},
  }));
});
it("selects monthly dates across calendar navigation and clears weekly selections",()=>{
  select(1,"week");select(1,"1");checks()[0].onChange();render();
  select(2,"month");select(1,"4");
  expect(checks()).toHaveLength(0);
  for(const date of [5,10,15,31]) {
    expect(save().disabled).toBe(true);
    button(date).onClick();render();
  }
  expect(button(25).disabled).toBe(true);
  ui.controls.find(c=>c["aria-label"]==="الشهر التالي").onClick();
  expect(render()).toContain("يُتخطّى");
  expect(button(31)).toBeUndefined();
  ui.controls.find(c=>c["aria-label"]==="إلغاء اختيار يوم 31").onClick();render();
  expect(save().disabled).toBe(true);
  button(25).onClick();render();save().onClick();
  expect(ui.update).toHaveBeenCalledWith(1,2,expect.objectContaining({
    recurrence:{kind:"custom",unit:"month",startDate:"2027-01-01",count:4,days:[5,10,15,25]},
  }));
});
