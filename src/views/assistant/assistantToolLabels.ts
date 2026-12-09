/** Italian labels of the tools of the Aries MCP server (backend Mcp/AriesMcpTools.cs). */
const assistantToolLabels: Record<string, string> = {
  search_customers: 'Ricerca clienti',
  get_customer: 'Scheda cliente',
  search_invoices: 'Ricerca fatture',
  get_invoice: 'Dettaglio fattura',
  search_installments: 'Scadenze fatture',
  prepare_customer_statement: 'Prepara estratto conto',
};

export const getAssistantToolLabel = (name: string) => assistantToolLabels[name] ?? name;
