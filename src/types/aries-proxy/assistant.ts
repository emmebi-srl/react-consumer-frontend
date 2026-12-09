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
export interface AssistantAction {
  type: 'send_customer_statement';
  customerStatement: CustomerInvoicesStatementSendPreview;
  /** Set once confirmed: the recipients it was queued for. */
  sentTo?: string[];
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
