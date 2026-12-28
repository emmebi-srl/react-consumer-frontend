import { MenuItem, SxProps, TextField, Theme } from '@mui/material';
import { Controller, FieldPath, useFormContext } from 'react-hook-form';
import { ReceivedDdtFormValues } from '../receivedDdtFormValues';

interface Props {
  name: FieldPath<ReceivedDdtFormValues>;
  label: string;
  options: { id: number | string; name?: string | null }[];
  /** Text of the empty choice; without it the value is required. */
  emptyLabel?: string;
  disabled?: boolean;
  helperText?: React.ReactNode;
  /** In place of the plain change of the value. */
  onSelect?: (value: string) => void;
  sx?: SxProps<Theme>;
}

/** Select of the form. A saved value that is no longer among the choices stays visible. */
const LookupField: React.FC<Props> = ({ name, label, options, emptyLabel, disabled, helperText, onSelect, sx }) => {
  const { control } = useFormContext<ReceivedDdtFormValues>();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => {
        const value = field.value as string | number;
        const isUnknown = value !== '' && !options.some((option) => option.id === value);
        return (
          <TextField
            {...field}
            value={value}
            onChange={(event) => (onSelect ? onSelect(event.target.value) : field.onChange(event))}
            select
            size="small"
            label={label}
            required={emptyLabel === undefined}
            disabled={disabled}
            helperText={helperText}
            sx={sx}
          >
            {emptyLabel === undefined ? null : <MenuItem value="">{emptyLabel}</MenuItem>}
            {isUnknown ? <MenuItem value={value}>{value}</MenuItem> : null}
            {options.map((option) => (
              <MenuItem key={option.id} value={option.id}>
                {option.name || option.id}
              </MenuItem>
            ))}
          </TextField>
        );
      }}
    />
  );
};

export default LookupField;
