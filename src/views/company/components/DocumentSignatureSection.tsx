import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useDocumentSignatureSettings, useSaveDocumentSignatureSettings } from '~/proxies/aries-proxy/company';
import { useCustomerTypes } from '~/proxies/aries-proxy/customers';
import { getApiErrorMessage } from '~/utils/api-error-utils';

/**
 * "Firma digitale dei documenti": which customer types need signed documents. The user signs them by hand
 * (ManualSignatureModal). Used today by the e-invoices sent to the SdI; saved on its own.
 */
const DocumentSignatureSection = () => {
  const snackbar = useSnackbar();
  const settingsQuery = useDocumentSignatureSettings();
  const typesQuery = useCustomerTypes();
  const saveMutation = useSaveDocumentSignatureSettings();
  const [typeIds, setTypeIds] = useState<number[]>([]);

  const settings = settingsQuery.data;
  useEffect(() => {
    if (!settings) return;
    setTypeIds(settings.requiredCustomerTypeIds);
  }, [settings]);

  const publicAdministrationId = settings?.publicAdministrationCustomerTypeId;
  const dirty = !!settings && [...typeIds].sort().join(',') !== [...settings.requiredCustomerTypeIds].sort().join(',');

  const toggleType = (id: number, checked: boolean) =>
    setTypeIds((current) => (checked ? [...current, id] : current.filter((value) => value !== id)));

  const save = async () => {
    try {
      await saveMutation.mutateAsync({ requiredCustomerTypeIds: typeIds });
      snackbar.success('Impostazioni di firma salvate');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Impostazioni di firma non salvate.'));
    }
  };

  return (
    <Paper sx={{ p: 2, borderRadius: 1 }} variant="outlined">
      <Stack spacing={2}>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Firma digitale dei documenti
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Le fatture elettroniche verso la pubblica amministrazione e verso i tipi cliente scelti qui sotto vanno
            firmate digitalmente: all&apos;invio al SdI si scarica il file, lo si firma con il proprio programma di
            firma (Dike, ArubaSign, FirmaCerta...) e si carica il file .p7m.
          </Typography>
        </Box>

        {settingsQuery.isError ? (
          <Alert severity="error">
            {getApiErrorMessage(settingsQuery.error, 'Impostazioni di firma non disponibili.')}
          </Alert>
        ) : !settings ? (
          <Skeleton variant="rounded" height={120} />
        ) : (
          <>
            <FormControl>
              <FormLabel>Tipi cliente che richiedono documenti firmati</FormLabel>
              {typesQuery.data ? (
                <FormGroup sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
                  {typesQuery.data.types.map((type) => {
                    const isPublicAdministration = type.id === publicAdministrationId;
                    return (
                      <FormControlLabel
                        key={type.id}
                        control={
                          <Checkbox
                            checked={isPublicAdministration || typeIds.includes(type.id)}
                            disabled={isPublicAdministration}
                            onChange={(event) => toggleType(type.id, event.target.checked)}
                          />
                        }
                        label={isPublicAdministration ? `${type.name} (sempre)` : type.name}
                      />
                    );
                  })}
                </FormGroup>
              ) : (
                <Skeleton variant="rounded" height={60} />
              )}
            </FormControl>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button
                disabled={!dirty || saveMutation.isPending}
                onClick={() => setTypeIds(settings.requiredCustomerTypeIds)}
              >
                Annulla
              </Button>
              <Button
                variant="contained"
                disabled={!dirty || saveMutation.isPending}
                startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
                onClick={() => void save()}
              >
                Salva
              </Button>
            </Box>
          </>
        )}
      </Stack>
    </Paper>
  );
};

export default DocumentSignatureSection;
