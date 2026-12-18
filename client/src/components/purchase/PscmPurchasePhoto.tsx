import { useState } from "react";

type Props = {
  item: { sourceSystem?: string | null; photoUrl?: string | null };
  name: string;
};

/** Reference photo from the request, independent of later invoice and receipt photos. */
export function PscmPurchasePhoto({ item, name }: Props) {
  const [failed, setFailed] = useState<string>();
  const url = item.photoUrl;
  if (item.sourceSystem !== "PSCM" || !url?.startsWith("/api/media?key=") || failed === url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0"
      onClick={event => event.stopPropagation()}>
      <img src={url} alt={name} loading="lazy" className="h-12 w-12 rounded border bg-white object-contain"
        onError={() => setFailed(url)} />
    </a>
  );
}
