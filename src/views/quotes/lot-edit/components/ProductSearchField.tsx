import { forwardRef, useState } from 'react';
import { Autocomplete, Box, TextField, Typography } from '@mui/material';
import { useDebounce } from 'use-debounce';
import { useProductsAutocomplete } from '~/proxies/aries-proxy/products';
import { Product } from '~/types/aries-proxy/products';

interface Props {
  label: string;
  /** Called with the chosen product; the field clears itself, ready for the next one. */
  onSelect: (product: Product) => void;
  busy?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** Product search by code, description or supplier code (at least 2 characters). */
const ProductSearchField = forwardRef<HTMLInputElement, Props>(
  ({ label, onSelect, busy, disabled, autoFocus }, ref) => {
    const [searchText, setSearchText] = useState('');
    const [search] = useDebounce(searchText, 300);
    const productsQuery = useProductsAutocomplete(search);

    return (
      <Autocomplete<Product>
        value={null}
        inputValue={searchText}
        options={productsQuery.data ?? []}
        loading={productsQuery.isFetching || busy}
        disabled={disabled}
        filterOptions={(items) => items}
        getOptionLabel={(option) => `${option.productCode} - ${option.description ?? ''}`}
        isOptionEqualToValue={(option, value) => option.productCode === value.productCode}
        noOptionsText={search.trim().length < 2 ? 'Scrivi almeno 2 caratteri' : 'Nessun articolo trovato'}
        loadingText="Ricerca…"
        onInputChange={(_, value, reason) => {
          if (reason === 'input') setSearchText(value);
        }}
        onChange={(_, value) => {
          if (!value) return;
          setSearchText('');
          onSelect(value);
        }}
        sx={{ flexGrow: 1, minWidth: 260 }}
        renderOption={({ key, ...props }, option) => (
          <Box component="li" key={key} {...props} sx={{ display: 'block !important' }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {option.productCode}
              {option.supplierProductCode ? (
                <Typography component="span" variant="caption" color="text.secondary">
                  {' '}
                  · {option.supplierProductCode}
                </Typography>
              ) : null}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {option.description}
            </Typography>
          </Box>
        )}
        renderInput={(params) => (
          <TextField {...params} inputRef={ref} size="small" label={label} autoFocus={autoFocus} />
        )}
      />
    );
  },
);

ProductSearchField.displayName = 'ProductSearchField';

export default ProductSearchField;
