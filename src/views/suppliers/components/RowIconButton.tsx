import { ReactNode } from 'react';
import { IconButton, Tooltip } from '@mui/material';

/** Icon action at the end of a row. */
const RowIconButton: React.FC<{ title: string; onClick: () => void; children: ReactNode }> = ({
  title,
  onClick,
  children,
}) => (
  <Tooltip title={title}>
    <IconButton size="small" aria-label={title} onClick={onClick}>
      {children}
    </IconButton>
  </Tooltip>
);

export default RowIconButton;
