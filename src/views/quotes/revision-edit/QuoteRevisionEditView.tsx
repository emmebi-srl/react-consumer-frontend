import { useEffect, useMemo, useState } from 'react';
import { FolderShared } from '@mui/icons-material';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Link,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { useDebounce } from 'use-debounce';
import RichTextField from '~/components/Inputs/RichTextField';
import DetailPageHeader from '~/components/Layout/DetailPageHeader';
import FormSaveBar from '~/components/Layout/FormSaveBar';
import PageContainer from '~/components/Layout/PageContainer';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useCustomerById, useCustomersSearch } from '~/proxies/aries-proxy/customers';
import { useEmployees } from '~/proxies/aries-proxy/employees';
import {
  useCreateNextQuoteRevision,
  useCreateQuoteLot,
  useDeleteQuoteLot,
  useFetchQuoteDefaultLot,
  useFetchQuoteProductInfos,
  useQuoteById,
  useQuoteEditorOptions,
  useQuoteRevisionById,
  useQuoteRevisionDefaultSystems,
  useQuoteStatuses,
  useQuoteTypes,
  useReplaceQuoteItems,
  useSaveQuoteMarginSetting,
  useSaveQuoteRevisionDefaultSystems,
  useUpdateQuote,
  useUpdateQuoteLot,
  useUpdateQuoteRevision,
} from '~/proxies/aries-proxy/quotes';
import { SalesRole, useHasAnyRole, useIsAriesAdmin } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import {
  QuoteDefaultLot,
  QuoteItemType,
  QuoteLot,
  QuoteMarginCategory,
  QuoteMarginSetting,
  QuotePriceType,
  QuoteRevision,
} from '~/types/aries-proxy/quotes';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import CustomerDocumentsDrawer from '../components/CustomerDocumentsDrawer';
import DecimalField from '../components/DecimalField';
import MarginAnalysisDialog from '../components/MarginAnalysisDialog';
import { formatEuro } from '../components/quoteFormat';
import useUnsavedChangesGuard from '../components/useUnsavedChangesGuard';
import { buildLotFromDefault, composeSubject, defaultLotProductCodes } from '../defaultLot';
import { fromItem, newLotHeader, parseNumber, toItemRequest, toLotRequest } from '../lot-edit/lotEditorState';
import { marginSettingOf, QuoteLotTotals, sumLotTotals } from '../quoteCalculations';
import DefaultLotPickerDialog from './components/DefaultLotPickerDialog';
import QuoteFilesCard from './components/QuoteFilesCard';
import RevisionLotsCard from './components/RevisionLotsCard';
import { RevisionFormValues, toQuoteUpdate, toRevisionFormValues, toRevisionUpdate } from './revisionFormValues';
import QuoteStatusChip from '../components/QuoteStatusChip';

const QUOTE_INCLUDES = 'status,revisions,revisions.customer,revisions.lots,revisions.lots.items';

const PRICE_TYPES = [
  { value: QuotePriceType.PriceList, label: 'Listino' },
  { value: QuotePriceType.CostMarkUp, label: 'Ricarico sul costo' },
  { value: QuotePriceType.Formula, label: 'Da formula' },
];

const sectionTitle = (title: string, subtitle?: string) => (
  <Box sx={{ mb: 2 }}>
    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
      {title}
    </Typography>
    {subtitle ? (
      <Typography variant="caption" color="text.secondary">
        {subtitle}
      </Typography>
    ) : null}
  </Box>
);

const grid = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' },
  alignItems: 'start',
} as const;

/**
 * Revision editor (Delphi TFQuoteEditor): customer, quote data, people, conditions, document text and the lots with
 * their totals. Quote fields (status, type, agent…) and revision fields are saved together.
 */
const QuoteRevisionEditView = () => {
  const params = useParams<{ quoteId?: string; revisionId?: string; year?: string }>();
  const year = Number(params.year);
  const quoteId = Number(params.quoteId);
  const revisionId = Number(params.revisionId);
  const navigate = useNavigate();
  const modal = useModal();
  const snackbar = useSnackbar();

  const quoteQuery = useQuoteById(year, quoteId, { includes: QUOTE_INCLUDES });
  const revisionQuery = useQuoteRevisionById(year, quoteId, revisionId);
  const defaultSystemsQuery = useQuoteRevisionDefaultSystems(year, quoteId, revisionId);
  const optionsQuery = useQuoteEditorOptions();
  const statusesQuery = useQuoteStatuses();
  const typesQuery = useQuoteTypes();
  const employeesQuery = useEmployees();
  const updateQuote = useUpdateQuote();
  const updateRevision = useUpdateQuoteRevision();
  const updateLot = useUpdateQuoteLot();
  const replaceItems = useReplaceQuoteItems();
  const createLot = useCreateQuoteLot();
  const saveDefaultSystems = useSaveQuoteRevisionDefaultSystems();
  const fetchDefaultLot = useFetchQuoteDefaultLot();
  const fetchProductInfos = useFetchQuoteProductInfos();
  const deleteLot = useDeleteQuoteLot();
  const createNextRevision = useCreateNextQuoteRevision();
  const saveMarginSetting = useSaveQuoteMarginSetting();
  const { isAdmin } = useIsAriesAdmin();
  const { allowed: canEditCosts } = useHasAnyRole([SalesRole.Senior, SalesRole.Manager]);
  const { allowed: canEditSubscription } = useHasAnyRole([SalesRole.Manager]);

  const quote = quoteQuery.data?.quotes.at(0);
  const revision = revisionQuery.data?.revisions.at(0);
  const quoteRevision = quote?.revisions?.find((item) => item.id === revisionId);
  const lots = useMemo(
    () => [...(quoteRevision?.lots ?? [])].sort((a, b) => a.position - b.position),
    [quoteRevision?.lots],
  );
  const options = optionsQuery.data;
  const locked = !!revision?.locked;

  const form = useForm<RevisionFormValues>();
  const { control, formState, reset, handleSubmit, setValue, getValues } = form;
  const [initializedFor, setInitializedFor] = useState<string | null>(null);
  const [analysisTotals, setAnalysisTotals] = useState<QuoteLotTotals | null>(null);
  const [saving, setSaving] = useState(false);
  const [documentsOpen, setDocumentsOpen] = useState(false);
  const [defaultLotsOpen, setDefaultLotsOpen] = useState(false);
  const savedSystemIds = defaultSystemsQuery.data;

  const dataKey = `${year}/${quoteId}/${revisionId}`;
  useEffect(() => {
    if (!quote || !revision || !savedSystemIds || initializedFor === dataKey) return;
    reset(toRevisionFormValues(quote, revision, savedSystemIds, quoteRevision?.customer?.companyName));
    setInitializedFor(dataKey);
  }, [quote, revision, quoteRevision, savedSystemIds, initializedFor, dataKey, reset]);

  const dirty = formState.isDirty;
  const guard = useUnsavedChangesGuard(dirty && !locked);
  const disabled = locked || saving;

  /* ---------- Customer and destination ---------- */

  const customer = useWatch({ control, name: 'customer' });
  const markUpType = useWatch({ control, name: 'markUpType' });
  const hourPrice = useWatch({ control, name: 'hourPrice' });
  const hourCost = useWatch({ control, name: 'hourCost' });
  const [customerText, setCustomerText] = useState('');
  const [customerSearch] = useDebounce(customerText, 300);
  const customersQuery = useCustomersSearch({ search: customerSearch || undefined, pageSize: 20 });
  const customerOptions = useMemo(
    () =>
      (customersQuery.data?.pages.flatMap((page) => page.customers) ?? []).map((item) => ({
        id: item.id,
        name: item.companyName,
      })),
    [customersQuery.data],
  );
  const customerDetailQuery = useCustomerById(customer?.id ?? 0, { includes: 'destinations' });
  const loadedCustomer = customerDetailQuery.data?.customers.at(0);
  // While a new customer loads, the query can still hold the previous one.
  const customerDetail = customer && loadedCustomer?.id === customer.id ? loadedCustomer : undefined;
  const destinations = useMemo(() => customerDetail?.destinations ?? [], [customerDetail]);

  // A new customer proposes its main destination and its "cortese attenzione", like Delphi.
  useEffect(() => {
    if (!customerDetail) return;
    const current = getValues('destinationId');
    if (current !== '' && destinations.some((destination) => destination.destinationId === current)) return;
    const main = destinations.find((destination) => destination.mainDestination) ?? destinations[0];
    setValue('destinationId', main?.destinationId ?? '', { shouldDirty: true });
    if (!getValues('courtesy').trim() && customerDetail.attentionTo)
      setValue('courtesy', customerDetail.attentionTo, { shouldDirty: true });
  }, [customerDetail, destinations, getValues, setValue]);

  /* ---------- Default systems and subject ---------- */

  const quoteTypeId = useWatch({ control, name: 'quoteTypeId' });
  const defaultSystemIds = useWatch({ control, name: 'defaultSystemIds' }) as number[] | undefined;
  const subject = useWatch({ control, name: 'subject' });

  const subjectFor = (typeId: number | '', systemIds: number[]) =>
    composeSubject(
      options?.interventionTypes.find((type) => type.id === typeId)?.description,
      (options?.defaultSystems ?? []).filter((system) => systemIds.includes(system.id)).map((system) => system.name),
    );
  const proposedSubject = defaultSystemIds?.length ? subjectFor(quoteTypeId, defaultSystemIds) : '';

  /** The subject follows type and systems as in Delphi, but a text written by hand is left alone. */
  const changeSubjectSource = (patch: { quoteTypeId?: number; defaultSystemIds?: number[] }) => {
    const before = getValues();
    const current = before.subject.trim();
    const followsProposal = !current || current === subjectFor(before.quoteTypeId, before.defaultSystemIds);
    if (patch.quoteTypeId !== undefined) setValue('quoteTypeId', patch.quoteTypeId, { shouldDirty: true });
    if (patch.defaultSystemIds) setValue('defaultSystemIds', patch.defaultSystemIds, { shouldDirty: true });
    const after = getValues();
    if (followsProposal && after.defaultSystemIds.length)
      setValue('subject', subjectFor(after.quoteTypeId, after.defaultSystemIds), { shouldDirty: true });
  };

  /* ---------- Save ---------- */

  /** Default lots of the systems just checked, for the quote type: Delphi offers them with the new revision. */
  const proposeDefaultLots = async (
    before: RevisionFormValues,
    after: RevisionFormValues,
    savedRevision: QuoteRevision,
  ) => {
    if (!options) return;
    const added = options.defaultSystems.filter(
      (system) => after.defaultSystemIds.includes(system.id) && !before.defaultSystemIds.includes(system.id),
    );
    if (!added.length) return;
    const lotIdOf = (systemId: number) =>
      options.defaultSystemLots.find((item) => item.systemId === systemId && item.quoteTypeId === after.quoteTypeId)
        ?.lotId;
    const found = await Promise.all(
      [...new Set(added.flatMap((system) => lotIdOf(system.id) ?? []))].map((id) => fetchDefaultLot(id)),
    );
    const defaults = found.filter((lot): lot is QuoteDefaultLot => lot !== null);
    if (!defaults.length) return;
    const missing = added.filter((system) => !defaults.some((lot) => lot.id === lotIdOf(system.id)));
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Lotti predefiniti',
        text: `Aggiungere alla revisione ${defaults.map((lot) => `«${lot.name}» (${lot.rowCount} righe)`).join(', ')}?`,
        ...(missing.length
          ? {
              alertText: `Senza lotto predefinito per questo tipo: ${missing.map((system) => system.name).join(', ')}.`,
              alertSeverity: 'info' as const,
            }
          : {}),
      },
    });
    if (answer.action !== 'YES') return;

    const codes = defaults.flatMap(defaultLotProductCodes);
    const infos = new Map(
      (codes.length ? await fetchProductInfos(codes) : []).map((info) => [info.productCode, info] as const),
    );
    for (const lot of defaults) {
      const built = buildLotFromDefault(lot, {
        header: newLotHeader(savedRevision, options.vatTypes, []),
        infos,
        materialSetting: marginSettingOf(options.marginSettings, QuoteMarginCategory.Material),
      });
      const { exclusionIds, ...data } = toLotRequest(built.header);
      const created = await createLot.mutateAsync({
        year,
        id: quoteId,
        revisionId,
        // Without its own exclusions, the server sets the ones of the quote type.
        data: exclusionIds?.length ? { ...data, exclusionIds } : data,
      });
      const position = created.lots.at(0)?.position;
      if (!position) throw new Error('Lotto non creato');
      await replaceItems.mutateAsync({
        year,
        id: quoteId,
        revisionId,
        position,
        data: { items: built.rows.map(toItemRequest) },
      });
    }
    snackbar.success(defaults.length === 1 ? 'Lotto predefinito aggiunto' : `${defaults.length} lotti aggiunti`);
  };

  /** After a save: VAT and discount can be carried to the lots, as Delphi asks. */
  const propagateToLots = async (before: RevisionFormValues, after: RevisionFormValues) => {
    if (!lots.length || !options) return;
    if (after.vatId !== '' && after.vatId !== before.vatId) {
      const rate = options.vatTypes.find((vat) => vat.id === after.vatId)?.rate;
      if (rate !== undefined) {
        const answer = await modal.showModal({
          component: ConfirmationModal,
          props: {
            title: 'IVA dei lotti',
            text: `Impostare l'IVA al ${rate}% anche sui ${lots.length} lotti della revisione?`,
          },
        });
        if (answer.action === 'YES') {
          for (const lot of lots) {
            await updateLot.mutateAsync({
              year,
              id: quoteId,
              revisionId,
              position: lot.position,
              data: { vatId: rate },
            });
          }
          snackbar.success('IVA aggiornata sui lotti');
        }
      }
    }
    const discount = parseNumber(after.discountPercent);
    if (discount !== parseNumber(before.discountPercent)) {
      const answer = await modal.showModal({
        component: ConfirmationModal,
        props: {
          title: 'Sconto su tutto il preventivo',
          text: `Applicare lo sconto del ${discount}% a tutti i lotti e alle loro righe?`,
          alertText: 'Le righe bloccate e le note restano invariate.',
          alertSeverity: 'info',
        },
      });
      if (answer.action === 'YES') {
        for (const lot of lots) {
          await updateLot.mutateAsync({ year, id: quoteId, revisionId, position: lot.position, data: { discount } });
          const rows = (lot.items ?? []).map(fromItem);
          if (!rows.some((row) => row.type !== QuoteItemType.Note && !row.locked)) continue;
          await replaceItems.mutateAsync({
            year,
            id: quoteId,
            revisionId,
            position: lot.position,
            data: {
              items: rows.map((row) =>
                toItemRequest(
                  row.type !== QuoteItemType.Note && !row.locked ? { ...row, rowDiscount: String(discount) } : row,
                ),
              ),
            },
          });
        }
        snackbar.success('Sconto applicato a lotti e righe');
      }
    }
  };

  const save = async (values: RevisionFormValues) => {
    if (!quote || !revision || locked) return false;
    if (!values.customer) {
      snackbar.error('Indica il cliente.');
      return false;
    }
    if (values.destinationId === '') {
      snackbar.error('Indica la destinazione del cliente.');
      return false;
    }
    const before = toRevisionFormValues(quote, revision, savedSystemIds ?? []);
    setSaving(true);
    try {
      await updateQuote.mutateAsync({ year, id: quoteId, data: toQuoteUpdate(values) });
      const saved = await updateRevision.mutateAsync({
        year,
        id: quoteId,
        revisionId,
        data: toRevisionUpdate(values, revision),
      });
      if (String(before.defaultSystemIds) !== String(values.defaultSystemIds))
        await saveDefaultSystems.mutateAsync({ year, id: quoteId, revisionId, systemIds: values.defaultSystemIds });
      reset(values);
      snackbar.success('Revisione salvata');
      // The revision is saved: an error from here on is about the lots.
      try {
        await propagateToLots(before, values);
        await proposeDefaultLots(before, values, saved.revisions.at(0) ?? revision);
      } catch (error) {
        snackbar.error(getApiErrorMessage(error, 'Revisione salvata, ma non è stato possibile aggiornare i lotti.'));
      }
      return true;
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare la revisione.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const submit = handleSubmit(async (values) => {
    await save(values);
  });

  /** Lots read the conditions of the saved revision: with unsaved changes, offer to save first. */
  const goToLot = async (target: string) => {
    if (dirty) {
      const answer = await modal.showModal({
        component: ConfirmationModal,
        props: {
          title: 'Modifiche non salvate',
          text: 'Salvare la revisione prima di passare al lotto? I nuovi lotti prendono le condizioni salvate.',
        },
      });
      if (answer.action !== 'YES') return;
      const saved = await save(getValues());
      if (!saved) return;
      guard.allowNextNavigation();
    }
    navigate(target);
  };

  const removeLot = async (lot: QuoteLot) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina lotto',
        text: `Eliminare il lotto ${lot.position} «${lot.lotName || 'senza nome'}» con le sue ${lot.items?.length ?? 0} righe?`,
        alertText: 'I lotti successivi scalano di una posizione.',
        alertSeverity: 'warning',
      },
    });
    if (answer.action !== 'YES') return;
    try {
      await deleteLot.mutateAsync({ year, id: quoteId, revisionId, position: lot.position });
      snackbar.success('Lotto eliminato');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare il lotto.'));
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

  const saveMarginSettings = async (settings: QuoteMarginSetting[]) => {
    try {
      for (const { categoryId, ...data } of settings) {
        await saveMarginSetting.mutateAsync({ categoryId, data });
      }
      snackbar.success('Parametri salvati: valgono per i prossimi preventivi');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare i parametri.'));
    }
  };

  /* ---------- Render ---------- */

  if (quoteQuery.isError || revisionQuery.isError || defaultSystemsQuery.isError) {
    return (
      <PageContainer>
        <Alert severity="error">Non è stato possibile caricare la revisione.</Alert>
      </PageContainer>
    );
  }

  if (!quote || !revision || initializedFor !== dataKey) {
    return (
      <PageContainer>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </PageContainer>
    );
  }

  const employees = employeesQuery.data ?? [];
  const subscriptions = options?.subscriptions ?? [];
  const hourPriceValue = parseNumber(hourPrice);
  const hourCostValue = parseNumber(hourCost);
  const lotLink = (position?: number) =>
    position
      ? RouteConfig.QuoteLotEdit.buildLink({
          year: String(year),
          quoteId: String(quoteId),
          revisionId: String(revisionId),
          lotPosition: String(position),
        })
      : RouteConfig.QuoteLotNew.buildLink({
          year: String(year),
          quoteId: String(quoteId),
          revisionId: String(revisionId),
        });

  const employeeSelect = (name: 'agentId' | 'forEmployeeId' | 'fromEmployeeId', label: string, helper?: string) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <TextField
          select
          size="small"
          label={label}
          helperText={helper}
          value={field.value}
          disabled={disabled}
          onChange={(event) => field.onChange(event.target.value === '' ? '' : Number(event.target.value))}
        >
          <MenuItem value="">
            <em>Nessuno</em>
          </MenuItem>
          {employees.map((employee) => (
            <MenuItem key={employee.employeeId} value={employee.employeeId}>
              {employee.companyName ?? `Dipendente ${employee.employeeId}`}
            </MenuItem>
          ))}
        </TextField>
      )}
    />
  );

  return (
    <PageContainer>
      <Box component="form" noValidate onSubmit={submit}>
        <Stack spacing={2}>
          <DetailPageHeader
            backTo={RouteConfig.QuoteList.buildLink()}
            backAriaLabel="Torna ai preventivi"
            title={`Preventivo ${quoteId}/${year} · revisione ${revisionId}`}
            badges={
              <>
                {quote.status ? <QuoteStatusChip status={quote.status} /> : null}
                {locked ? <Chip size="small" color="warning" label="Sola lettura" /> : null}
                {dirty ? <Chip size="small" color="info" variant="outlined" label="Modifiche non salvate" /> : null}
              </>
            }
            actions={
              <Button startIcon={<FolderShared />} disabled={!customer} onClick={() => setDocumentsOpen(true)}>
                Documenti cliente
              </Button>
            }
          />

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

          <Paper variant="outlined" sx={{ p: 2 }}>
            {sectionTitle('Cliente')}
            <Box sx={{ ...grid, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
              <Controller
                control={control}
                name="customer"
                render={({ field }) => (
                  <Autocomplete
                    value={field.value}
                    options={
                      field.value && !customerOptions.some((option) => option.id === field.value?.id)
                        ? [field.value, ...customerOptions]
                        : customerOptions
                    }
                    disabled={disabled}
                    loading={customersQuery.isFetching}
                    filterOptions={(items) => items}
                    getOptionLabel={(option) => option.name}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    onInputChange={(_, value, reason) => {
                      if (reason === 'input') setCustomerText(value);
                    }}
                    onChange={(_, value) => {
                      field.onChange(value);
                      setValue('destinationId', '', { shouldDirty: true });
                    }}
                    noOptionsText={customerText.trim() ? 'Nessun cliente' : 'Scrivi per cercare'}
                    renderInput={(params) => <TextField {...params} size="small" label="Cliente" required />}
                  />
                )}
              />
              <Controller
                control={control}
                name="destinationId"
                render={({ field }) => (
                  <TextField
                    select
                    required
                    size="small"
                    label="Destinazione"
                    value={destinations.some((item) => item.destinationId === field.value) ? field.value : ''}
                    disabled={disabled || !customer}
                    helperText={customerDetailQuery.isLoading ? 'Caricamento destinazioni…' : undefined}
                    onChange={(event) => field.onChange(Number(event.target.value))}
                  >
                    {destinations.map((destination) => (
                      <MenuItem key={destination.destinationId} value={destination.destinationId}>
                        {[destination.street, destination.houseNumber || null].filter(Boolean).join(' ')} ·{' '}
                        {destination.municipality}
                        {destination.province ? ` (${destination.province})` : ''}
                        {destination.mainDestination ? ' · principale' : ''}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Box>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2 }}>
            {sectionTitle('Dati del preventivo', 'Valgono per tutte le revisioni del preventivo')}
            <Box sx={grid}>
              <Controller
                control={control}
                name="statusId"
                render={({ field }) => (
                  <TextField
                    select
                    size="small"
                    label="Stato"
                    value={field.value}
                    disabled={disabled}
                    onChange={(event) => field.onChange(Number(event.target.value))}
                  >
                    {(statusesQuery.data?.statuses ?? []).map((status) => (
                      <MenuItem key={status.id} value={status.id}>
                        {status.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Controller
                control={control}
                name="quoteTypeId"
                render={({ field }) => (
                  <TextField
                    select
                    size="small"
                    label="Tipo"
                    value={field.value}
                    disabled={disabled}
                    onChange={(event) => changeSubjectSource({ quoteTypeId: Number(event.target.value) })}
                  >
                    {(options?.interventionTypes ?? []).map((type) => (
                      <MenuItem key={type.id} value={type.id}>
                        {type.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Controller
                control={control}
                name="typeId"
                render={({ field }) => (
                  <TextField
                    select
                    size="small"
                    label="Documento per"
                    value={field.value}
                    disabled={disabled}
                    helperText="Decide le esclusioni proposte nei nuovi lotti"
                    onChange={(event) => field.onChange(Number(event.target.value))}
                  >
                    {(typesQuery.data?.types ?? []).map((type) => (
                      <MenuItem key={type.id} value={type.id}>
                        {type.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Controller
                control={control}
                name="createdAt"
                render={({ field }) => (
                  <TextField
                    type="date"
                    size="small"
                    label="Data creazione"
                    value={field.value}
                    disabled={disabled}
                    onChange={field.onChange}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                )}
              />
              {employeeSelect('agentId', 'Agente')}
              {employeeSelect('forEmployeeId', 'Per', 'Chi segue il cliente')}
              {employeeSelect('fromEmployeeId', 'Da', 'Chi prepara il preventivo')}
              <Controller
                control={control}
                name="reportedBy"
                render={({ field }) => <TextField {...field} size="small" label="Segnalato da" disabled={disabled} />}
              />
              <Box sx={{ gridColumn: '1 / -1' }}>
                <Controller
                  control={control}
                  name="internalNote"
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      multiline
                      minRows={2}
                      size="small"
                      label="Nota interna"
                      helperText="Non viene stampata"
                      disabled={disabled}
                    />
                  )}
                />
              </Box>
            </Box>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2 }}>
            {sectionTitle('Condizioni della revisione', 'Proposte ai nuovi lotti')}
            <Box sx={grid}>
              <Controller
                control={control}
                name="revisionDate"
                render={({ field }) => (
                  <TextField
                    type="date"
                    size="small"
                    label="Data revisione"
                    value={field.value}
                    disabled={disabled}
                    onChange={field.onChange}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                )}
              />
              <Controller
                control={control}
                name="subscriptionId"
                render={({ field }) => (
                  <TextField
                    select
                    size="small"
                    label="Tariffa (abbonamento)"
                    value={field.value}
                    disabled={disabled || !canEditSubscription}
                    helperText={!canEditSubscription ? 'Modificabile dal responsabile commerciale' : undefined}
                    onChange={(event) => {
                      const id = event.target.value === '' ? '' : Number(event.target.value);
                      field.onChange(id);
                      const subscription = subscriptions.find((item) => item.id === id);
                      if (subscription?.hourPrice && markUpType !== QuotePriceType.Formula)
                        setValue('hourPrice', String(subscription.hourPrice), { shouldDirty: true });
                    }}
                  >
                    <MenuItem value="">
                      <em>Nessuna</em>
                    </MenuItem>
                    {subscriptions.map((item) => (
                      <MenuItem key={item.id} value={item.id}>
                        {item.name} {item.year ? `(${item.year})` : ''}
                        {item.hourPrice ? ` · ${formatEuro(item.hourPrice)}/h` : ''}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Controller
                control={control}
                name="hourPrice"
                render={({ field }) => (
                  <DecimalField
                    label="Prezzo orario"
                    suffix="€/h"
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={disabled}
                    warning={hourCostValue > 0 && hourPriceValue < hourCostValue}
                    helperText={
                      hourCostValue > 0 && hourPriceValue < hourCostValue ? 'Sotto il costo orario' : undefined
                    }
                  />
                )}
              />
              <Controller
                control={control}
                name="hourCost"
                render={({ field }) => (
                  <DecimalField
                    label="Costo orario"
                    suffix="€/h"
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={disabled || !canEditCosts}
                    helperText={!canEditCosts ? 'Modificabile da commerciale senior o responsabile' : undefined}
                  />
                )}
              />
              <Controller
                control={control}
                name="discountPercent"
                render={({ field }) => (
                  <DecimalField
                    label="Sconto"
                    suffix="%"
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={disabled}
                    helperText="Al salvataggio puoi applicarlo a tutti i lotti"
                  />
                )}
              />
              <Controller
                control={control}
                name="vatId"
                render={({ field }) => (
                  <TextField
                    select
                    size="small"
                    label="IVA"
                    value={field.value}
                    disabled={disabled}
                    onChange={(event) => field.onChange(Number(event.target.value))}
                  >
                    {(options?.vatTypes ?? []).map((vat) => (
                      <MenuItem key={vat.id} value={vat.id}>
                        {vat.rate}% · {vat.description || vat.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Box sx={{ gridColumn: { lg: 'span 2' } }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                  Prezzo dei nuovi articoli
                </Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
                  <Controller
                    control={control}
                    name="markUpType"
                    render={({ field }) => (
                      <ToggleButtonGroup
                        exclusive
                        size="small"
                        value={field.value}
                        disabled={disabled}
                        onChange={(_, value: number | null) => {
                          if (value === null) return;
                          field.onChange(value);
                          if (value === QuotePriceType.Formula && field.value !== QuotePriceType.Formula)
                            setValue('markUpPercentage', '2', { shouldDirty: true });
                        }}
                      >
                        {PRICE_TYPES.map((type) => (
                          <ToggleButton key={type.value} value={type.value}>
                            {type.label}
                          </ToggleButton>
                        ))}
                      </ToggleButtonGroup>
                    )}
                  />
                  {markUpType === QuotePriceType.CostMarkUp || markUpType === QuotePriceType.Formula ? (
                    <Controller
                      control={control}
                      name="markUpPercentage"
                      render={({ field }) => (
                        <Tooltip
                          title={
                            markUpType === QuotePriceType.Formula
                              ? 'Decimali del prezzo calcolato con la formula'
                              : 'Ricarico sul costo'
                          }
                        >
                          <span>
                            <DecimalField
                              label={markUpType === QuotePriceType.Formula ? 'Decimali' : 'Ricarico'}
                              suffix={markUpType === QuotePriceType.Formula ? undefined : '%'}
                              value={field.value}
                              onValueChange={field.onChange}
                              disabled={disabled || (markUpType === QuotePriceType.CostMarkUp && !canEditCosts)}
                              sx={{ width: 130 }}
                            />
                          </span>
                        </Tooltip>
                      )}
                    />
                  ) : null}
                </Stack>
              </Box>
            </Box>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2 }}>
            {sectionTitle('Intestazione e testo', 'Come compaiono sul documento')}
            <Stack spacing={2}>
              <Controller
                control={control}
                name="defaultSystemIds"
                render={({ field }) => (
                  <Autocomplete
                    multiple
                    disableCloseOnSelect
                    options={options?.defaultSystems ?? []}
                    value={(options?.defaultSystems ?? []).filter((system) => field.value.includes(system.id))}
                    disabled={disabled}
                    getOptionLabel={(option) => option.name}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    onChange={(_, value) => {
                      // Keep the ids not in the list: systems disabled after they were checked.
                      const listed = new Set((options?.defaultSystems ?? []).map((system) => system.id));
                      changeSubjectSource({
                        defaultSystemIds: [
                          ...field.value.filter((id) => !listed.has(id)),
                          ...value.map((system) => system.id),
                        ].sort((a, b) => a - b),
                      });
                    }}
                    noOptionsText="Nessun impianto"
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        size="small"
                        label="Impianti"
                        helperText="Compongono l'oggetto e, al salvataggio, propongono i loro lotti predefiniti"
                      />
                    )}
                  />
                )}
              />
              <Box sx={{ ...grid, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
                <Controller
                  control={control}
                  name="courtesy"
                  render={({ field }) => (
                    <TextField {...field} size="small" label="Cortese attenzione" disabled={disabled} />
                  )}
                />
                <Controller
                  control={control}
                  name="subject"
                  render={({ field }) => (
                    <TextField
                      {...field}
                      size="small"
                      label="Oggetto"
                      disabled={disabled}
                      helperText={
                        !disabled && proposedSubject && proposedSubject !== subject.trim() ? (
                          <Link
                            component="button"
                            type="button"
                            variant="caption"
                            onClick={() => field.onChange(proposedSubject)}
                          >
                            Usa «{proposedSubject}»
                          </Link>
                        ) : undefined
                      }
                    />
                  )}
                />
                <Box sx={{ gridColumn: '1 / -1' }}>
                  <Controller
                    control={control}
                    name="siteIn"
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        multiline
                        minRows={1}
                        size="small"
                        label="Destinazione del servizio"
                        disabled={disabled}
                      />
                    )}
                  />
                </Box>
              </Box>
              <Controller
                control={control}
                name="bodyHtml"
                render={({ field }) => (
                  <RichTextField
                    label="Testo"
                    value={field.value}
                    onChange={field.onChange}
                    disabled={disabled}
                    minRows={6}
                  />
                )}
              />
              <Controller
                control={control}
                name="noteHtml"
                render={({ field }) => (
                  <RichTextField
                    label="Note pagina successiva"
                    value={field.value}
                    onChange={field.onChange}
                    disabled={disabled}
                    minRows={3}
                  />
                )}
              />
            </Stack>
          </Paper>

          <RevisionLotsCard
            lots={lots}
            readOnly={locked}
            onOpen={(lot) => void goToLot(lotLink(lot.position))}
            onAdd={() => void goToLot(lotLink())}
            onAddDefault={() => setDefaultLotsOpen(true)}
            onDelete={(lot) => void removeLot(lot)}
            onOpenAnalysis={setAnalysisTotals}
          />

          <QuoteFilesCard year={year} quoteId={quoteId} />

          {locked ? null : (
            <FormSaveBar
              saving={saving}
              cancelLabel="Annulla modifiche"
              submitLabel="Salva revisione"
              onCancel={() =>
                void modal
                  .showModal({
                    component: ConfirmationModal,
                    props: {
                      title: 'Annulla modifiche',
                      text: 'La revisione torna come era all’ultimo salvataggio. Continuare?',
                    },
                  })
                  .then((answer) => {
                    if (answer.action === 'YES') reset();
                  })
              }
            />
          )}
        </Stack>
      </Box>

      {defaultLotsOpen ? (
        <DefaultLotPickerDialog
          onSelect={(lot) => {
            setDefaultLotsOpen(false);
            void goToLot(`${lotLink()}?defaultLot=${lot.id}`);
          }}
          onClose={() => setDefaultLotsOpen(false)}
        />
      ) : null}
      <CustomerDocumentsDrawer
        open={documentsOpen}
        customerId={customer?.id ?? 0}
        onClose={() => setDocumentsOpen(false)}
      />
      <MarginAnalysisDialog
        open={!!analysisTotals}
        onClose={() => setAnalysisTotals(null)}
        totals={analysisTotals ?? sumLotTotals([])}
        settings={options?.marginSettings ?? []}
        canSaveSettings={isAdmin}
        onSaveSettings={saveMarginSettings}
        subtitle={`Preventivo ${quoteId}/${year} · revisione ${revisionId} · ${lots.length} lotti`}
      />
    </PageContainer>
  );
};

export default QuoteRevisionEditView;
