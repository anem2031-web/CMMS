import { noteChoice } from "@/lib/interface-timestamps";
import { TechnicianCombobox } from "@/components/tickets/TechnicianCombobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OperationalDatePreset, OperationalRecipient } from "@shared/operational-queue";

export const operationalQueueText = {
  ar: { recipient: "المستلم", allRecipients: "كل المستلمين", searchRecipients: "ابحث باسم المستلم…", noRecipients: "لا توجد أسماء مطابقة", date: "تاريخ إرسال الطلب", allDates: "كل التواريخ", today: "اليوم", yesterday: "أمس", custom: "مخصص", from: "من تاريخ", to: "إلى تاريخ", invalidRange: "تاريخ النهاية يجب ألا يسبق تاريخ البداية", previous: "السابق", next: "التالي", page: "الصفحة", of: "من", total: "إجمالي أوامر الصرف" },
  en: { recipient: "Recipient", allRecipients: "All recipients", searchRecipients: "Search recipient names…", noRecipients: "No matching names", date: "Request sent date", allDates: "All dates", today: "Today", yesterday: "Yesterday", custom: "Custom", from: "From date", to: "To date", invalidRange: "End date must not precede start date", previous: "Previous", next: "Next", page: "Page", of: "of", total: "Total issue orders" },
  ur: { recipient: "وصول کنندہ", allRecipients: "تمام وصول کنندگان", searchRecipients: "وصول کنندہ کا نام تلاش کریں…", noRecipients: "کوئی مماثل نام نہیں", date: "درخواست بھیجنے کی تاریخ", allDates: "تمام تاریخیں", today: "آج", yesterday: "کل", custom: "مخصوص", from: "ابتدائی تاریخ", to: "آخری تاریخ", invalidRange: "آخری تاریخ ابتدائی تاریخ سے پہلے نہیں ہوسکتی", previous: "پچھلا", next: "اگلا", page: "صفحہ", of: "از", total: "کل اجرا آرڈرز" },
};
export type OperationalQueueFiltersValue = {
  recipientId: string; datePreset: OperationalDatePreset; dateFrom: string; dateTo: string;
};
export function OperationalQueueFilters({ language, value, recipients, onChange }: {
  language: "ar" | "en" | "ur"; value: OperationalQueueFiltersValue;
  recipients: OperationalRecipient[]; onChange(value: OperationalQueueFiltersValue): void;
}) {
  const text = operationalQueueText[language];
  const sorted = [...recipients].sort((a, b) => a.name.localeCompare(b.name, language, { sensitivity: "base" }) || a.id - b.id);
  return <div data-audit-filter="" className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-4">
    <div role="group" aria-labelledby="operational-recipient-label" className="space-y-1">
      <Label id="operational-recipient-label">{text.recipient}</Label>
      <TechnicianCombobox value={value.recipientId} onValueChange={recipientId => { noteChoice("filter"); onChange({ ...value, recipientId }); }}
        options={[{ value: "all", label: text.allRecipients }, ...sorted.map(row => ({ value: String(row.id), label: row.name }))]}
        placeholder={text.allRecipients} searchPlaceholder={text.searchRecipients} emptyText={text.noRecipients} />
    </div>
    <div className="space-y-1">
      <Label htmlFor="operational-date-filter">{text.date}</Label>
      <select id="operational-date-filter" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={value.datePreset} onChange={event => onChange({ ...value, datePreset: event.target.value as OperationalDatePreset })}>
        <option value="all">{text.allDates}</option><option value="today">{text.today}</option>
        <option value="yesterday">{text.yesterday}</option><option value="custom">{text.custom}</option>
      </select>
    </div>
    {value.datePreset === "custom" && <>
      <div className="space-y-1"><Label htmlFor="operational-date-from">{text.from}</Label>
        <Input id="operational-date-from" type="date" dir="ltr" max={value.dateTo || undefined} value={value.dateFrom} onChange={event => onChange({ ...value, dateFrom: event.target.value })} />
      </div>
      <div className="space-y-1"><Label htmlFor="operational-date-to">{text.to}</Label>
        <Input id="operational-date-to" type="date" dir="ltr" min={value.dateFrom || undefined} value={value.dateTo} onChange={event => onChange({ ...value, dateTo: event.target.value })} />
      </div>
    </>}
  </div>;
}
