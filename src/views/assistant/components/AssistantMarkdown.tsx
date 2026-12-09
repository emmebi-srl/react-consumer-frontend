import { Box, Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { memo } from 'react';
import Markdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

const Heading: React.FC<React.PropsWithChildren> = ({ children }) => (
  <Typography
    variant="subtitle2"
    component="p"
    sx={{ mt: 1.25, mb: 0.5, fontWeight: 600, '&:first-of-type': { mt: 0 } }}
  >
    {children}
  </Typography>
);

/**
 * Markdown of the assistant answers (GitHub flavour: tables, lists, bold...).
 * Raw HTML is never rendered (react-markdown default) and images are shown as their text only: the answer can
 * repeat text found in customer data, and an image would be loaded without any click (a way to send data out).
 */
const components: Components = {
  p: ({ children }) => (
    <Typography
      variant="body2"
      component="p"
      sx={{ my: 0.75, '&:first-of-type': { mt: 0 }, '&:last-child': { mb: 0 } }}
    >
      {children}
    </Typography>
  ),
  h1: ({ children }) => <Heading>{children}</Heading>,
  h2: ({ children }) => <Heading>{children}</Heading>,
  h3: ({ children }) => <Heading>{children}</Heading>,
  h4: ({ children }) => <Heading>{children}</Heading>,
  h5: ({ children }) => <Heading>{children}</Heading>,
  h6: ({ children }) => <Heading>{children}</Heading>,
  ul: ({ children }) => (
    <Box component="ul" sx={{ my: 0.75, pl: 2.5, typography: 'body2' }}>
      {children}
    </Box>
  ),
  ol: ({ children, start }) => (
    <Box component="ol" start={start} sx={{ my: 0.75, pl: 2.5, typography: 'body2' }}>
      {children}
    </Box>
  ),
  li: ({ children }) => (
    <Box component="li" sx={{ my: 0.25, '& > p': { my: 0 } }}>
      {children}
    </Box>
  ),
  a: ({ children, href }) => (
    <Link href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </Link>
  ),
  img: ({ alt }) => <>{alt}</>,
  hr: () => <Box component="hr" sx={{ my: 1, border: 0, borderTop: '1px solid', borderColor: 'grey.200' }} />,
  blockquote: ({ children }) => (
    <Box sx={{ my: 0.75, pl: 1.5, borderLeft: '3px solid', borderColor: 'grey.300', color: 'text.secondary' }}>
      {children}
    </Box>
  ),
  code: ({ children }) => (
    <Box
      component="code"
      sx={{ px: 0.5, borderRadius: 0.5, bgcolor: 'grey.100', fontFamily: 'monospace', fontSize: '0.85em' }}
    >
      {children}
    </Box>
  ),
  pre: ({ children }) => (
    <Box
      component="pre"
      sx={{
        my: 0.75,
        p: 1,
        borderRadius: 1,
        bgcolor: 'grey.100',
        overflowX: 'auto',
        '& code': { px: 0, bgcolor: 'transparent' },
      }}
    >
      {children}
    </Box>
  ),
  table: ({ children }) => (
    <TableContainer sx={{ my: 1, border: '1px solid', borderColor: 'grey.200', borderRadius: 1 }}>
      <Table size="small">{children}</Table>
    </TableContainer>
  ),
  thead: ({ children }) => <TableHead sx={{ bgcolor: 'grey.50' }}>{children}</TableHead>,
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => <TableRow>{children}</TableRow>,
  th: ({ children, style }) => (
    <TableCell sx={{ fontWeight: 600, whiteSpace: 'nowrap', textAlign: style?.textAlign }}>{children}</TableCell>
  ),
  td: ({ children, style }) => <TableCell sx={{ textAlign: style?.textAlign }}>{children}</TableCell>,
};

const remarkPlugins = [remarkGfm];

const AssistantMarkdown: React.FC<{ content: string }> = ({ content }) => (
  <Box sx={{ typography: 'body2', wordBreak: 'break-word', '& strong': { fontWeight: 600 } }}>
    <Markdown remarkPlugins={remarkPlugins} components={components}>
      {content}
    </Markdown>
  </Box>
);

export default memo(AssistantMarkdown);
