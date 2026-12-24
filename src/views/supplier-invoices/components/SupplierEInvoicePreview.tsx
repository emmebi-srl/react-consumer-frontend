import { Alert, Box, CircularProgress, Stack } from '@mui/material';
import { useSupplierEInvoiceHtml } from '~/proxies/aries-proxy/supplier-invoices';
import { SupplierEInvoiceSource } from '~/types/aries-proxy/supplier-invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';

/**
 * Electronic invoice with the official stylesheet, applied by the server. The content comes from the supplier: the
 * frame is sandboxed, without scripts. It fills the height of its flex container.
 */
const SupplierEInvoicePreview: React.FC<{ source: SupplierEInvoiceSource }> = ({ source }) => {
  const { data, error, isLoading } = useSupplierEInvoiceHtml(source);

  if (error)
    return (
      <Alert severity="warning" sx={{ m: 2, alignSelf: 'flex-start' }}>
        {getApiErrorMessage(error, 'Non è stato possibile visualizzare la fattura elettronica.')}
      </Alert>
    );
  if (isLoading || !data)
    return (
      <Stack sx={{ alignItems: 'center', flex: 1, py: 6 }}>
        <CircularProgress />
      </Stack>
    );
  return (
    <Box
      component="iframe"
      sandbox=""
      srcDoc={data.html}
      title={`Fattura elettronica ${data.fileName}`}
      sx={{ border: 0, flex: 1, width: '100%', bgcolor: 'common.white' }}
    />
  );
};

export default SupplierEInvoicePreview;
