import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { parseReportGroupLinkParams } from './reportGroupLink';
import { toReportGroupSelectionId, useActivate, useActiveId } from './state';

/** Opens the aside of the report group in the link (buildReportGroupLink), then cleans the address. */
export const useOpenLinkedReportGroup = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeId = useActiveId();
  const activate = useActivate();
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    const linked = parseReportGroupLinkParams(searchParams);
    if (!linked) return;

    const selectionId = toReportGroupSelectionId(linked);
    // Activating the active row closes its aside: once per link, also when the effect runs twice (StrictMode).
    if (handledRef.current === selectionId) return;
    handledRef.current = selectionId;
    if (activeId !== selectionId) activate(selectionId);
    setSearchParams({}, { replace: true });
  }, [activate, activeId, searchParams, setSearchParams]);
};
