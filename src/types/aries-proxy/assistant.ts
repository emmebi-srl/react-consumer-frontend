// ==============================
// AI assistant (POST assistant/chat, assistant/chat/stream, assistant/conversations)
// ==============================
import { CustomerInvoicesStatementSendPreview } from './customers';

export type AssistantMessageRole = 'user' | 'assistant';

export interface AssistantMessage {
  role: AssistantMessageRole;
  content: string;
}

/** A tool of the Aries MCP server the assistant called to answer. */
export interface AssistantToolCall {
  name: string;
  /** The JSON arguments, as the model wrote them. */
  arguments: string;
  isError: boolean;
}

/**
 * A question of a saved conversation: the server reads the history and saves question and answer. Without
 * conversationId it starts a new conversation, titled from this question.
 */
export interface AssistantChatRequest {
  conversationId?: number;
  content: string;
}

/**
 * An action the assistant proposes and the user confirms with a button: the assistant never runs it. Built by the
 * server from the data of the tool that prepared it, not from the text of the model.
 */
export type AssistantAction = (
  | { type: 'send_customer_statement'; customerStatement: CustomerInvoicesStatementSendPreview }
  | { type: 'send_email'; email: AssistantEmailPreview }
  | { type: 'send_subscription_campaign'; subscriptionCampaign: AssistantSubscriptionCampaignPreview }
  | { type: 'create_ticket'; ticket: AssistantTicketPreview }
) & {
  /**
   * Set once confirmed: the recipients it was sent or queued for. For create_ticket: the id of the created ticket,
   * then its title.
   */
  sentTo?: string[];
};

/** A choice of a field prepared by the assistant (ticket causal, intervention type, system...). */
export interface AssistantOption {
  id: number;
  name: string;
}

/** An open ticket that may already be the same request. */
export interface AssistantOpenTicket {
  id: number;
  number?: string;
  date?: string;
  description?: string;
  status?: string;
}

/**
 * A ticket prepared by the assistant (tool prepare_ticket). The button creates it with POST ticket/new, like the
 * ticket form.
 */
export interface AssistantTicketPreview {
  customerId: number;
  customerName?: string;
  systemId?: number;
  systemDescription?: string;
  description?: string;
  causalId?: number;
  causalName?: string;
  interventionTypeId?: number;
  interventionTypeName?: string;
  requestChannelId?: number;
  requestChannelName?: string;
  /** 0 low, 1 medium, 2 high. */
  urgency: number;
  urgencyName: string;
  /** yyyy-MM-dd */
  expirationDate?: string;
  causals: AssistantOption[];
  interventionTypes: AssistantOption[];
  requestChannels: AssistantOption[];
  customerSystems?: AssistantOption[];
  openTickets?: AssistantOpenTicket[];
  warnings: string[];
  canSend: boolean;
  reason?: string;
}

/** An address (email or phone) of a customer contact. */
export interface AssistantRecipient {
  value: string;
  name?: string;
}

/**
 * An email prepared by the assistant (tool prepare_email). The button sends it with email/send like the web editor:
 * sender the user, body plus the signature.
 */
export interface AssistantEmailPreview {
  customerId?: number;
  customerName?: string;
  senderId: number;
  senderName: string;
  senderAddress: string | null;
  to: string[];
  subject: string;
  /** Without the signature. */
  body: string;
  signature: string | null;
  readConfirmation: boolean;
  /** Recipients that are not among the customer contacts. */
  unknownRecipients: string[];
  customerContacts: AssistantRecipient[];
  canSend: boolean;
  reason: string | null;
}

export interface AssistantSubscriptionCampaignOption {
  id: number;
  name: string;
  whatsappEnabled: boolean;
}

/**
 * A subscription campaign request prepared by the assistant (tool prepare_subscription_campaign). The button calls
 * system/{id}/subscription-campaign-request, like the Android app.
 */
export interface AssistantSubscriptionCampaignPreview {
  systemId: number;
  systemDescription: string | null;
  customerId: number;
  customerName: string | null;
  campaignId?: number;
  campaignName?: string;
  campaigns: AssistantSubscriptionCampaignOption[];
  maintenanceCount: number;
  /** Price of one maintenance. */
  maintenancePrice: number;
  proposedMaintenanceCount: number;
  proposedMaintenancePrice: number;
  hasCurrentSubscription: boolean;
  currentSubscriptionYear?: number;
  currentMaintenanceCount?: number;
  currentMaintenancePrice?: number;
  lastCampaignName?: string;
  lastCampaignStatus?: string;
  /** Unix timestamp. */
  lastCampaignSentAt?: number;
  activeCampaignCount: number;
  recipientEmail?: string;
  /** E.164, WhatsApp. */
  recipientPhone?: string;
  emailContacts: AssistantRecipient[];
  phoneContacts: AssistantRecipient[];
  warnings: string[];
  canSend: boolean;
  reason: string | null;
}

/** A conversation of the user, without its messages. Dates are unix timestamps. */
export interface AssistantConversation {
  id: number;
  title: string;
  /** Chosen by the user; otherwise set from the first question. */
  isTitleManual: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AssistantConversationList {
  conversations: AssistantConversation[];
}

export interface AssistantConversationMessage {
  id: number;
  role: AssistantMessageRole;
  content: string;
  toolCalls: AssistantToolCall[];
  actions: AssistantAction[];
}

export interface AssistantConversationDetail {
  conversation: AssistantConversation;
  messages: AssistantConversationMessage[];
}

export interface AssistantChatResponse {
  message: AssistantMessage;
  toolCalls: AssistantToolCall[];
  actions: AssistantAction[];
  /** The saved conversation (created by the first question). Its dates are not unix timestamps here: use the list. */
  conversation: Pick<AssistantConversation, 'id' | 'title' | 'isTitleManual'>;
  questionMessageId: number;
  messageId: number;
}

/**
 * An event of assistant/chat/stream: any number of delta, tool_start, tool_end and action, then one done or error.
 * The text of the deltas received before a tool_start was a preamble to the tool call, not part of the answer.
 */
export type AssistantChatEvent =
  | { type: 'delta'; content: string }
  | { type: 'tool_start' | 'tool_end'; toolCall: AssistantToolCall }
  | { type: 'action'; action: AssistantAction }
  | { type: 'done'; response: AssistantChatResponse }
  | { type: 'error'; message: string };

/**
 * GET assistant/status: per company the active assistant configuration (plus its "mobile" flag for the Android app),
 * per user the role `aries_assistant` ("AI Assistant"). Show the assistant only when `available`.
 */
export interface AssistantStatus {
  enabled: boolean;
  mobileEnabled: boolean;
  allowed: boolean;
  available: boolean;
}
