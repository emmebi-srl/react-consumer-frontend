import {
  Card,
  CardContent,
  CardHeader,
  Checkbox,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Stack,
  TextField,
} from '@mui/material';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import { useModal } from '~/modals/Modal';
import { DDT_ASPECTS, TransportCausalOperation } from '~/types/aries-proxy/ddts';
import { ReceivedDdtLookups } from '~/types/aries-proxy/received-ddts';
import { isProductRow, ReceivedDdtFormValues } from '../receivedDdtFormValues';
import LookupField from './LookupField';

interface InputProps {
  name: 'packages' | 'weight' | 'transportDate' | 'transportTime' | 'pickupDate' | 'pickupTime';
  label: string;
  type?: 'date' | 'time';
  width: number;
}

const FormInput: React.FC<InputProps> = ({ name, label, type, width }) => {
  const { control } = useFormContext<ReceivedDdtFormValues>();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <TextField
          {...field}
          type={type}
          size="small"
          label={label}
          sx={{ width }}
          slotProps={type ? { inputLabel: { shrink: true } } : { htmlInput: { inputMode: 'decimal' } }}
        />
      )}
    />
  );
};

/** Bottom of the Delphi editor: causal and depot, transport, aspect and notes. */
const ReceivedDdtTransportCard: React.FC<{ lookups: ReceivedDdtLookups }> = ({ lookups }) => {
  const modal = useModal();
  const { control, setValue, getValues } = useFormContext<ReceivedDdtFormValues>();
  const causalId = useWatch({ control, name: 'causalId' });
  const defaultDepotId = useWatch({ control, name: 'defaultDepotId' });
  const carrierId = useWatch({ control, name: 'carrierId' });
  const { causals, depotTypes, availableAspects } = lookups;
  const causal = causals.find((item) => item.id === causalId);
  const depotName = (id?: number | null) => depotTypes.find((depot) => depot.id === id)?.name;

  const describeOperation = () => {
    const linkedDepot = depotName(causal?.depotId) ?? 'il magazzino collegato';
    switch (causal?.operation) {
      case TransportCausalOperation.Load:
        return 'Carica la merce nel magazzino di ogni riga.';
      case TransportCausalOperation.Unload:
        return 'Scarica la merce dal magazzino di ogni riga.';
      case TransportCausalOperation.LoadFromDepot:
        return `Carica nel magazzino di ogni riga, scaricando da ${linkedDepot}.`;
      case TransportCausalOperation.UnloadToDepot:
        return `Scarica dal magazzino di ogni riga, caricando ${linkedDepot}.`;
      default:
        return undefined;
    }
  };

  /** The rows follow the new depot only if the user says so, like Delphi. */
  const changeDepot = async (depotId: number | '') => {
    setValue('defaultDepotId', depotId, { shouldDirty: true });
    if (!getValues('rows').some((row) => isProductRow(row) && row.depotId !== depotId)) return;
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Magazzino delle righe',
        text: `Modificare il magazzino su tutte le righe del DDT? Diventa: ${depotName(depotId || null) ?? 'nessuno'}.`,
      },
    });
    if (answer.action !== 'YES') return;
    setValue(
      'rows',
      getValues('rows').map((row) => (isProductRow(row) ? { ...row, depotId, stock: null } : row)),
      { shouldDirty: true },
    );
  };

  const changeCausal = (id: string) => {
    setValue('causalId', id, { shouldDirty: true });
    const depotId = causals.find((item) => item.id === id)?.defaultDepotId || '';
    if (depotId !== defaultDepotId) void changeDepot(depotId);
  };

  return (
    <Card variant="outlined">
      <CardHeader title="Causale e trasporto" slotProps={{ title: { variant: 'subtitle1' } }} />
      <CardContent>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <LookupField
              name="causalId"
              label="Causale trasporto"
              options={causals}
              helperText={describeOperation()}
              onSelect={changeCausal}
              sx={{ flexGrow: 1, minWidth: 240 }}
            />
            <LookupField
              name="defaultDepotId"
              label="Magazzino"
              options={depotTypes.filter((depot) => !depot.isDisabled || depot.id === defaultDepotId)}
              emptyLabel="Nessuno"
              helperText="Proposto sulle nuove righe"
              onSelect={(value) => void changeDepot(value === '' ? '' : Number(value))}
              sx={{ minWidth: 220 }}
            />
            <LookupField
              name="deliveryMethodId"
              label="Porto resa"
              options={lookups.deliveryMethods}
              emptyLabel="Nessuno"
              sx={{ minWidth: 170 }}
            />
            <LookupField
              name="deliveryCareId"
              label="Trasporto a cura"
              options={lookups.deliveryCares}
              emptyLabel="-"
              sx={{ minWidth: 170 }}
            />
          </Stack>

          <Stack direction="row" useFlexGap sx={{ gap: 2, flexWrap: 'wrap' }}>
            <FormInput name="packages" label="Colli" width={100} />
            <FormInput name="weight" label="Peso (kg)" width={120} />
            <LookupField
              name="carrierId"
              label="Vettore"
              options={lookups.carriers}
              emptyLabel="Nessuno"
              sx={{ minWidth: 200 }}
            />
            {/* Without a carrier the times are not saved. */}
            {carrierId !== '' ? (
              <>
                <FormInput name="transportDate" label="Inizio trasporto" type="date" width={170} />
                <FormInput name="transportTime" label="Ora" type="time" width={120} />
                <FormInput name="pickupDate" label="Data ritiro" type="date" width={170} />
                <FormInput name="pickupTime" label="Ora ritiro" type="time" width={120} />
              </>
            ) : null}
          </Stack>

          <Controller
            name="aspects"
            control={control}
            render={({ field }) => (
              <div>
                <FormLabel sx={{ fontSize: 13 }}>Aspetto esteriore dei beni</FormLabel>
                <FormGroup row>
                  {DDT_ASPECTS.filter((aspect) => ((availableAspects | field.value) & aspect.bit) !== 0).map(
                    (aspect) => (
                      <FormControlLabel
                        key={aspect.bit}
                        label={aspect.label}
                        control={
                          <Checkbox
                            checked={(field.value & aspect.bit) !== 0}
                            onChange={(_, checked) =>
                              field.onChange(checked ? field.value | aspect.bit : field.value & ~aspect.bit)
                            }
                          />
                        }
                      />
                    ),
                  )}
                </FormGroup>
              </div>
            )}
          />

          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <Controller
              name="description"
              control={control}
              render={({ field }) => <TextField {...field} label="Note interne" fullWidth multiline minRows={2} />}
            />
            <Controller
              name="footerNote"
              control={control}
              render={({ field }) => <TextField {...field} label="Note piè DDT" fullWidth multiline minRows={2} />}
            />
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default ReceivedDdtTransportCard;
