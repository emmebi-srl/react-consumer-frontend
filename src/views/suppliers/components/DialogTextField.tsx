import { ReactNode } from 'react';
import { TextField } from '@mui/material';
import { Control, Controller, FieldPath, FieldValues } from 'react-hook-form';

interface Props<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  width?: number;
  /** Same as the database column: longer texts are refused. */
  maxLength?: number;
  numeric?: boolean;
  /** Error shown when empty. */
  required?: string;
  rows?: number;
  /** Options: makes it a select. */
  children?: ReactNode;
}

/** Text, number or select field of the supplier dialogs. An empty number is ''. */
const DialogTextField = <T extends FieldValues>({
  control,
  name,
  label,
  width = 200,
  maxLength,
  numeric,
  required,
  rows,
  children,
}: Props<T>) => (
  <Controller
    name={name}
    control={control}
    rules={{ validate: (value) => !required || String(value).trim() !== '' || required }}
    render={({ field, fieldState }) => (
      <TextField
        {...field}
        select={!!children}
        type={numeric && !children ? 'number' : undefined}
        multiline={!!rows}
        minRows={rows}
        label={label}
        size="small"
        required={!!required}
        error={!!fieldState.error}
        helperText={fieldState.error?.message}
        slotProps={{ htmlInput: { maxLength } }}
        sx={{ minWidth: width, flex: `1 1 ${width}px` }}
        onChange={(event) => {
          const { value } = event.target;
          field.onChange(numeric && value !== '' ? Number(value) : value);
        }}
      >
        {children}
      </TextField>
    )}
  />
);

export default DialogTextField;
