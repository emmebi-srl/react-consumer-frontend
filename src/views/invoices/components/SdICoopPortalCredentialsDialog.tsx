import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useSaveSdICoopPortalCredentials } from '~/proxies/aries-proxy/invoices';
import { SdICoopPortalDownload, SdICoopPortalProfile } from '~/types/aries-proxy/invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';

const PROFILES: { value: SdICoopPortalProfile; label: string }[] = [
  { value: 'Company', label: "Incaricato dell'azienda" },
  { value: 'Delegation', label: "Intermediario delegato dall'azienda" },
  { value: 'Self', label: "Me stesso (credenziali dell'azienda o ditta individuale)" },
];

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

/** yyyy-MM-dd as unix seconds at noon, so the server never sees the day before. */
const isoToUnix = (value: string) => Math.floor(new Date(`${value}T12:00:00`).getTime() / 1000);

const unixToIso = (value?: number | null) => {
  if (!value) return '';
  const date = new Date(value * 1000);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

interface Props {
  download: SdICoopPortalDownload;
  /**
   * Only the new password (and PIN) for the saved user: the renewal every 90 days, from the banner over the supplier
   * invoices. Ignored when no credentials are saved.
   */
  quick?: boolean;
  onClose: () => void;
}

/**
 * Fisconline/Entratel credentials of the download from Fatture e Corrispettivi. Password and PIN are never shown again:
 * empty fields keep the saved ones. Saving starts a download, which checks them.
 */
const SdICoopPortalCredentialsDialog = ({ download, quick = false, onClose }: Props) => {
  const snackbar = useSnackbar();
  const saveMutation = useSaveSdICoopPortalCredentials();
  const saved = download.credentials?.configured ? download.credentials : null;
  const [full, setFull] = useState(!quick || !saved);
  const [profile, setProfile] = useState<SdICoopPortalProfile>(saved?.profile ?? 'Company');
  const [userName, setUserName] = useState(saved?.userName ?? '');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [companyTaxCode, setCompanyTaxCode] = useState(saved?.companyTaxCode ?? '');
  const [intermediaryTaxCode, setIntermediaryTaxCode] = useState(saved?.intermediaryTaxCode ?? '');
  const [vatNumber, setVatNumber] = useState(saved?.vatNumber ?? '');
  // The renewal is a new password: changed today unless told otherwise.
  const [passwordChangedOn, setPasswordChangedOn] = useState(
    (quick ? '' : unixToIso(saved?.passwordChangedAt)) || todayIso(),
  );
  const [error, setError] = useState<string>();

  const passwordChanges = !!password;
  const canSave = full
    ? !!userName.trim() &&
      (!!saved || (!!password && !!pin.trim())) &&
      (profile === 'Self' || !!companyTaxCode.trim()) &&
      (profile !== 'Delegation' || !!intermediaryTaxCode.trim())
    : !!password && !!passwordChangedOn;

  const save = async () => {
    setError(undefined);
    try {
      const result = await saveMutation.mutateAsync({
        userName: userName.trim(),
        password: password || undefined,
        pin: pin.trim() || undefined,
        profile,
        companyTaxCode: profile === 'Self' ? null : companyTaxCode.trim().toUpperCase(),
        intermediaryTaxCode: profile === 'Delegation' ? intermediaryTaxCode.trim().toUpperCase() : null,
        vatNumber: vatNumber.trim() || null,
        passwordChangedOn: passwordChangedOn ? isoToUnix(passwordChangedOn) : null,
      });
      snackbar.success(result.message || 'Credenziali salvate');
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Credenziali non salvate.'));
    }
  };

  const passwordFields = (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
      <TextField
        size="small"
        type="password"
        label={full ? 'Password' : 'Nuova password'}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="new-password"
        placeholder={saved && full ? 'Invariata' : undefined}
        required={!saved || !full}
        autoFocus={!full}
      />
      <TextField
        size="small"
        type="password"
        label="PIN"
        value={pin}
        onChange={(event) => setPin(event.target.value)}
        autoComplete="new-password"
        placeholder={saved ? 'Invariato' : undefined}
        required={!saved}
      />
    </Box>
  );

  const changedOnField = (
    <TextField
      size="small"
      type="date"
      label="Data del cambio password"
      value={passwordChangedOn}
      onChange={(event) => setPasswordChangedOn(event.target.value)}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayIso() } }}
      helperText={
        passwordChanges || !saved || !full
          ? 'Da qui si calcolano i 90 giorni di validità della password.'
          : 'Si aggiorna inserendo la nuova password.'
      }
    />
  );

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{full ? 'Credenziali Fisconline/Entratel' : 'Aggiorna password Fisconline/Entratel'}</DialogTitle>
      <DialogContent>
        {full ? (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Servono per entrare in Fatture e Corrispettivi e scaricare ogni giorno le fatture ricevute. Password e PIN
              restano cifrati sul server e non vengono più mostrati. La password Fisconline/Entratel scade ogni 90
              giorni: dopo averla cambiata sul sito dell&apos;Agenzia delle Entrate va inserita anche qui.
            </Typography>
            <TextField
              select
              size="small"
              label="Utenza di lavoro"
              value={profile}
              onChange={(event) => setProfile(event.target.value as SdICoopPortalProfile)}
            >
              {PROFILES.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="Nome utente (codice fiscale Fisconline o utente Entratel)"
              value={userName}
              onChange={(event) => setUserName(event.target.value)}
              autoComplete="off"
              required
            />
            {passwordFields}
            {changedOnField}
            {profile !== 'Self' ? (
              <TextField
                size="small"
                label="Codice fiscale dell'azienda"
                value={companyTaxCode}
                onChange={(event) => setCompanyTaxCode(event.target.value)}
                required
              />
            ) : null}
            {profile === 'Delegation' ? (
              <TextField
                size="small"
                label="Codice fiscale dell'intermediario"
                value={intermediaryTaxCode}
                onChange={(event) => setIntermediaryTaxCode(event.target.value)}
                required
              />
            ) : null}
            <TextField
              size="small"
              label="Partita IVA"
              value={vatNumber}
              onChange={(event) => setVatNumber(event.target.value.replace(/[^0-9]/g, ''))}
              helperText="Solo se l'azienda ha più partite IVA"
            />
            {error ? <Alert severity="error">{error}</Alert> : null}
          </Stack>
        ) : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Cambia prima la password sul sito dell&apos;Agenzia delle Entrate, poi inseriscila qui: lo scarico delle
              fatture ricevute riparte con la nuova password per altri 90 giorni.
            </Typography>
            <Typography variant="body2">
              Utente <strong>{saved?.userName ?? '-'}</strong>
              {saved?.companyTaxCode ? ` per ${saved.companyTaxCode}` : ''}
              {saved?.passwordExpiresAt
                ? `, password attuale valida fino al ${getStringDateByUnixtimestamp(saved.passwordExpiresAt)}`
                : ''}
              .
            </Typography>
            {passwordFields}
            {changedOnField}
            {error ? <Alert severity="error">{error}</Alert> : null}
            <Box>
              <Button size="small" onClick={() => setFull(true)}>
                Modifica anche utente e azienda
              </Button>
            </Box>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saveMutation.isPending}>
          Annulla
        </Button>
        <Button
          variant="contained"
          disabled={!canSave || saveMutation.isPending}
          startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
          onClick={() => void save()}
        >
          Salva e verifica
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SdICoopPortalCredentialsDialog;
