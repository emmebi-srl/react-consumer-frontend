import { memo } from 'react';
import { InputAdornment, TextField, TextFieldProps } from '@mui/material';
import { isInvalidNumber } from '../lot-edit/lotEditorState';

type Props = Omit<TextFieldProps, 'onChange' | 'value'> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Text after the number (€, %, min). */
  suffix?: string;
  /** Shown in error colour even when the number is valid (e.g. price below cost). */
  warning?: boolean;
};

/** Number input that accepts the Italian comma; right aligned, selects its text on focus for fast overwrite. */
const DecimalField: React.FC<Props> = ({ value, onValueChange, suffix, warning, slotProps, ...props }) => {
  const invalid = isInvalidNumber(value);
  return (
    <TextField
      size="small"
      value={value}
      error={invalid || warning || props.error}
      onChange={(event) => onValueChange(event.target.value)}
      onFocus={(event) => event.target.select()}
      {...props}
      slotProps={{
        ...slotProps,
        htmlInput: {
          inputMode: 'decimal',
          style: { textAlign: 'right' },
          ...(slotProps?.htmlInput as object),
        },
        input: suffix
          ? {
              endAdornment: (
                <InputAdornment position="end" sx={{ ml: 0.5 }}>
                  {suffix}
                </InputAdornment>
              ),
              ...(slotProps?.input as object),
            }
          : slotProps?.input,
      }}
    />
  );
};

export default memo(DecimalField);
