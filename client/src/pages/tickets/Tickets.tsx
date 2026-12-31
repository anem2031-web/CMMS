import { ItPurchaseNeedsPanel } from "./ItTeamPanel";
import { useEffect, useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { useTranslation } from "@/contexts/LanguageContext";
import GeneralTicketsList from "@/pages/tickets/GeneralTicketsList";
import { ConstructionTicketsPanel } from "@/pages/construction/ConstructionTickets";
import {
  TICKET_LIST_TAB,
  canSeeAllTicketsTab,
  canSeeConstructionTicketsTab,
  resolveTicketListTab,
  ticketListUrl,
  type TicketListTab,
} from "@/pages/tickets/ticketTabs";

export default function Tickets() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [, setLocation] = useLocation();
  const search = useSearch();

  const requestedTab = useMemo(
    () => new URLSearchParams(search).get("tab"),
    [search],
  );
  const activeTab = resolveTicketListTab(user?.role, requestedTab);
  const showAllTab = canSeeAllTicketsTab(user?.role);
  const showConstructionTab = canSeeConstructionTicketsTab(user?.role);

  useEffect(() => {
    const invalidRequestedTab = requestedTab && requestedTab !== activeTab;
    const constructionOnlyUserMissingTab =
      !showAllTab &&
      showConstructionTab &&
      requestedTab !== TICKET_LIST_TAB.CONSTRUCTION;

    if (invalidRequestedTab || constructionOnlyUserMissingTab) {
      setLocation(ticketListUrl(activeTab));
    }
  }, [activeTab, requestedTab, setLocation, showAllTab, showConstructionTab]);

  const handleTabChange = (value: string) => {
    const nextTab = resolveTicketListTab(user?.role, value);
    setLocation(ticketListUrl(nextTab));
  };

  return (
    <div className="space-y-5">
      <ItPurchaseNeedsPanel />
      {showAllTab && showConstructionTab && (
        <select className="rounded-lg border bg-background px-3 py-2 text-sm" aria-label={t.nav.tickets}
          value={activeTab} onChange={event=>handleTabChange(event.target.value)}>
          <option value={TICKET_LIST_TAB.ALL}>{t.nav.tickets}</option>
          <option value={TICKET_LIST_TAB.CONSTRUCTION}>{t.nav.construction.tickets}</option>
        </select>
      )}
      {showAllTab && activeTab===TICKET_LIST_TAB.ALL && <GeneralTicketsList />}
      {showConstructionTab && activeTab===TICKET_LIST_TAB.CONSTRUCTION && <ConstructionTicketsPanel />}
    </div>
  );
}
