import { ReactNode, useState } from 'react';
import { Add, Delete, Edit } from '@mui/icons-material';
import { Box, Button, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { InstallmentContactKind } from '~/proxies/aries-proxy/api/invoice-installments';
import {
  useDeleteInstallmentContact,
  useDeleteInvoicePrepayment,
  useInvoicePaymentChannels,
  useSaveInstallmentContact,
  useSaveInvoicePrepayment,
} from '~/proxies/aries-proxy/invoice-installments';
import { usePaymentTypes } from '~/proxies/aries-proxy/payment-types';
import {
  InvoiceInstallmentContact,
  InvoiceInstallmentDetail,
  InvoiceInstallmentPrepayment,
} from '~/types/aries-proxy/invoice-installments';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { parseAmount, todayInputDate, toEuro, toInputDate, toInstallmentKey } from '../installmentHelpers';

interface Option {
  id: number;
  name: string;
}

interface FormValues {
  id: number;
  date: string;
  optionId: number | '';
  /** Amount of a prepayment, notes of a communication. */
  text: string;
}

interface RecordListProps {
  title: string;
  empty: string;
  canEdit: boolean;
  /** Reminders are added by "Sollecita". */
  canAdd?: boolean;
  items: { values: FormValues; primary: ReactNode; secondary?: ReactNode }[];
  optionLabel: string;
  options: Option[];
  textLabel?: string;
  multiline?: boolean;
  /** Message of an invalid form, or null. */
  validate?: (values: FormValues) => string | null;
  onSave: (values: FormValues & { optionId: number }) => Promise<unknown>;
  onDelete: (id: number) => Promise<unknown>;
}

const RecordList: React.FC<RecordListProps> = (props) => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const [form, setForm] = useState<FormValues | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      setForm(null);
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare.'));
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!form) return;
    const { optionId } = form;
    if (!form.date) return snackbar.error('Indicare la data.');
    if (optionId === '') return snackbar.error(`Indicare: ${props.optionLabel.toLowerCase()}.`);
    const error = props.validate?.(form);
    if (error) return snackbar.error(error);
    void run(() => props.onSave({ ...form, optionId }));
  };

  const remove = async (id: number) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: { title: props.title, text: "Confermi l'eliminazione?" },
    });
    if (answer.action === 'YES') await run(() => props.onDelete(id));
  };

  return (
    <Stack spacing={1}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="subtitle2">{props.title}</Typography>
        {props.canEdit && props.canAdd ? (
          <Button
            size="small"
            startIcon={<Add />}
            onClick={() => setForm({ id: 0, date: todayInputDate(), optionId: '', text: '' })}
          >
            Aggiungi
          </Button>
        ) : null}
      </Stack>
      {props.items.length ? null : (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {props.empty}
        </Typography>
      )}
      {props.items.map((item) => (
        <Stack key={item.values.id} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2">{item.primary}</Typography>
            {item.secondary ? (
              <Typography
                variant="body2"
                sx={{ color: 'text.secondary', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
              >
                {item.secondary}
              </Typography>
            ) : null}
          </Box>
          {props.canEdit ? (
            <>
              <IconButton size="small" aria-label="Modifica" disabled={busy} onClick={() => setForm(item.values)}>
                <Edit fontSize="small" />
              </IconButton>
              <IconButton size="small" aria-label="Elimina" disabled={busy} onClick={() => void remove(item.values.id)}>
                <Delete fontSize="small" />
              </IconButton>
            </>
          ) : null}
        </Stack>
      ))}
      {form ? (
        <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', pt: 1 }}>
          <TextField
            size="small"
            type="date"
            label="Data"
            value={form.date}
            onChange={(event) => setForm({ ...form, date: event.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            select
            size="small"
            label={props.optionLabel}
            value={form.optionId}
            onChange={(event) => setForm({ ...form, optionId: Number(event.target.value) })}
            sx={{ minWidth: 170 }}
          >
            {props.options.map((option) => (
              <MenuItem key={option.id} value={option.id}>
                {option.name}
              </MenuItem>
            ))}
          </TextField>
          {props.textLabel ? (
            <TextField
              size="small"
              label={props.textLabel}
              value={form.text}
              multiline={props.multiline}
              onChange={(event) => setForm({ ...form, text: event.target.value })}
              sx={{ flex: props.multiline ? '1 1 100%' : '0 1 130px' }}
            />
          ) : null}
          <Button size="small" variant="contained" disabled={busy} onClick={save}>
            Salva
          </Button>
          <Button size="small" disabled={busy} onClick={() => setForm(null)}>
            Annulla
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );
};

/** Prepayments, communications and reminders of an installment (TFPaymentAccounts, TFPaymentComunications). */
const InstallmentDetail: React.FC<{ detail: InvoiceInstallmentDetail; canEdit: boolean }> = ({ detail, canEdit }) => {
  const key = toInstallmentKey(detail.installment);
  const paymentTypes = usePaymentTypes().data?.paymentTypes ?? [];
  const channels = useInvoicePaymentChannels().data ?? [];
  const savePrepayment = useSaveInvoicePrepayment(key);
  const deletePrepayment = useDeleteInvoicePrepayment(key);
  const saveCommunication = useSaveInstallmentContact(key, 'communications');
  const deleteCommunication = useDeleteInstallmentContact(key, 'communications');
  const saveReminder = useSaveInstallmentContact(key, 'reminders');
  const deleteReminder = useDeleteInstallmentContact(key, 'reminders');

  const toPrepaymentItem = (prepayment: InvoiceInstallmentPrepayment) => ({
    values: {
      id: prepayment.prepaymentId,
      date: toInputDate(prepayment.date),
      optionId: prepayment.paymentTypeId ?? ('' as const),
      text: String(prepayment.amount).replace('.', ','),
    },
    primary: `${getStringDateByUnixtimestamp(prepayment.date) || '-'} · ${toEuro(prepayment.amount)}`,
    secondary: paymentTypes.find((type) => type.id === prepayment.paymentTypeId)?.name,
  });

  const toContactItem = (contact: InvoiceInstallmentContact) => ({
    values: {
      id: contact.id,
      date: toInputDate(contact.date),
      optionId: contact.channelId ?? ('' as const),
      text: contact.notes ?? '',
    },
    primary: [getStringDateByUnixtimestamp(contact.date), contact.channel].filter(Boolean).join(' · '),
    secondary: contact.notes,
  });

  const toContactRequest = (kind: InstallmentContactKind, values: FormValues & { optionId: number }) => ({
    id: values.id,
    data: {
      date: values.date,
      channelId: values.optionId,
      notes: kind === 'communications' ? values.text : undefined,
    },
  });

  return (
    <Stack spacing={2.5}>
      <RecordList
        title="Acconti"
        empty="Nessun acconto"
        canEdit={canEdit && !detail.installment.isTemporaryCondition}
        canAdd={!detail.installment.paidAt}
        items={detail.prepayments.map(toPrepaymentItem)}
        optionLabel="Tipo pagamento"
        options={paymentTypes}
        textLabel="Importo"
        validate={(values) => (parseAmount(values.text) ? null : "Indicare l'importo.")}
        onSave={(values) =>
          savePrepayment.mutateAsync({
            id: values.id,
            data: { amount: parseAmount(values.text) ?? 0, date: values.date, paymentTypeId: values.optionId },
          })
        }
        onDelete={(id) => deletePrepayment.mutateAsync(id)}
      />
      <RecordList
        title="Comunicazioni"
        empty="Nessuna comunicazione"
        canEdit={canEdit}
        canAdd
        items={detail.communications.map(toContactItem)}
        optionLabel="Tramite"
        options={channels}
        textLabel="Note"
        multiline
        onSave={(values) => saveCommunication.mutateAsync(toContactRequest('communications', values))}
        onDelete={(id) => deleteCommunication.mutateAsync(id)}
      />
      <RecordList
        title="Solleciti"
        empty="Nessun sollecito"
        canEdit={canEdit}
        items={detail.reminders.map(toContactItem)}
        optionLabel="Tramite"
        options={channels}
        onSave={(values) => saveReminder.mutateAsync(toContactRequest('reminders', values))}
        onDelete={(id) => deleteReminder.mutateAsync(id)}
      />
    </Stack>
  );
};

export default InstallmentDetail;
