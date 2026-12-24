import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Description, OpenInFull, UploadFile } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import DelphiColorChip from '~/components/DataDisplay/DelphiColorChip';
import DetailPageHeader from '~/components/Layout/DetailPageHeader';
import FormSaveBar from '~/components/Layout/FormSaveBar';
import PageContainer from '~/components/Layout/PageContainer';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { previewSupplierEInvoice } from '~/proxies/aries-proxy/api/supplier-invoices';
import { useSupplierInvoiceInstallments } from '~/proxies/aries-proxy/supplier-invoice-installments';
import {
  useCreateSupplierInvoice,
  useSaveSupplierInvoice,
  useSupplierInvoiceById,
  useSupplierInvoiceLookups,
} from '~/proxies/aries-proxy/supplier-invoices';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { SupplierEInvoiceSource, SupplierInvoiceEInvoiceFile } from '~/types/aries-proxy/supplier-invoices';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import SupplierEInvoiceModal from '../components/SupplierEInvoiceModal';
import SupplierEInvoicePreview from '../components/SupplierEInvoicePreview';
import SupplierInvoiceActions from '../components/SupplierInvoiceActions';
import SupplierInvoiceAttachments from '../components/SupplierInvoiceAttachments';
import useSupplierInvoicePriceReview from '../components/useSupplierInvoicePriceReview';
import useSupplierInvoiceProductionCostReview from '../components/useSupplierInvoiceProductionCostReview';
import SupplierInvoiceInstallmentsSection from '../payments/components/SupplierInvoiceInstallmentsSection';
import {
  E_INVOICE_ACCEPT,
  readEInvoiceFile,
  RECEIVED_ID_PARAM,
  SUPPLIER_INVOICE_DETAIL_INCLUDES,
  supplierInvoiceLink,
} from '../supplierInvoiceHelpers';
import NewSupplierModal from './components/NewSupplierModal';
import SupplierInvoiceHeaderCard from './components/SupplierInvoiceHeaderCard';
import SupplierInvoiceRowsCard from './components/SupplierInvoiceRowsCard';
import SupplierInvoiceTotalsCard from './components/SupplierInvoiceTotalsCard';
import {
  applyEInvoice,
  computeTotals,
  fromSupplierInvoice,
  newSupplierInvoiceValues,
  parseDecimal,
  SupplierInvoiceFormValues,
  toDateInput,
  toSaveRequest,
} from './supplierInvoiceFormValues';

/**
 * Create and edit a supplier invoice, like TFSupplierInvoiceEditor; the price lists are reviewed after the save. With an
 * electronic invoice (saved or just imported) the page is split: form on the left, the invoice on the right. Without
 * the space for it (below `xl`) a button opens the invoice full screen.
 */
const SupplierInvoiceEditorView = () => {
  const params = useParams<{ year: string; invoiceId: string }>();
  const year = Number(params.year) || 0;
  const id = Number(params.invoiceId) || 0;
  const isNew = !id;
  const [searchParams] = useSearchParams();
  const receivedId = isNew ? searchParams.get(RECEIVED_ID_PARAM) : null;
  const navigate = useNavigate();
  const modal = useModal();
  const snackbar = useSnackbar();
  const { permission } = useModulePermission(AriesModule.SupplierInvoices);
  const invoiceQuery = useSupplierInvoiceById(year, id, { includes: SUPPLIER_INVOICE_DETAIL_INCLUDES });
  const installmentsQuery = useSupplierInvoiceInstallments({ invoiceYear: year, invoiceId: id || -1 });
  const lookupsQuery = useSupplierInvoiceLookups();
  const createMutation = useCreateSupplierInvoice();
  const saveMutation = useSaveSupplierInvoice();
  const reviewPrices = useSupplierInvoicePriceReview();
  const reviewProductionCosts = useSupplierInvoiceProductionCostReview();
  const [importing, setImporting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const importedReceivedId = useRef<string | null>(null);
  const invoice = invoiceQuery.data?.supplierInvoices.at(0);
  const lookups = lookupsQuery.data;

  const form = useForm<SupplierInvoiceFormValues>();
  const theme = useTheme();
  const isWide = useMediaQuery(theme.breakpoints.up('xl'));
  // The form has the file to save, this is its preview: shown only while the form still has it.
  const [importedSource, setImportedSource] = useState<SupplierEInvoiceSource | null>(null);
  const hasImportedFile = !!useWatch({ control: form.control, name: 'eInvoice' });
  const eInvoiceSource = useMemo<SupplierEInvoiceSource | null>(() => {
    if (hasImportedFile && importedSource) return importedSource;
    return invoice?.eInvoiceFileName ? { type: 'invoice', year: invoice.year, id: invoice.id } : null;
  }, [hasImportedFile, importedSource, invoice]);
  const initialValues = useMemo(() => {
    if (!lookups) return null;
    if (isNew) return newSupplierInvoiceValues(lookups);
    return invoice ? fromSupplierInvoice(invoice, lookups.vatTypes) : null;
  }, [isNew, invoice, lookups]);

  // The cards read the form with useWatch: they mount only after reset, otherwise the first render sees an empty form.
  const [loadedValues, setLoadedValues] = useState<SupplierInvoiceFormValues | null>(null);
  const isDirty = form.formState.isDirty;
  useEffect(() => {
    // A background refetch (window focus, lookups) must not lose what is being written.
    if (!initialValues || (loadedValues && isDirty && loadedValues !== initialValues)) return;
    if (loadedValues === initialValues) return;
    form.reset(initialValues);
    setLoadedValues(initialValues);
  }, [initialValues, loadedValues, isDirty, form]);

  const ready = !!loadedValues && (isNew || !!invoice);
  const saving = createMutation.isPending || saveMutation.isPending;
  const canSave = isNew ? !!permission?.canInsert : !!permission?.canEdit;

  const confirm = async (title: string, text: string, alertText?: string) =>
    (
      await modal.showModal({
        component: ConfirmationModal,
        props: { title, text, alertText, alertSeverity: 'warning' },
      })
    ).action === 'YES';

  /** BtnImportEInvoiceClick + SetupByEInvoice. */
  const importEInvoice = async (file: SupplierInvoiceEInvoiceFile) => {
    if (!lookups) return;
    setImporting(true);
    try {
      const request = { ...file, invoiceId: id || undefined, invoiceYear: id ? year : undefined };
      let selected = file;
      let preview = (await previewSupplierEInvoice(request)).data;
      // A file with more invoices: they are registered one at a time.
      for (let index = 0; preview.bodiesCount > 1 && index < preview.bodiesCount; index++) {
        const candidate =
          index === 0 ? preview : (await previewSupplierEInvoice({ ...request, bodyIndex: index })).data;
        if (
          await confirm(
            'File con più fatture',
            `Il file contiene ${candidate.bodiesCount} fatture. Importare la n. ${candidate.supplierInvoiceCode}?`,
            candidate.existingInvoiceId ? 'È già registrata in Aries.' : undefined,
          )
        ) {
          preview = candidate;
          selected = { ...file, bodyIndex: index };
          break;
        }
        if (index === preview.bodiesCount - 1) return;
      }

      if (!preview.supplierId) {
        const answer = await modal.showModal({
          component: NewSupplierModal,
          props: { supplier: preview.newSupplier ?? {} },
        });
        if (answer.action !== 'SELECTED') return;
        preview = (
          await previewSupplierEInvoice({ ...request, bodyIndex: selected.bodyIndex, supplierId: answer.supplierId })
        ).data;
      }
      if (
        preview.existingInvoiceId &&
        !(await confirm(
          'Fattura già presente',
          `Esiste già la fattura ${preview.supplierInvoiceCode} di ${preview.supplierName} (${preview.existingInvoiceId}/${preview.existingInvoiceYear}). Continuare comunque?`,
          'Per salvarla dovrai cambiare il numero.',
        ))
      )
        return;
      if (
        form.getValues('rows').length &&
        !(await confirm('Importa fattura elettronica', 'Le righe e i totali attuali vengono sostituiti. Continuare?'))
      )
        return;

      const supplier = { id: preview.supplierId ?? 0, name: preview.supplierName ?? '' };
      const next = applyEInvoice(form.getValues(), preview, selected, supplier, lookups);
      (Object.keys(next) as (keyof SupplierInvoiceFormValues)[]).forEach((name) =>
        form.setValue(name, next[name], { shouldDirty: true }),
      );
      setImportedSource({ type: 'file', file: selected, key: Date.now() });
      preview.warnings.forEach((warning) => snackbar.warning(warning));
      const missing = preview.rows.filter((row) => !row.productCode && row.type === '0').length;
      if (missing)
        snackbar.warning(
          `${missing} righe hanno un codice ma nessun articolo: associale o creale dal menu della riga.`,
        );
      snackbar.success('Fattura elettronica importata: controlla e salva.');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, "Errore durante l'importazione della fattura."));
    } finally {
      setImporting(false);
    }
  };

  useEffect(() => {
    if (!receivedId || !ready || importedReceivedId.current === receivedId) return;
    importedReceivedId.current = receivedId;
    void importEInvoice({ receivedId, bodyIndex: 0 });
    // Only once, when the form is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receivedId, ready]);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) await importEInvoice(await readEInvoiceFile(file));
  };

  const openEInvoice = () => {
    if (!eInvoiceSource) return;
    void modal.showModal({
      component: SupplierEInvoiceModal,
      props: { source: eInvoiceSource, title: 'Fattura elettronica', fullScreen: true },
    });
  };

  const submit = form.handleSubmit(async (values) => {
    if (!values.supplier) return snackbar.error('Indicare un fornitore prima di procedere.');
    if (!values.supplierInvoiceCode.trim()) return snackbar.error('Inserire un codice per la fattura.');
    if (!values.invoiceDate) return snackbar.error('Indicare la data della fattura.');
    if (!/^\d{4}$/.test(values.year.trim())) return snackbar.error('Anno del protocollo non valido.');
    if (values.invoiceNumber.trim() && !/^[1-9]\d*$/.test(values.invoiceNumber.trim()))
      return snackbar.error('Id non valido, controllare.');
    if (values.typeId === '' || values.causalId === '' || values.paymentConditionId === '' || values.btiVat === '')
      return snackbar.error('Indicare tipo, causale, condizione di pagamento e IVA.');
    const emptyRows = values.rows.map((row, index) => (row.text.trim() ? null : index + 1)).filter(Boolean);
    if (emptyRows.length) return snackbar.error(`Le righe ${emptyRows.join(' - ')} hanno descrizione vuota.`);
    const numbers = [values.collectionCosts, values.stampDuty, values.transportCosts].concat(
      values.manualTotals ? [values.netTotal, values.grossTotal] : [],
    );
    if (numbers.some((value) => value.trim() && parseDecimal(value) === null))
      return snackbar.error('Spese o totali non validi.');
    if (values.manualTotals && (parseDecimal(values.netTotal) === null || parseDecimal(values.grossTotal) === null))
      return snackbar.error('Indicare imponibile e totale della fattura.');
    const invalidRow = values.rows.findIndex((row) =>
      [row.quantity, row.unitPrice, row.discount].some((value) => value.trim() && parseDecimal(value) === null),
    );
    if (invalidRow >= 0) return snackbar.error(`La riga ${invalidRow + 1} ha un numero non valido.`);

    // Same questions as Delphi.
    const computed = computeTotals(values, lookups?.vatTypes ?? []);
    if (
      values.manualTotals &&
      values.rows.length &&
      (parseDecimal(values.netTotal) !== computed.net || parseDecimal(values.grossTotal) !== computed.gross) &&
      !(await confirm('Totali diversi', 'ATTENZIONE! I totali sono diversi da quelli calcolati. Salvare la fattura?'))
    )
      return;
    if (
      lookups?.warnCollectionCosts &&
      (parseDecimal(values.collectionCosts) ?? 0) !== 0 &&
      !(await confirm(
        'Spese di incasso',
        'Attenzione: ADDEBITO SPESE DI INCASSO! Comunicare al fornitore di eliminarle. Salvare la fattura?',
      ))
    )
      return;
    // The installments are found by due date: changing it detaches the payments already registered.
    const hasPayments = (installmentsQuery.data ?? []).some((item) => item.paidAt || item.prepaymentsAmount);
    if (
      invoice &&
      hasPayments &&
      (values.paymentConditionId !== invoice.paymentConditionId ||
        values.invoiceDate !== toDateInput(invoice.invoiceDate)) &&
      !(await confirm(
        'Pagamenti registrati',
        'La fattura ha pagamenti o acconti: cambiando data o condizione le rate cambiano e vanno registrati di nuovo. Continuare?',
      ))
    )
      return;

    try {
      const request = toSaveRequest(values);
      const saved = isNew
        ? await createMutation.mutateAsync(request)
        : await saveMutation.mutateAsync({ year, id, data: request });
      snackbar.success(isNew ? `Fattura inserita: ${saved.id}/${saved.year}` : 'Fattura salvata');
      saved.warnings.forEach((warning) => snackbar.warning(warning));
      // What was just saved is the new starting point: the refetched invoice can replace it.
      form.reset(values);
      if (isNew || saved.id !== id || saved.year !== year) navigate(supplierInvoiceLink(saved), { replace: true });
      // Before the price lists: the accountant receives the invoice with the costs split by it.
      await reviewProductionCosts({ year: saved.year, id: saved.id });
      await reviewPrices({
        year: saved.year,
        id: saved.id,
        supplierName: values.supplier.name,
        withPreferredSuppliers: isNew,
        silent: true,
      });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare la fattura.'));
    }
  });

  if (!isNew && invoiceQuery.isSuccess && !invoice) {
    return (
      <PageContainer>
        <Alert severity="warning">Fattura non trovata.</Alert>
      </PageContainer>
    );
  }

  const isSplit = isWide && ready && !!eInvoiceSource;

  return (
    <PageContainer fullWidth={isSplit}>
      <FormProvider {...form}>
        <Stack component="form" spacing={2.5} onSubmit={submit} sx={{ pb: 10 }}>
          <DetailPageHeader
            backTo={RouteConfig.SupplierInvoiceList.buildLink()}
            title={isNew ? 'Nuova fattura fornitore' : `Fattura fornitore ${id}/${year}`}
            badges={
              invoice ? (
                <>
                  <DelphiColorChip
                    label={invoice.status?.name ?? String(invoice.statusId)}
                    delphiColor={invoice.status?.color}
                  />
                  {invoice.documentSource === 'electronic' ? (
                    <Chip size="small" variant="outlined" label="Elettronica" />
                  ) : null}
                </>
              ) : null
            }
            actions={
              <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
                {eInvoiceSource && ready && !isSplit ? (
                  <Button variant="outlined" startIcon={<Description />} onClick={openEInvoice}>
                    Vedi fattura elettronica
                  </Button>
                ) : null}
                {canSave && !invoice?.eInvoiceFileName ? (
                  <Button
                    variant="outlined"
                    startIcon={importing ? <CircularProgress size={16} /> : <UploadFile />}
                    disabled={importing || !ready}
                    onClick={() => fileInput.current?.click()}
                  >
                    Importa XML
                  </Button>
                ) : null}
                {invoice ? (
                  <SupplierInvoiceActions
                    invoice={invoice}
                    disabled={isDirty}
                    onDeleted={() => navigate(RouteConfig.SupplierInvoiceList.buildLink(), { replace: true })}
                  />
                ) : null}
              </Stack>
            }
          />
          <input
            ref={fileInput}
            type="file"
            accept={E_INVOICE_ACCEPT}
            hidden
            onChange={(event) => void onFile(event)}
          />

          {lookupsQuery.isError || invoiceQuery.isError ? (
            <Alert severity="error">Non sono riuscito a caricare la fattura.</Alert>
          ) : !ready ? (
            <Stack sx={{ alignItems: 'center', py: 6 }}>
              <CircularProgress />
            </Stack>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gap: 2.5,
                gridTemplateColumns: isSplit ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
              }}
            >
              <Stack spacing={2.5} sx={{ containerType: 'inline-size', minWidth: 0 }}>
                <SupplierInvoiceHeaderCard isNew={isNew} />
                <SupplierInvoiceRowsCard />
                <SupplierInvoiceTotalsCard />
                {invoice ? (
                  <Card variant="outlined">
                    <CardContent>
                      <Stack spacing={3}>
                        <SupplierInvoiceInstallmentsSection
                          year={invoice.year}
                          id={invoice.id}
                          disabledReason={
                            isDirty ? 'Salva le modifiche della fattura per gestire i pagamenti.' : undefined
                          }
                        />
                        <SupplierInvoiceAttachments year={invoice.year} id={invoice.id} />
                      </Stack>
                    </CardContent>
                  </Card>
                ) : null}
              </Stack>
              {isSplit ? (
                <Box>
                  <Card
                    variant="outlined"
                    // Always in view while the form scrolls, above the save bar.
                    sx={{
                      position: 'sticky',
                      top: 16,
                      height: 'calc(100vh - 120px)',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1 }}>
                      <Typography variant="subtitle1">Fattura elettronica</Typography>
                      <Tooltip title="Apri a schermo intero">
                        <IconButton size="small" aria-label="Apri a schermo intero" onClick={openEInvoice}>
                          <OpenInFull fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                    <Box sx={{ borderTop: 1, borderColor: 'divider', display: 'flex', flex: 1, minHeight: 0 }}>
                      <SupplierEInvoicePreview source={eInvoiceSource} />
                    </Box>
                  </Card>
                </Box>
              ) : null}
            </Box>
          )}

          {ready && canSave && (isNew || isDirty) ? (
            <FormSaveBar
              saving={saving}
              cancelLabel={isNew ? 'Annulla' : 'Annulla modifiche'}
              submitLabel={isNew ? 'Inserisci' : 'Salva fattura'}
              onCancel={() =>
                isNew
                  ? navigate(RouteConfig.SupplierInvoiceList.buildLink())
                  : form.reset(initialValues ?? loadedValues)
              }
            />
          ) : null}
        </Stack>
      </FormProvider>
    </PageContainer>
  );
};

export default SupplierInvoiceEditorView;
