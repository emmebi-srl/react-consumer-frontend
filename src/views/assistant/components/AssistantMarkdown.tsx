import { Box, Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { createContext, memo, useContext, useMemo } from 'react';
import Markdown, { Components, defaultUrlTransform, ExtraProps } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ASSISTANT_CHART_LANGUAGE, parseAssistantChart } from '../assistantChartSpec';
import AssistantChart from './AssistantChart';

/** True while the answer is still arriving: a `chart` block is then incomplete, not wrong. */
const StreamingContext = createContext(false);

type MarkdownNode = ExtraProps['node'];

/** Text of a fenced `chart` block (`pre > code.language-chart`), null for any other block. */
const getChartBlockText = (node: MarkdownNode): string | null => {
  const code = node?.children[0];
  if (code?.type !== 'element' || code.tagName !== 'code') return null;
  const className = code.properties.className;
  if (!Array.isArray(className) || !className.includes('language-' + ASSISTANT_CHART_LANGUAGE)) return null;
  return code.children.map((child) => (child.type === 'text' ? child.value : '')).join('');
};

const CodeBlock: React.FC<React.PropsWithChildren> = ({ children }) => (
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
);

/** A `chart` block: the chart when valid, a placeholder while it is being written, the raw text otherwise. */
const ChartBlock: React.FC<React.PropsWithChildren<{ text: string }>> = ({ text, children }) => {
  const isStreaming = useContext(StreamingContext);
  const chart = useMemo(() => parseAssistantChart(text), [text]);
  if (chart) return <AssistantChart chart={chart} />;
  if (isStreaming)
    return (
      <Typography variant="caption" component="p" sx={{ my: 1, color: 'text.secondary' }}>
        Preparo il grafico…
      </Typography>
    );
  return (
    <>
      <Typography variant="caption" component="p" sx={{ mt: 1, color: 'text.secondary' }}>
        Grafico non valido, dati ricevuti:
      </Typography>
      <CodeBlock>{children}</CodeBlock>
    </>
  );
};

const Heading: React.FC<React.PropsWithChildren> = ({ children }) => (
  <Typography
    variant="subtitle2"
    component="p"
    sx={{ mt: 1.25, mb: 0.5, fontWeight: 600, '&:first-of-type': { mt: 0 } }}
  >
    {children}
  </Typography>
);

/** Phone and email links open the phone or the mail client, not a new tab. */
const isAppLink = (href?: string) => !!href && /^(tel|mailto):/i.test(href);

/**
 * react-markdown drops tel: links; the assistant writes phone numbers as [0423 123456](tel:+390423123456). Only
 * digits and a leading + are kept, so nothing else can travel in a tel: link.
 */
export const assistantUrlTransform = (url: string) => {
  const phone = /^tel:(.*)$/i.exec(url.trim());
  if (!phone) return defaultUrlTransform(url);
  const number = (phone[1] ?? '').replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return /\d{3,}/.test(number) ? 'tel:' + number : '';
};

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
  a: ({ children, href }) =>
    isAppLink(href) ? (
      <Link href={href}>{children}</Link>
    ) : (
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
  pre: ({ children, node }) => {
    const chartText = getChartBlockText(node);
    return chartText === null ? (
      <CodeBlock>{children}</CodeBlock>
    ) : (
      <ChartBlock text={chartText}>{children}</ChartBlock>
    );
  },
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

interface Props {
  content: string;
  /** The answer is still arriving (stream): incomplete charts show a placeholder. */
  isStreaming?: boolean;
}

const AssistantMarkdown: React.FC<Props> = ({ content, isStreaming = false }) => (
  <StreamingContext.Provider value={isStreaming}>
    <Box sx={{ typography: 'body2', wordBreak: 'break-word', '& strong': { fontWeight: 600 } }}>
      <Markdown remarkPlugins={remarkPlugins} components={components} urlTransform={assistantUrlTransform}>
        {content}
      </Markdown>
    </Box>
  </StreamingContext.Provider>
);

export default memo(AssistantMarkdown);
