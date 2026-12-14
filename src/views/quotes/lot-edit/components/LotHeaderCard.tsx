import { Box, Chip, FormControlLabel, MenuItem, Paper, Stack, Switch, TextField, Typography } from '@mui/material';
import { useCustomerSystems } from '~/proxies/aries-proxy/systems';
import { QuoteExclusion } from '~/types/aries-proxy/quotes';
import { LotHeader } from '../lotEditorState';

interface Props {
  header: LotHeader;
  customerId?: number | null;
  exclusions: QuoteExclusion[];
  readOnly: boolean;
  nameError: boolean;
  onChange: (patch: Partial<LotHeader>) => void;
}

/** Name, optional flag, customer system, exclusions and footer note of the lot. */
const LotHeaderCard: React.FC<Props> = ({ header, customerId, exclusions, readOnly, nameError, onChange }) => {
  const systemsQuery = useCustomerSystems(customerId);
  const systems = systemsQuery.data ?? [];
  const selectedMissing = header.system && !systems.some((system) => system.id === header.system?.id);

  const toggleExclusion = (id: number) =>
    onChange({
      exclusionIds: header.exclusionIds.includes(id)
        ? header.exclusionIds.filter((item) => item !== id)
        : [...header.exclusionIds, id],
    });

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'flex-start' } }}>
          <TextField
            label="Nome lotto"
            required
            value={header.lotName}
            disabled={readOnly}
            error={nameError}
            helperText={
              nameError ? 'Il nome del lotto è obbligatorio' : 'Es. Impianto antintrusione, Videosorveglianza'
            }
            onChange={(event) => onChange({ lotName: event.target.value })}
            sx={{ flex: 2 }}
            size="small"
          />
          <TextField
            select
            label="Impianto del cliente"
            value={header.system?.id ?? ''}
            disabled={readOnly || !customerId}
            helperText={
              !customerId
                ? 'La revisione non ha un cliente'
                : systemsQuery.isLoading
                  ? 'Caricamento impianti…'
                  : systems.length === 0
                    ? 'Il cliente non ha impianti'
                    : 'Facoltativo: collega il lotto a un impianto esistente'
            }
            onChange={(event) => {
              const id = Number(event.target.value);
              const system = systems.find((item) => item.id === id);
              onChange({ system: system ? { id, name: `${system.id} · ${system.description}` } : null });
            }}
            sx={{ flex: 2 }}
            size="small"
          >
            <MenuItem value="">
              <em>Nessun impianto</em>
            </MenuItem>
            {selectedMissing && header.system ? (
              <MenuItem value={header.system.id}>{header.system.name}</MenuItem>
            ) : null}
            {systems.map((system) => (
              <MenuItem key={system.id} value={system.id}>
                <Box>
                  <Typography variant="body2">
                    {system.id} · {system.description || system.typeDescription}
                  </Typography>
                  {system.destination ? (
                    <Typography variant="caption" color="text.secondary">
                      {system.destination.street} · {system.destination.municipality}
                    </Typography>
                  ) : null}
                </Box>
              </MenuItem>
            ))}
          </TextField>
          <FormControlLabel
            sx={{ flex: 1, minWidth: 180, mt: { md: 0.5 } }}
            control={
              <Switch
                checked={header.optional}
                disabled={readOnly}
                onChange={(event) => onChange({ optional: event.target.checked })}
              />
            }
            label={
              <Box>
                <Typography variant="body2">Optional</Typography>
                <Typography variant="caption" color="text.secondary">
                  Stampato come voce facoltativa
                </Typography>
              </Box>
            }
          />
        </Stack>

        {exclusions.length ? (
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Esclusioni{' '}
              <Typography component="span" variant="caption" color="text.secondary">
                · stampate sotto il lotto ({header.exclusionIds.length} selezionate)
              </Typography>
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {exclusions.map((exclusion) => {
                const selected = header.exclusionIds.includes(exclusion.id);
                return (
                  <Chip
                    key={exclusion.id}
                    label={exclusion.name}
                    color={selected ? 'primary' : 'default'}
                    variant={selected ? 'filled' : 'outlined'}
                    onClick={readOnly ? undefined : () => toggleExclusion(exclusion.id)}
                    disabled={readOnly && !selected}
                    aria-pressed={selected}
                  />
                );
              })}
            </Box>
          </Box>
        ) : null}

        <TextField
          label="Note a piè di lotto"
          multiline
          minRows={2}
          value={header.note}
          disabled={readOnly}
          onChange={(event) => onChange({ note: event.target.value })}
          size="small"
        />
      </Stack>
    </Paper>
  );
};

export default LotHeaderCard;
