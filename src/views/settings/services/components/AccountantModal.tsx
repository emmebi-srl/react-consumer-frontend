import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { format } from 'date-fns';
import { Controller, useForm } from 'react-hook-form';
import z from 'zod';
import { ModalProps } from '~/modals/Modal';
import { Accountant, AccountantSaveRequest } from '~/types/aries-proxy/service-settings';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';

const emailList = z
  .string()
  .trim()
  .min(1, 'Indicare almeno un indirizzo')
  .max(255, 'Massimo 255 caratteri')
  .refine(
    (value) =>
      value
        .split(/[;,]/)
        .map((item) => item.trim())
        .filter(Boolean)
        .every((item) => z.email().safeParse(item).success),
    'Indirizzi non validi: separali con ";"',
  );

const AccountantSchema = z.object({
  name: z.string().trim().min(1, 'Indicare il nome').max(100, 'Massimo 100 caratteri'),
  email: emailList,
  isActive: z.boolean(),
  sendFromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data non valida'),
  notes: z.string().trim().max(500, 'Massimo 500 caratteri'),
});

type AccountantFormValues = z.infer<typeof AccountantSchema>;

interface AccountantModalProps extends ModalProps {
  accountant?: Accountant;
  closeModal: (props?: { action: 'SAVE'; model: AccountantSaveRequest } | { action: 'CLOSE' }) => void;
}

const today = () => format(new Date(), 'yyyy-MM-dd');

const AccountantModal = ({ accountant, closeModal }: AccountantModalProps) => {
  const form = useForm<AccountantFormValues>({
    resolver: zodResolver(AccountantSchema),
    defaultValues: {
      name: accountant?.name ?? '',
      email: accountant?.email ?? '',
      isActive: accountant?.isActive ?? true,
      sendFromDate: accountant
        ? format(getDateByUnixtimestamp({ unixTimestamp: accountant.sendFromDate }), 'yyyy-MM-dd')
        : today(),
      notes: accountant?.notes ?? '',
    },
  });
  const { errors } = form.formState;
  const close = () => closeModal({ action: 'CLOSE' });
  const submit = form.handleSubmit((values) =>
    closeModal({ action: 'SAVE', model: { ...values, notes: values.notes || null } }),
  );

  return (
    <Dialog open onClose={close} maxWidth="sm" fullWidth>
      <form onSubmit={submit}>
        <DialogTitle>{accountant ? 'Modifica commercialista' : 'Nuovo commercialista'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              {...form.register('name')}
              autoFocus
              label="Nome"
              fullWidth
              error={!!errors.name}
              helperText={errors.name?.message}
            />
            <TextField
              {...form.register('email')}
              label="Email"
              fullWidth
              error={!!errors.email}
              helperText={errors.email?.message ?? 'Più indirizzi separati da ";"'}
            />
            <TextField
              {...form.register('sendFromDate')}
              type="date"
              label="Invia le fatture registrate dal"
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              error={!!errors.sendFromDate}
              helperText={
                errors.sendFromDate?.message ??
                'Le fatture fornitore registrate prima di questa data non vengono inviate.'
              }
            />
            <TextField
              {...form.register('notes')}
              label="Note"
              fullWidth
              multiline
              minRows={2}
              error={!!errors.notes}
              helperText={errors.notes?.message}
            />
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormControlLabel
                  control={<Switch checked={field.value} onChange={(_, checked) => field.onChange(checked)} />}
                  label="Attivo: riceve le nuove fatture fornitore"
                />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Annulla</Button>
          <Button type="submit" variant="contained">
            Salva
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default AccountantModal;
