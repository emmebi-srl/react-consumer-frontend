import { Alert, AlertTitle, Box, Stack, Typography } from '@mui/material';
import { InvoiceSdIStatus } from '~/types/aries-proxy/invoices';
import { getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';
import { getSdIFixOwnerLabel, getSdIStatusLabel, getSdIStatusSeverity } from './sdiStatus';

interface Props {
  status: InvoiceSdIStatus;
}

/** SdI state of the invoice and, after a rejection, the AI analysis (Delphi TInvoiceSdIPrints.DescribeStatus). */
const InvoiceSdIStatusAlert: React.FC<Props> = ({ status }) => {
  if (!status.statusCode) return null;

  const diagnosis = status.diagnosis;
  const rejected = status.statusCode === 'rejected' || status.statusCode === 'refused';

  return (
    <Alert severity={getSdIStatusSeverity(status.statusCode)}>
      <AlertTitle>
        Stato SdI: {getSdIStatusLabel(status.statusCode)}
        {status.statusDate ? ` (${getStringDateTimeByUnixtimestamp(status.statusDate)})` : ''}
      </AlertTitle>
      <Stack spacing={0.5}>
        {status.fileName ? <Typography variant="body2">File: {status.fileName}</Typography> : null}
        {status.sdiIdentifier ? (
          <Typography variant="body2">Identificativo SdI: {status.sdiIdentifier}</Typography>
        ) : null}
        {status.message ? (
          <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
            {status.message}
          </Typography>
        ) : null}
        {diagnosis ? (
          <Box sx={{ pt: 1 }}>
            <Typography variant="subtitle2">Analisi dello scarto</Typography>
            {diagnosis.message ? <Typography variant="body2">{diagnosis.message}</Typography> : null}
            {diagnosis.whatToFix ? (
              <Typography variant="body2">
                <strong>Cosa correggere:</strong> {diagnosis.whatToFix}
              </Typography>
            ) : null}
            {diagnosis.fixOwner ? (
              <Typography variant="body2">
                <strong>Chi deve intervenire:</strong> {getSdIFixOwnerLabel(diagnosis.fixOwner)}
              </Typography>
            ) : null}
            {diagnosis.problems?.length ? (
              <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                {diagnosis.problems.map((problem, index) => (
                  <li key={`${problem.errorCode ?? ''}-${index}`}>
                    <Typography variant="body2">
                      {problem.errorCode ? `[${problem.errorCode}] ` : ''}
                      {problem.whatIsWrong}
                    </Typography>
                    {problem.howToFix ? (
                      <Typography variant="body2" color="text.secondary">
                        Correzione: {problem.howToFix}
                      </Typography>
                    ) : null}
                  </li>
                ))}
              </Box>
            ) : null}
          </Box>
        ) : rejected ? (
          <Typography variant="body2">L&apos;analisi automatica dello scarto non è ancora disponibile.</Typography>
        ) : null}
      </Stack>
    </Alert>
  );
};

export default InvoiceSdIStatusAlert;
