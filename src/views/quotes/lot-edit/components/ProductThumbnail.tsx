import { memo, useEffect, useState } from 'react';
import { ImageNotSupportedOutlined } from '@mui/icons-material';
import { Box, Skeleton, Tooltip } from '@mui/material';
import { useProductPicture } from '~/proxies/aries-proxy/products';

interface Props {
  productCode: string;
  size?: number;
}

/** Picture of the product, like the Delphi lot grid; bigger on hover. Pictures are cached per product. */
const ProductThumbnail: React.FC<Props> = ({ productCode, size = 56 }) => {
  const pictureQuery = useProductPicture(productCode);
  const [url, setUrl] = useState<string>();

  // Created and revoked in the same effect, so StrictMode's double mount does not leave a revoked URL.
  useEffect(() => {
    if (!pictureQuery.data) {
      setUrl(undefined);
      return;
    }
    const objectUrl = URL.createObjectURL(pictureQuery.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [pictureQuery.data]);

  const frame = {
    width: size,
    height: size,
    borderRadius: 1,
    border: 1,
    borderColor: 'divider',
    bgcolor: 'common.white',
    flexShrink: 0,
  } as const;

  if (pictureQuery.isLoading) return <Skeleton variant="rounded" width={size} height={size} />;

  if (!url)
    return (
      <Tooltip title="Articolo senza foto">
        <Box sx={{ ...frame, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.disabled' }}>
          <ImageNotSupportedOutlined fontSize="small" />
        </Box>
      </Tooltip>
    );

  return (
    <Tooltip
      placement="right"
      slotProps={{ tooltip: { sx: { bgcolor: 'common.white', p: 0.5, boxShadow: 3, maxWidth: 'none' } } }}
      title={
        <Box
          component="img"
          src={url}
          alt={productCode}
          sx={{ display: 'block', width: 260, height: 260, objectFit: 'contain' }}
        />
      }
    >
      <Box component="img" src={url} alt={productCode} sx={{ ...frame, display: 'block', objectFit: 'contain' }} />
    </Tooltip>
  );
};

export default memo(ProductThumbnail);
