import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { BookmarkAdd, DynamicFeed, FolderShared, Undo } from '@mui/icons-material';
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Tooltip, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import DetailPageHeader from '~/components/Layout/DetailPageHeader';
import PageContainer from '~/components/Layout/PageContainer';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import {
  useCreateNextQuoteRevision,
  useCreateQuoteLot,
  useFetchQuoteProductInfos,
  useQuoteById,
  useQuoteDefaultExclusionIds,
  useQuoteDefaultLotById,
  useQuoteEditorOptions,
  useQuoteItems,
  useQuoteLotById,
  useQuoteProductInfos,
  useQuoteRevisionById,
  useReplaceQuoteItems,
  useSaveQuoteMarginSetting,
  useUpdateQuoteLot,
} from '~/proxies/aries-proxy/quotes';
import { useAddProductNote, useUpdateProductNote } from '~/proxies/aries-proxy/products';
import { SalesRole, useHasAnyRole, useIsAriesAdmin } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { Note } from '~/types/aries-proxy/notes';
import { Product } from '~/types/aries-proxy/products';
import {
  QuoteItemType,
  QuoteMarginCategory,
  QuoteMarginSetting,
  QuotePriceType,
  QuoteProductInfo,
} from '~/types/aries-proxy/quotes';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import CustomerDocumentsDrawer from '../components/CustomerDocumentsDrawer';
import MarginAnalysisDialog from '../components/MarginAnalysisDialog';
import useUnsavedChangesGuard from '../components/useUnsavedChangesGuard';
import { buildLotFromDefault, computeAbsorption, defaultLotProductCodes } from '../defaultLot';
import {
  applyBulkOperation,
  computeLotTotals,
  hourPriceByType,
  marginSettingOf,
  priceByType,
  QuoteBulkOperation,
} from '../quoteCalculations';
import BulkOperationDialog, { BulkTarget } from './components/BulkOperationDialog';
import LotConditionsCard, { LotRowMismatches } from './components/LotConditionsCard';
import LotFooterBar from './components/LotFooterBar';
import LotHeaderCard from './components/LotHeaderCard';
import LotPdfsCard from './components/LotPdfsCard';
import LotRowsTable, { LotRowActions } from './components/LotRowsTable';
import SaveDefaultLotDialog from './components/SaveDefaultLotDialog';
import QuoteStatusChip from '../components/QuoteStatusChip';
import {
  allMounted,
  duplicateRow,
  fromItem,
  fromLot,
  LotEditorState,
  lotEditorReducer,
  LotHeader,
  LotRow,
  newLotHeader,
  newNoteRow,
  newProductRow,
  newRowFromNote,
  parseNumber,
  replaceProduct,
  revisionConditions,
  snapshotOf,
  toItemRequest,
  toLotRequest,
  toRowAmounts,
} from './lotEditorState';

const EMPTY_STATE: LotEditorState = {
  header: {
    lotName: '',
    optional: false,
    system: null,
    subscriptionId: null,
    discount: '0',
    hourPrice: '0',
    hourCost: '0',
    vatRate: '22',
    priceType: 0,
    chargePercentage: '0',
    note: '',
    exclusionIds: [],
  },
  rows: [],
};

/** articolo_nota.descrizione of the extended description (Delphi TProductNote.NOTE_GENERAL). */
const PRODUCT_DESCRIPTION_NOTE = 'GENERALE';

/** Rows that conditions and bulk operations change: products and notes with amount, not locked. */
const isEditableAmountRow = (row: LotRow) => row.type !== QuoteItemType.Note && !row.locked;

/**
 * Lot editor (Delphi TFQuoteLotEditor): conditions, rows with live totals, row actions (⋮ or right click), drag and
 * drop, bulk operations and margin analysis. Everything is edited locally and saved at once: the lot, then all its
 * rows in order.
 */
const QuoteLotEditView = () => {
  const params = useParams<{ lotPosition?: string; quoteId?: string; revisionId?: string; year?: string }>();
  const year = Number(params.year);
  const quoteId = Number(params.quoteId);
  const revisionId = Number(params.revisionId);
  const lotPosition = Number(params.lotPosition ?? 0);
  const isNew = !params.lotPosition;
  const [searchParams] = useSearchParams();
  /** A new lot can start from a default one (?defaultLot=id): nothing is written until it is saved. */
  const defaultLotId = isNew ? Number(searchParams.get('defaultLot')) || 0 : 0;
  const navigate = useNavigate();
  const snackbar = useSnackbar();
  const modal = useModal();

  const quoteQuery = useQuoteById(year, quoteId);
  const revisionQuery = useQuoteRevisionById(year, quoteId, revisionId);
  const lotQuery = useQuoteLotById(year, quoteId, revisionId, isNew ? 0 : lotPosition);
  const itemsQuery = useQuoteItems(year, quoteId, revisionId, isNew ? 0 : lotPosition);
  const optionsQuery = useQuoteEditorOptions();
  const defaultExclusionsQuery = useQuoteDefaultExclusionIds(year, quoteId, isNew);
  const defaultLotQuery = useQuoteDefaultLotById(defaultLotId);
  const defaultLot = defaultLotId ? defaultLotQuery.data : undefined;
  const defaultLotCodes = useMemo(() => defaultLotProductCodes(defaultLot), [defaultLot]);
  const defaultLotInfosQuery = useQuoteProductInfos(defaultLotCodes);
  const fetchProductInfos = useFetchQuoteProductInfos();
  const createLot = useCreateQuoteLot();
  const updateLot = useUpdateQuoteLot();
  const replaceItems = useReplaceQuoteItems();
  const saveMarginSetting = useSaveQuoteMarginSetting();
  const createNextRevision = useCreateNextQuoteRevision();
  const addProductNote = useAddProductNote();
  const updateProductNote = useUpdateProductNote();
  const queryClient = useQueryClient();
  const { isAdmin } = useIsAriesAdmin();
  const { allowed: canEditCosts } = useHasAnyRole([SalesRole.Senior, SalesRole.Manager]);
  const { allowed: canEditSubscription } = useHasAnyRole([SalesRole.Manager]);

  const [history, dispatch] = useReducer(lotEditorReducer, { present: EMPTY_STATE, past: [] });
  const state = history.present;
  const [baseline, setBaseline] = useState<string | null>(null);
  const [nameError, setNameError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [documentsOpen, setDocumentsOpen] = useState(false);
  const [saveDefaultOpen, setSaveDefaultOpen] = useState(false);
  const [repricePending, setRepricePending] = useState(false);
  const initializedKey = useRef<string | null>(null);

  const quote = quoteQuery.data?.quotes.at(0);
  const revision = revisionQuery.data?.revisions.at(0);
  const lot = lotQuery.data?.lots.at(0);
  const options = optionsQuery.data;
  const locked = !!revision?.locked;
  const readOnly = locked || saving;

  const vatRates = useMemo(
    () => [...new Set((options?.vatTypes ?? []).map((vat) => vat.rate))].sort((a, b) => a - b),
    [options?.vatTypes],
  );
  const marginSettings = useMemo(() => options?.marginSettings ?? [], [options?.marginSettings]);
  const materialSetting = useMemo(
    () => marginSettingOf(marginSettings, QuoteMarginCategory.Material),
    [marginSettings],
  );
  const laborSetting = marginSettingOf(marginSettings, QuoteMarginCategory.Labor);

  /* ---------- Initialization ---------- */

  const dataKey = `${year}/${quoteId}/${revisionId}/${isNew ? `new-${defaultLotId}` : lotPosition}`;
  const defaultLotReady =
    !defaultLotId ||
    (defaultLotQuery.isSuccess &&
      (!defaultLotCodes.length || (defaultLotInfosQuery.isSuccess && !defaultLotInfosQuery.isPlaceholderData)));
  const ready =
    !!revision &&
    !!options &&
    (isNew ? defaultExclusionsQuery.isSuccess && defaultLotReady : !!lot && itemsQuery.isSuccess);

  /** The state to start from, and the saved one it is compared with: a lot from a default one is still to save. */
  const buildInitialState = useCallback((): { initial: LotEditorState; saved: LotEditorState } | null => {
    if (!revision || !options) return null;
    if (isNew) {
      const empty: LotEditorState = {
        header: newLotHeader(revision, options.vatTypes, defaultExclusionsQuery.data ?? []),
        rows: [],
      };
      if (!defaultLot) return { initial: empty, saved: empty };
      const infosByCode = new Map((defaultLotInfosQuery.data ?? []).map((info) => [info.productCode, info] as const));
      const initial = buildLotFromDefault(defaultLot, { header: empty.header, infos: infosByCode, materialSetting });
      return { initial, saved: empty };
    }
    if (!lot) return null;
    const initial = { header: fromLot(lot), rows: (itemsQuery.data?.items ?? []).map(fromItem) };
    return { initial, saved: initial };
  }, [
    revision,
    options,
    isNew,
    defaultExclusionsQuery.data,
    defaultLot,
    defaultLotInfosQuery.data,
    materialSetting,
    lot,
    itemsQuery.data,
  ]);

  const resetTo = useCallback((initial: LotEditorState, saved: LotEditorState = initial) => {
    dispatch({ type: 'reset', state: initial });
    setBaseline(snapshotOf(saved));
    setRepricePending(false);
    setNameError(false);
  }, []);

  useEffect(() => {
    if (!ready || initializedKey.current === dataKey) return;
    const start = buildInitialState();
    if (!start) return;
    initializedKey.current = dataKey;
    resetTo(start.initial, start.saved);
  }, [ready, dataKey, buildInitialState, resetTo]);

  const snapshot = useMemo(() => snapshotOf(state), [state]);
  const dirty = baseline !== null && snapshot !== baseline;
  const guard = useUnsavedChangesGuard(dirty && !locked);

  /* ---------- Product infos (list price and date shown in the rows) ---------- */

  const productCodes = useMemo(
    () => state.rows.filter((row) => row.type === QuoteItemType.Product).map((row) => row.articleId),
    [state.rows],
  );
  const productInfosQuery = useQuoteProductInfos(productCodes);
  const infos = useMemo(
    () => new Map((productInfosQuery.data ?? []).map((info) => [info.productCode, info] as const)),
    [productInfosQuery.data],
  );

  const totals = useMemo(() => computeLotTotals(state.rows.map(toRowAmounts)), [state.rows]);
  const infosRef = useRef(infos);
  infosRef.current = infos;
  const absorption = useMemo(() => computeAbsorption(state.rows, infos), [state.rows, infos]);

  /* ---------- Row actions ---------- */

  const stateRef = useRef(state);
  stateRef.current = state;

  const priceContext = useCallback(
    (header: LotHeader) => ({
      priceType: header.priceType,
      chargePercentage: parseNumber(header.chargePercentage),
      materialSetting,
    }),
    [materialSetting],
  );

  const readProductInfo = useCallback(
    async (code: string): Promise<QuoteProductInfo | null> => {
      try {
        const [info] = await fetchProductInfos([code]);
        if (!info) {
          snackbar.error(`Articolo ${code} non trovato.`);
          return null;
        }
        return info;
      } catch (error) {
        snackbar.error(getApiErrorMessage(error, `Non è stato possibile leggere l'articolo ${code}.`));
        return null;
      }
    },
    [fetchProductInfos, snackbar],
  );

  /** New rows take the lot conditions and the state of the "Manodopera" header checkbox. */
  const rowContext = useCallback(() => {
    const current = stateRef.current;
    return { header: current.header, mounted: allMounted(current.rows) };
  }, []);

  const actions = useMemo<LotRowActions>(
    () => ({
      change: (key, patch) => dispatch({ type: 'updateRow', key, patch }),
      insertProduct: async (index, product: Product) => {
        const info = await readProductInfo(product.productCode);
        if (!info) return false;
        const context = rowContext();
        const price = priceByType(priceContext(context.header), info.internalCost, info.internalPrice);
        dispatch({ type: 'insertRows', index, rows: [newProductRow(context, info, price)] });
        return true;
      },
      replaceProduct: async (key, product: Product) => {
        const row = stateRef.current.rows.find((item) => item.key === key);
        const info = await readProductInfo(product.productCode);
        if (!row || !info) return false;
        const context = rowContext();
        const price = priceByType(priceContext(context.header), info.internalCost, info.internalPrice);
        dispatch({ type: 'replaceRow', key, row: replaceProduct(row, context, info, price) });
        return true;
      },
      insertNote: (index, withAmount, patch) => {
        const row = { ...newNoteRow(rowContext(), withAmount), ...patch };
        dispatch({ type: 'insertRows', index, rows: [row] });
        return row.key;
      },
      insertStandardNote: (index, note: Note) => {
        const row = newRowFromNote(rowContext(), note);
        dispatch({ type: 'insertRows', index, rows: [row] });
        return row.key;
      },
      reloadPrice: (key) => {
        const row = stateRef.current.rows.find((item) => item.key === key);
        if (!row) return;
        void readProductInfo(row.articleId).then((info) => {
          if (!info) return;
          const current = stateRef.current.rows.find((item) => item.key === key);
          if (!current) return;
          const price = priceByType(priceContext(stateRef.current.header), info.internalCost, info.internalPrice);
          dispatch({
            type: 'replaceRow',
            key,
            row: { ...current, cost: String(info.internalCost), price: String(price) },
          });
          snackbar.success(`${row.articleId}: costo e prezzo ricaricati dai listini`);
        });
      },
      duplicate: (key) => {
        const rows = stateRef.current.rows;
        const index = rows.findIndex((item) => item.key === key);
        if (index < 0) return;
        const row = rows[index];
        if (row) dispatch({ type: 'insertRows', index: index + 1, rows: [duplicateRow(row)] });
      },
      remove: (key) => {
        const index = stateRef.current.rows.findIndex((item) => item.key === key);
        if (index < 0) return;
        dispatch({ type: 'removeRows', keys: [key] });
        snackbar.info(
          ({ closeToast }) => (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <span>Riga {index + 1} eliminata</span>
              <Button
                size="small"
                onClick={() => {
                  dispatch({ type: 'undo' });
                  closeToast();
                }}
              >
                Annulla
              </Button>
            </Stack>
          ),
          { autoClose: 6000 },
        );
      },
      saveProductDescription: async (productCode, rtf) => {
        const data = { description: PRODUCT_DESCRIPTION_NOTE, note: rtf };
        const hasNote = !!infosRef.current.get(productCode)?.extendedDescription;
        const update = () =>
          updateProductNote.mutateAsync({ productCode, description: PRODUCT_DESCRIPTION_NOTE, data });
        const add = () => addProductNote.mutateAsync({ productCode, data });
        try {
          // An empty note is not reported by the product infos: if adding fails, the note is there, so update it.
          await (hasNote ? update() : add().catch(update));
          await queryClient.invalidateQueries({ queryKey: ['QuoteProductInfos'] });
          snackbar.success(`Descrizione estesa dell'articolo ${productCode} aggiornata`);
          return true;
        } catch (error) {
          snackbar.error(getApiErrorMessage(error, `Non è stato possibile aggiornare l'articolo ${productCode}.`));
          return false;
        }
      },
      move: (from, to) => dispatch({ type: 'moveRow', from, to }),
      setAllMounted: (mounted) =>
        dispatch({
          type: 'mapRows',
          map: (row) => (row.type === QuoteItemType.Note ? row : { ...row, mounted }),
        }),
    }),
    [priceContext, readProductInfo, rowContext, snackbar, addProductNote, updateProductNote, queryClient],
  );

  /* ---------- Conditions applied to existing rows ---------- */

  const mismatches = useMemo<LotRowMismatches>(() => {
    const header = state.header;
    const editable = state.rows.filter(isEditableAmountRow);
    return {
      hourPrice: editable.filter((row) => parseNumber(row.hourPrice) !== parseNumber(header.hourPrice)).length,
      hourCost: editable.filter((row) => parseNumber(row.hourCost) !== parseNumber(header.hourCost)).length,
      discount: editable.filter((row) => parseNumber(row.rowDiscount) !== parseNumber(header.discount)).length,
      products: editable.filter((row) => row.type === QuoteItemType.Product).length,
    };
  }, [state]);

  const applyToRows = (patch: Partial<LotRow>, message: string) => {
    dispatch({ type: 'mapRows', map: (row) => (isEditableAmountRow(row) ? { ...row, ...patch } : row) });
    snackbar.success(message);
  };

  /** Prices of every product by the lot's price type (Delphi does it when the type changes). */
  const reprice = async () => {
    const current = stateRef.current;
    const header = current.header;
    const products = current.rows.filter((row) => row.type === QuoteItemType.Product && !row.locked);
    let listPrices = new Map<string, number>();
    if (header.priceType === QuotePriceType.PriceList) {
      try {
        const read = await fetchProductInfos(products.map((row) => row.articleId));
        listPrices = new Map(read.map((info) => [info.productCode, info.internalPrice] as const));
      } catch (error) {
        snackbar.error(getApiErrorMessage(error, 'Non è stato possibile leggere i listini.'));
        return;
      }
    }
    const missing = products.filter(
      (row) => header.priceType === QuotePriceType.PriceList && !listPrices.has(row.articleId),
    ).length;
    const context = priceContext(header);
    const subscription = options?.subscriptions.find((item) => item.id === header.subscriptionId);
    const nextHourPrice = hourPriceByType(
      header.priceType,
      parseNumber(header.hourCost),
      subscription?.hourPrice ?? 0,
      laborSetting,
      parseNumber(header.chargePercentage),
    );
    const hourPriceChanged = nextHourPrice > 0 && nextHourPrice !== parseNumber(header.hourPrice);

    dispatch({
      type: 'mapRows',
      header: hourPriceChanged ? { hourPrice: String(nextHourPrice) } : undefined,
      map: (row) => {
        if (row.type !== QuoteItemType.Product || row.locked) return row;
        const listPrice = listPrices.get(row.articleId);
        if (header.priceType === QuotePriceType.PriceList && listPrice === undefined) return row;
        return { ...row, price: String(priceByType(context, parseNumber(row.cost), listPrice ?? 0)) };
      },
    });
    setRepricePending(false);
    snackbar.success(
      [
        `Prezzi di ${products.length - missing} articoli ricalcolati`,
        hourPriceChanged ? `prezzo orario ${nextHourPrice} €/h (applicalo alle righe se serve)` : null,
        missing ? `${missing} articoli senza prezzo a listino, lasciati invariati` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  };

  const setHeader = (patch: Partial<LotHeader>) => {
    if (patch.lotName?.trim()) setNameError(false);
    if (
      (patch.priceType !== undefined && patch.priceType !== state.header.priceType) ||
      (patch.chargePercentage !== undefined && patch.chargePercentage !== state.header.chargePercentage)
    )
      setRepricePending(true);
    dispatch({ type: 'setHeader', patch });
  };

  const restoreDefaults = () => {
    if (!revision || !options) return;
    const defaults = revisionConditions(revision, options.vatTypes);
    if (defaults.priceType !== state.header.priceType || defaults.chargePercentage !== state.header.chargePercentage)
      setRepricePending(true);
    dispatch({ type: 'mapRows', header: defaults, map: (row) => row });
    snackbar.info('Condizioni riprese dalla revisione: applicale alle righe con i pulsanti sotto i campi.');
  };

  const applyBulk = (target: BulkTarget, operation: QuoteBulkOperation, operand: number) => {
    const changed = stateRef.current.rows.filter(isEditableAmountRow).length;
    dispatch({
      type: 'mapRows',
      map: (row) =>
        isEditableAmountRow(row)
          ? { ...row, [target]: String(applyBulkOperation(parseNumber(row[target]), operation, operand)) }
          : row,
    });
    setBulkOpen(false);
    snackbar.success(`${target === 'price' ? 'Prezzi' : 'Quantità'} aggiornati su ${changed} righe`);
  };

  /* ---------- Save ---------- */

  const save = async () => {
    if (readOnly) return;
    const current = stateRef.current;
    if (!current.header.lotName.trim()) {
      setNameError(true);
      snackbar.error('Indica il nome del lotto.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const missingCode = current.rows.findIndex((row) => row.type === QuoteItemType.Product && !row.articleId.trim());
    if (missingCode >= 0) {
      snackbar.error(`Manca il codice articolo alla riga ${missingCode + 1}.`);
      return;
    }

    setSaving(true);
    try {
      let position = lotPosition;
      const lotRequest = toLotRequest(current.header);
      if (isNew) {
        const created = await createLot.mutateAsync({ year, id: quoteId, revisionId, data: lotRequest });
        position = created.lots.at(0)?.position ?? 0;
        if (!position) throw new Error('Lotto non creato');
      } else {
        await updateLot.mutateAsync({ year, id: quoteId, revisionId, position, data: lotRequest });
      }
      const saved = await replaceItems.mutateAsync({
        year,
        id: quoteId,
        revisionId,
        position,
        data: { items: current.rows.map(toItemRequest) },
      });

      // Keep the client rows (keys, open details); take the insert data the server gave to new rows.
      const savedState: LotEditorState = {
        header: current.header,
        rows: current.rows.map((row, index) => {
          const item = saved.items[index];
          return {
            ...row,
            insertedAt: row.insertedAt ?? (typeof item?.insertedAt === 'number' ? item.insertedAt : null),
            insertedByUser: row.insertedByUser ?? item?.insertedByUser ?? null,
          };
        }),
      };
      resetTo(savedState);
      snackbar.success(isNew ? 'Lotto creato' : 'Lotto salvato');

      if (isNew) {
        initializedKey.current = `${year}/${quoteId}/${revisionId}/${position}`;
        guard.allowNextNavigation();
        navigate(
          RouteConfig.QuoteLotEdit.buildLink({
            year: String(year),
            quoteId: String(quoteId),
            revisionId: String(revisionId),
            lotPosition: String(position),
          }),
          { replace: true },
        );
      }
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare il lotto.'));
    } finally {
      setSaving(false);
    }
  };

  const saveRef = useRef(save);
  saveRef.current = save;

  // Ctrl+S saves, Ctrl+Z (outside text fields) undoes the last change to the rows.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === 's') {
        event.preventDefault();
        void saveRef.current();
      } else if (key === 'z' && !event.shiftKey) {
        const target = event.target as HTMLElement | null;
        if (target?.closest('input, textarea, [contenteditable="true"]')) return;
        event.preventDefault();
        dispatch({ type: 'undo' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const discard = async () => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Annulla modifiche',
        text: 'Il lotto torna come era all’ultimo salvataggio. Continuare?',
      },
    });
    if (answer.action !== 'YES') return;
    const start = buildInitialState();
    if (start) resetTo(start.initial, start.saved);
  };

  const saveMarginSettings = async (settings: QuoteMarginSetting[]) => {
    try {
      for (const { categoryId, ...data } of settings) {
        await saveMarginSetting.mutateAsync({ categoryId, data });
      }
      snackbar.success('Parametri salvati: valgono per i prossimi preventivi');
      if (stateRef.current.header.priceType === QuotePriceType.Formula) {
        setRepricePending(true);
        snackbar.info('Il lotto usa i prezzi da formula: usa «Ricalcola prezzi» per applicare i nuovi parametri.');
      }
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare i parametri.'));
    }
  };

  const newRevision = async () => {
    try {
      const created = await createNextRevision.mutateAsync({ year, id: quoteId });
      const next = created.revisions.at(0);
      snackbar.success('Nuova revisione creata');
      if (next)
        navigate(
          RouteConfig.QuoteRevisionEdit.buildLink({
            year: String(year),
            quoteId: String(quoteId),
            revisionId: String(next.id),
          }),
        );
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare la revisione.'));
    }
  };

  /* ---------- Render ---------- */

  const backTo = RouteConfig.QuoteRevisionEdit.buildLink({
    year: String(year),
    quoteId: String(quoteId),
    revisionId: String(revisionId),
  });

  if (
    revisionQuery.isError ||
    optionsQuery.isError ||
    lotQuery.isError ||
    itemsQuery.isError ||
    defaultExclusionsQuery.isError ||
    defaultLotQuery.isError ||
    (baseline === null && defaultLotInfosQuery.isError)
  ) {
    return (
      <PageContainer>
        <Alert severity="error">Non è stato possibile caricare il lotto.</Alert>
      </PageContainer>
    );
  }

  if (!ready || baseline === null) {
    return (
      <PageContainer>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </PageContainer>
    );
  }

  const title = isNew
    ? 'Nuovo lotto'
    : `Lotto ${lotPosition}${state.header.lotName.trim() ? ` · ${state.header.lotName.trim()}` : ''}`;

  return (
    <PageContainer>
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Stack spacing={2}>
          <DetailPageHeader
            backTo={backTo}
            backAriaLabel="Torna alla revisione"
            title={title}
            badges={
              <>
                <Chip size="small" label={`Preventivo ${quoteId}/${year} · rev. ${revisionId}`} />
                {quote?.status ? <QuoteStatusChip status={quote.status} /> : null}
                {locked ? <Chip size="small" color="warning" label="Sola lettura" /> : null}
                {dirty ? <Chip size="small" color="info" variant="outlined" label="Modifiche non salvate" /> : null}
              </>
            }
            actions={
              <>
                <Button
                  startIcon={<FolderShared />}
                  disabled={!revision.customerId}
                  onClick={() => setDocumentsOpen(true)}
                >
                  Documenti cliente
                </Button>
                <Tooltip title="Riusa righe ed esclusioni di questo lotto nei prossimi preventivi">
                  <span>
                    <Button
                      startIcon={<BookmarkAdd />}
                      disabled={state.rows.length === 0}
                      onClick={() => setSaveDefaultOpen(true)}
                    >
                      Salva come predefinito
                    </Button>
                  </span>
                </Tooltip>
              </>
            }
          />

          {defaultLotId && isNew ? (
            defaultLot ? (
              <Alert severity="info">
                Dal lotto predefinito «{defaultLot.name}», con i prezzi di oggi e le condizioni della revisione.
                Controlla le righe e salva.
              </Alert>
            ) : (
              <Alert severity="warning">Il lotto predefinito non esiste più: il lotto parte vuoto.</Alert>
            )
          ) : null}

          {locked ? (
            <Alert
              severity="warning"
              action={
                <Button color="inherit" size="small" onClick={newRevision} disabled={createNextRevision.isPending}>
                  Crea nuova revisione
                </Button>
              }
            >
              La revisione non è modificabile: esiste una revisione successiva o una commessa collegata.
            </Alert>
          ) : null}

          <LotHeaderCard
            header={state.header}
            customerId={revision.customerId}
            exclusions={options.exclusions}
            readOnly={readOnly}
            nameError={nameError}
            onChange={setHeader}
          />

          <LotConditionsCard
            header={state.header}
            readOnly={readOnly}
            vatRates={vatRates}
            subscriptions={options.subscriptions}
            canEditCosts={canEditCosts}
            canEditSubscription={canEditSubscription}
            minimumHourCost={revision.hourCost}
            mismatches={mismatches}
            repricePending={repricePending}
            onChange={setHeader}
            onApplyHourPrice={() =>
              applyToRows({ hourPrice: state.header.hourPrice }, 'Prezzo orario applicato alle righe')
            }
            onApplyHourCost={() =>
              applyToRows({ hourCost: state.header.hourCost }, 'Costo orario applicato alle righe')
            }
            onApplyDiscount={() => applyToRows({ rowDiscount: state.header.discount }, 'Sconto applicato alle righe')}
            onReprice={() => void reprice()}
            onRestoreDefaults={restoreDefaults}
          />

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5, flexWrap: 'wrap', rowGap: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
                Righe{' '}
                <Typography component="span" color="text.secondary">
                  ({state.rows.length})
                </Typography>
              </Typography>
              {readOnly ? null : (
                <>
                  <Tooltip title="Annulla l'ultima operazione sulle righe: inserimento, eliminazione, spostamento, operazioni su tutte le righe (Ctrl+Z)">
                    <span>
                      <Button
                        size="small"
                        startIcon={<Undo />}
                        disabled={history.past.length === 0}
                        onClick={() => dispatch({ type: 'undo' })}
                      >
                        Annulla ultima operazione
                      </Button>
                    </span>
                  </Tooltip>
                  <Button
                    size="small"
                    startIcon={<DynamicFeed />}
                    disabled={state.rows.length === 0}
                    onClick={() => setBulkOpen(true)}
                  >
                    Operazioni su tutte le righe
                  </Button>
                </>
              )}
            </Stack>
            <LotRowsTable rows={state.rows} infos={infos} readOnly={readOnly} actions={actions} />
          </Paper>

          <LotPdfsCard
            year={year}
            quoteId={quoteId}
            revisionId={revisionId}
            lotPosition={isNew ? 0 : lotPosition}
            readOnly={locked}
          />

          <LotFooterBar
            totals={totals}
            absorption={absorption}
            dirty={dirty}
            saving={saving}
            readOnly={locked}
            onOpenAnalysis={() => setAnalysisOpen(true)}
            onDiscard={() => void discard()}
          />
        </Stack>
      </Box>

      <MarginAnalysisDialog
        open={analysisOpen}
        onClose={() => setAnalysisOpen(false)}
        totals={totals}
        settings={marginSettings}
        canSaveSettings={isAdmin}
        onSaveSettings={saveMarginSettings}
        subtitle={`${title} · preventivo ${quoteId}/${year} rev. ${revisionId}`}
      />
      <BulkOperationDialog
        open={bulkOpen}
        affectedRows={state.rows.filter(isEditableAmountRow).length}
        onApply={applyBulk}
        onClose={() => setBulkOpen(false)}
      />
      {saveDefaultOpen ? <SaveDefaultLotDialog state={state} onClose={() => setSaveDefaultOpen(false)} /> : null}
      <CustomerDocumentsDrawer
        open={documentsOpen}
        customerId={revision.customerId ?? 0}
        onClose={() => setDocumentsOpen(false)}
      />
    </PageContainer>
  );
};

export default QuoteLotEditView;
