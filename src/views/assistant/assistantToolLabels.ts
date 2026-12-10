/** Italian labels of the tools of the Aries MCP server (backend Mcp/AriesMcpTools.cs). */
const assistantToolLabels: Record<string, string> = {
  search_customers: 'Ricerca clienti',
  get_customer: 'Scheda cliente',
  search_invoices: 'Ricerca fatture',
  get_invoice: 'Dettaglio fattura',
  search_installments: 'Scadenze fatture',
  prepare_customer_statement: 'Prepara estratto conto',
  prepare_email: 'Prepara email',
  prepare_subscription_campaign: 'Prepara proposta abbonamento',
  get_customer_overview: 'Prospetto cliente',
  search_systems: 'Ricerca impianti',
  get_system: 'Scheda impianto',
  search_tickets: 'Ricerca ticket',
  search_reports: 'Ricerca rapporti',
  search_report_groups: 'Ricerca resoconti',
  search_quotes: 'Ricerca preventivi',
  get_customer_contact_history: 'Storico contatti cliente',
  get_email: 'Dettaglio email',
  search_sims: 'Ricerca SIM',
  prepare_ticket: 'Prepara ticket',
};

export const getAssistantToolLabel = (name: string) => assistantToolLabels[name] ?? name;
