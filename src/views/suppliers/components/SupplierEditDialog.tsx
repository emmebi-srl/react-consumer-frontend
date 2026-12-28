import { FormEvent, ReactNode } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useMutateSupplierDetail } from '~/proxies/aries-proxy/suppliers';
import { getApiErrorMessage } from '~/utils/api-error-utils';

interface Props {
  title: string;
  successText: string;
  /** Validates the form and calls `save` with the request to send. */
  onSubmit: (save: (request: () => Promise<unknown>) => Promise<void>) => (event: FormEvent) => unknown;
  onClose: () => void;
  children: ReactNode;
}

/** Dialog that adds or edits a row of a supplier sub-table: it stays open, with the reason, when the save fails. */
const SupplierEditDialog: React.FC<Props> = ({ title, successText, onSubmit, onClose, children }) => {
  const snackbar = useSnackbar();
  const mutation = useMutateSupplierDetail();

  const save = async (request: () => Promise<unknown>) => {
    try {
      await mutation.mutateAsync(request);
      snackbar.success(successText);
      onClose();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare'));
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <Stack component="form" noValidate onSubmit={(event) => void onSubmit(save)(event)} sx={{ minHeight: 0 }}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2, pt: 1 }}>
            {children}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Annulla
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            Salva
          </Button>
        </DialogActions>
      </Stack>
    </Dialog>
  );
};

export default SupplierEditDialog;
