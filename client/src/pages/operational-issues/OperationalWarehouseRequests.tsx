import type { Center } from "../pmv2/warehouseOverview";
import { useTranslation } from "@/contexts/LanguageContext";
import { operationalIssueText } from "@/i18n/operationalIssues";
import { OperationalIssueQueue } from "./OperationalIssueQueue";
export default function OperationalWarehouseRequests({ center, returnsOnly = false, embedded = false, search = "", queueView = false }: {
  center?: Center; returnsOnly?: boolean; embedded?: boolean; search?: string; queueView?: boolean;
} = {}) {
  const { language } = useTranslation();
  if(center)return <OperationalIssueQueue center={center} process search={search} queueView={!center.all} />;
  return <div className="space-y-4">{!embedded && <h2 className="text-xl font-bold">{operationalIssueText[language].title}</h2>}<OperationalIssueQueue process returnsOnly={returnsOnly} search={search} queueView={queueView} /></div>;
}
