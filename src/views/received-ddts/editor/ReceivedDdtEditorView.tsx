import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AttachFile, Close } from '@mui/icons-material';
import { Alert, Button, Chip, CircularProgress, Stack } from '@mui/material';
import { FormProvider, useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import DetailPageHeader from '~/components/Layout/DetailPageHeader';
import FormSaveBar from '~/components/Layout/FormSaveBar';
import PageContainer from '~/components/Layout/PageContainer';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getReceivedDdtsByNumber } from '~/proxies/aries-proxy/api/received-ddts';
import {
  useCreateReceivedDdt,
  useReceivedDdtById,
  useReceivedDdtLookups,
  useSaveReceivedDdt,
} from '~/proxies/aries-proxy/received-ddts';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import ReceivedDdtActions from '../components/ReceivedDdtActions';
import { RECEIVED_DDT_STATUSES, receivedDdtLabel, receivedDdtLink } from '../receivedDdtHelpers';
import ReceivedDdtDocumentsCard from './components/ReceivedDdtDocumentsCard';
import ReceivedDdtHeaderCard from './components/ReceivedDdtHeaderCard';
import ReceivedDdtRowsCard from './components/ReceivedDdtRowsCard';
import ReceivedDdtTransportCard from './components/ReceivedDdtTransportCard';
import {
  findInvalidNumber,
  fromReceivedDdt,
  newReceivedDdtValues,
  ReceivedDdtFormValues,
  toSaveRequest,
} from './receivedDdtFormValues';

/**
 * Create and edit a received DDT, like the Delphi TFReceivedDDTEditor. The internal number is given by the server:
 * it changes only when the date moves to another year.
 */
const ReceivedDdtEditorView = () => {
  const params = useParams<{ year: string; ddtId: string }>();
  const year = params.year ? Number(params.year) : undefined;
  const id = params.ddtId ? Number(params.ddtId) : undefined;
  const isNew = !id;
  const navigate = useNavigate();
  const modal = useModal();
  const snackbar = useSnackbar();
  const { permission } = useModulePermission(AriesModule.ReceivedDdts);
  const ddtQuery = useReceivedDdtById(year, id);
  const lookupsQuery = useReceivedDdtLookups();
  const createMutation = useCreateReceivedDdt();
  const saveMutation = useSaveReceivedDdt();
  /** PDF of a new DDT: attached after the insert. */
  const [newPdf, setNewPdf] = useState<File | null>(null);
  const [checking, setChecking] = useState(false);
  const pdfInput = useRef<HTMLInputElement>(null);
  const ddt = ddtQuery.data;
  const lookups = lookupsQuery.data;

  const form = useForm<ReceivedDdtFormValues>({ defaultValues: newReceivedDdtValues() });
  const { isDirty } = form.formState;

  const initialValues = useMemo(() => {
    if (!lookups) return null;
    if (isNew) return newReceivedDdtValues(lookups);
    return ddt ? fromReceivedDdt(ddt, lookups) : null;
  }, [isNew, ddt, lookups]);

  useEffect(() => {
    if (initialValues) form.reset(initialValues);
  }, [initialValues, form]);

  const confirm = async (title: string, text: string) => {
    const answer = await modal.showModal({ component: ConfirmationModal, props: { title, text } });
    return answer.action === 'YES';
  };

  /** Delphi "Ddt N° x / anno già inserito": only a question, two suppliers can use the same number. */
  const confirmNumber = async (number: string, documentYear: number) => {
    if (!number || (number === ddt?.number?.trim() && documentYear === year)) return true;
    const { data } = await getReceivedDdtsByNumber(number, documentYear);
    const others = data.receivedDdts.filter((other) => !(other.id === id && other.year === year));
    if (!others.length) return true;
    const names = others.map(
      (other) => `${other.supplierName ?? other.customerName ?? 'mittente sconosciuto'} (interno ${other.id})`,
    );
    return confirm(
      'Numero già inserito',
      `Nel ${documentYear} c'è già un DDT con numero ${number}: ${names.join(', ')}. Salvare comunque?`,
    );
  };

  const submit = form.handleSubmit(async (values) => {
    if (!values.sender) {
      snackbar.error(values.isCustomer ? 'Indicare un cliente' : 'Indicare un fornitore');
      return;
    }
    const invalidNumber = findInvalidNumber(values);
    if (invalidNumber) {
      snackbar.error(invalidNumber);
      return;
    }

    const request = toSaveRequest(values);
    const newYear = Number(values.documentDate.slice(0, 4));
    try {
      setChecking(true);
      if (!(await confirmNumber(request.number, newYear))) return;
      if (
        !isNew &&
        newYear !== year &&
        !(await confirm(
          'Cambio anno',
          `Il DDT passa dal ${year} al ${newYear} e prende un nuovo numero interno. Continuare?`,
        ))
      )
        return;

      if (isNew) {
        const created = await createMutation.mutateAsync({ data: request, pdf: newPdf });
        if (created.pdfFailed)
          snackbar.warning('DDT inserito, ma il PDF non è stato allegato: riprova da questa pagina.');
        else snackbar.success('DDT inserito');
        navigate(receivedDdtLink(created), { replace: true });
      } else {
        const saved = await saveMutation.mutateAsync({ year: year as number, id, data: request });
        const moved = saved.id !== id || saved.year !== year;
        snackbar.success(moved ? `DDT salvato: numero interno ${saved.id}/${saved.year}` : 'DDT salvato');
        if (saved.warning) snackbar.warning(saved.warning);
        if (moved) navigate(receivedDdtLink(saved), { replace: true });
      }
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare il DDT.'));
    } finally {
      setChecking(false);
    }
  });

  const choosePdf = (event: ChangeEvent<HTMLInputElement>) => {
    setNewPdf(event.target.files?.[0] ?? null);
    event.target.value = '';
  };

  if (ddtQuery.isError || lookupsQuery.isError || (!isNew && ddtQuery.isSuccess && !ddt)) {
    const failed = ddtQuery.isError || lookupsQuery.isError;
    return (
      <PageContainer>
        <Alert severity={failed ? 'error' : 'warning'}>
          {failed ? 'Non sono riuscito a caricare il DDT.' : 'DDT non trovato.'}
        </Alert>
      </PageContainer>
    );
  }

  const canSave = isNew ? !!permission?.canInsert : !!permission?.canEdit;
  const status = ddt ? RECEIVED_DDT_STATUSES[ddt.status] : null;

  return (
    <PageContainer>
      <FormProvider {...form}>
        <Stack component="form" spacing={2.5} onSubmit={submit} sx={{ pb: 10 }}>
          <DetailPageHeader
            backTo={RouteConfig.ReceivedDdtList.buildLink()}
            title={
              isNew ? 'Nuovo DDT ricevuto' : ddt ? `${receivedDdtLabel(ddt)} ricevuto` : `DDT ricevuto ${id}/${year}`
            }
            badges={
              ddt && status ? (
                <>
                  <Chip size="small" label={status.label} color={status.color} />
                  <Chip size="small" variant="outlined" label={`Interno ${ddt.id}/${ddt.year}`} />
                  {ddt.isAnomalous ? <Chip size="small" color="error" variant="outlined" label="Anomalo" /> : null}
                  {ddt.invoiceId ? (
                    <Chip size="small" variant="outlined" label={`Fattura ${ddt.invoiceId}/${ddt.invoiceYear}`} />
                  ) : null}
                </>
              ) : null
            }
            actions={
              ddt ? (
                <ReceivedDdtActions
                  ddt={ddt}
                  disabled={isDirty}
                  onDeleted={() => navigate(RouteConfig.ReceivedDdtList.buildLink(), { replace: true })}
                />
              ) : isNew ? (
                newPdf ? (
                  <Chip
                    icon={<AttachFile />}
                    label={newPdf.name}
                    onDelete={() => setNewPdf(null)}
                    deleteIcon={<Close />}
                  />
                ) : (
                  <Button variant="outlined" startIcon={<AttachFile />} onClick={() => pdfInput.current?.click()}>
                    Allega PDF
                  </Button>
                )
              ) : null
            }
          />
          <input ref={pdfInput} type="file" accept="application/pdf" hidden onChange={choosePdf} />

          {!initialValues || !lookups ? (
            <Stack sx={{ alignItems: 'center', py: 6 }}>
              <CircularProgress />
            </Stack>
          ) : (
            <>
              <ReceivedDdtHeaderCard isNew={isNew} year={year} lookups={lookups} />
              <ReceivedDdtRowsCard
                lookups={lookups}
                showPrices={!!permission?.canPrices}
                showTotals={!!permission?.canTotals}
              />
              <ReceivedDdtDocumentsCard savedDocuments={ddt?.documents ?? []} />
              <ReceivedDdtTransportCard lookups={lookups} />
            </>
          )}

          {initialValues && canSave && (isNew || isDirty) ? (
            <FormSaveBar
              saving={checking || createMutation.isPending || saveMutation.isPending}
              cancelLabel={isNew ? 'Annulla' : 'Annulla modifiche'}
              submitLabel={isNew ? 'Inserisci DDT' : 'Salva DDT'}
              onCancel={() => (isNew ? navigate(RouteConfig.ReceivedDdtList.buildLink()) : form.reset(initialValues))}
            />
          ) : null}
        </Stack>
      </FormProvider>
    </PageContainer>
  );
};

export default ReceivedDdtEditorView;
