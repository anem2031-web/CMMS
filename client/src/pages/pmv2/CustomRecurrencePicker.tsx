import React, { useState } from "react";
import type { SupportedLanguage } from "@/contexts/LanguageContext";
import type { SelectedDates } from "@shared/pmv2-custom-recurrence";

const saturdayFirst = [6, 0, 1, 2, 3, 4, 5];
const field = "mt-1 block w-full rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-50";
type Selection = { unit: SelectedDates["unit"] | ""; count: number; days: number[] };
type Props = Selection & {
  label: (key: string) => string;
  weekdays: string[];
  language: SupportedLanguage;
  startDate: string;
  disabled: boolean;
  onChange: (selection: Selection) => void;
};

export function CustomRecurrencePicker({ unit, count, days, label: p, weekdays, language, startDate, disabled, onChange }: Props) {
  const [offset, setOffset] = useState(0);
  const weekly = unit === "week";
  const limit = weekly ? 7 : 31;
  const base = startDate ? new Date(startDate + "T00:00:00Z") : new Date();
  const month = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offset, 1));
  const length = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const monthLabel = month.toLocaleDateString(language, { month: "long", year: "numeric", calendar: "gregory", timeZone: "UTC" });
  const isFull = days.length >= count;
  const toggle = (day: number) => {
    if (disabled || !unit || !count) return;
    if (days.includes(day)) onChange({ unit, count, days: days.filter(value => value !== day) });
    else if (!isFull) onChange({ unit, count, days: [...days, day].sort((a,b) => a - b) });
  };
  return <fieldset disabled={disabled} className="min-w-0 space-y-3 rounded-lg border p-3 text-sm">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="font-medium">{p("وحدة التكرار")}
        <select className={field} value={unit} onChange={e => {
          setOffset(0);
          onChange({ unit: e.target.value as Selection["unit"], count: 0, days: [] });
        }}>
          <option value="" disabled>{p("اختر وحدة التكرار")}</option>
          <option value="week">{p("أسبوع")}</option>
          <option value="month">{p("شهر")}</option>
        </select>
      </label>
      {unit && <label className="font-medium">{p("عدد مرات التكرار")}
        <select className={field} value={count || ""} onChange={e => {
          const next = Number(e.target.value);
          onChange({ unit, count: next, days: days.length > next ? [] : days });
        }}>
          <option value="" disabled>{p("اختر العدد")}</option>
          {Array.from({length:limit}, (_, i) => <option key={i} value={i+1}>{i+1}</option>)}
        </select>
      </label>}
    </div>
    {unit && count > 0 && <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>{weekly ? p("اختر أيام التنفيذ من كل أسبوع") : p("اختر تواريخ التنفيذ من كل شهر")}</span>
        <span role="status" className="rounded-md bg-muted px-2 py-1 font-medium">
          {p("المحدد")} <bdi dir="ltr">{days.length} / {count}</bdi>
        </span>
      </div>
      {weekly ? <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 xl:grid-cols-7">
        {saturdayFirst.map(day => {
          const checked = days.includes(day);
          return <label key={day} className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-1 text-xs
            ${checked ? "border-primary bg-primary/10 font-semibold text-primary" : isFull ? "opacity-50" : "cursor-pointer"}`}>
            <input type="checkbox" className="size-4 accent-primary" checked={checked}
              disabled={isFull && !checked} onChange={() => toggle(day)} />
            {p(weekdays[day])}
          </label>;
        })}
      </div> : <div className="mx-auto max-w-md space-y-2">
        <div className="flex items-center justify-between">
          <button type="button" className="rounded border px-3 py-1.5 hover:bg-muted" aria-label={p("الشهر السابق")}
            onClick={() => setOffset(offset - 1)}><span className="inline-block rtl:rotate-180">‹</span></button>
          <strong aria-live="polite">{monthLabel}</strong>
          <button type="button" className="rounded border px-3 py-1.5 hover:bg-muted" aria-label={p("الشهر التالي")}
            onClick={() => setOffset(offset + 1)}><span className="inline-block rtl:rotate-180">›</span></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {saturdayFirst.map(day => <span className="truncate py-1 text-xs text-muted-foreground" key={day} title={p(weekdays[day])}>
            {language === "en" ? p(weekdays[day]).slice(0,3) : p(weekdays[day])}
          </span>)}
          {Array.from({length:(month.getUTCDay()+1)%7}, (_,i) => <span key={i} />)}
          {Array.from({length}, (_,i) => {
            const day = i+1, chosen = days.includes(day);
            return <button key={day} type="button" aria-pressed={chosen} disabled={isFull && !chosen}
              onClick={() => toggle(day)} className={`h-10 rounded-md font-medium tabular-nums disabled:opacity-40
              ${chosen ? "bg-primary text-primary-foreground" : "bg-muted/50 hover:bg-muted"}`}>{day}</button>;
          })}
        </div>
        {days.length > 0 && <div className="flex flex-wrap items-center gap-1">
          {p("أيام الشهر المختارة")}
          {days.map(day => <button key={day} type="button" className="rounded border px-2 py-1 text-primary"
            aria-label={p("إلغاء اختيار يوم") + " " + day} onClick={() => toggle(day)}>{day} ×</button>)}
        </div>}
        {days.some(day => day > 28) && <p className="text-xs text-muted-foreground">{p("إذا لم يوجد التاريخ في أحد الأشهر، يُتخطّى في ذلك الشهر.")}</p>}
      </div>}
    </>}
  </fieldset>;
}
