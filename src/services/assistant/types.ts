export type AssistantState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'executing'
  | 'speaking'
  | 'awaiting_confirmation'
  | 'error'
  | 'cancelled';

export interface ToolCall {
  id: string;
  name: string;
  args: Record<string, any>;
}

export interface ToolResult {
  toolCallId: string;
  name: string;
  success: boolean;
  resultSummary: string;
  data?: any;
}

export interface PendingConfirmationAction {
  id: string;
  toolCall: ToolCall;
  promptText: string;
  description: string;
  isDestructive: boolean;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
  pendingConfirmation?: PendingConfirmationAction;
  sources?: any[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  requiresConfirmation?: boolean;
  parameters: {
    type: 'object';
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required?: string[];
  };
  execute: (args: Record<string, any>, context: any) => Promise<{ success: boolean; summary: string; data?: any }>;
}

export interface AssistantProcessOptions {
  onStateChange?: (state: AssistantState) => void;
  onPartialText?: (text: string) => void;
  onStatusUpdate?: (status: string) => void;
  onToolExecute?: (toolName: string, summary: string) => void;
  onConfirmationRequired?: (action: PendingConfirmationAction) => void;
  onComplete?: (message: AssistantMessage) => void;
  onError?: (error: any) => void;
}
