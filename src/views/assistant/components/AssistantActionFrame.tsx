import { CheckCircleOutlined } from '@mui/icons-material';
import { Box, Stack, Typography } from '@mui/material';

interface Props {
  title: string;
  /** Once confirmed the frame turns green. */
  done: boolean;
  children: React.ReactNode;
}

/** The box of an action proposed by the assistant, under its answer. */
const AssistantActionFrame: React.FC<Props> = ({ title, done, children }) => (
  <Box
    sx={{
      mt: 1,
      p: 1.5,
      borderRadius: 2,
      border: '1px solid',
      borderColor: done ? 'success.light' : 'primary.light',
      bgcolor: 'background.paper',
    }}
  >
    <Stack spacing={0.75}>
      <Typography variant="subtitle2">{title}</Typography>
      {children}
    </Stack>
  </Box>
);

/** The line that replaces the buttons once the action was confirmed. */
export const AssistantActionDone: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'success.main' }}>
    <CheckCircleOutlined fontSize="small" />
    <Typography variant="body2">{children}</Typography>
  </Stack>
);

/** A "label: value" line of the summary. */
export const AssistantActionField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <Typography variant="body2">
    <strong>{label}:</strong> {children}
  </Typography>
);

export default AssistantActionFrame;
