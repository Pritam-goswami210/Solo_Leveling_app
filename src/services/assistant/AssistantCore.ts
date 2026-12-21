import {
  AssistantState,
  AssistantMessage,
  ToolCall,
  ToolResult,
  PendingConfirmationAction,
  AssistantProcessOptions,
} from './types';
import { toolRegistry } from './ToolRegistry';
import { voiceEngine } from '../voice/VoiceEngine';
import { parseAssistantIntentClient } from '../../utils/assistantNlu';
import { getScreenContextAnalysis } from './ScreenContextAwareness';
import { assistantMemory } from './AssistantMemory';
import { notificationService } from '../notifications/NotificationService';
import { apiFetch, getApiStatus, describeApiConfig } from '../../config/api';

export class AssistantCore {
  private static instance: AssistantCore;
  private state: AssistantState = 'idle';
  private history: AssistantMessage[] = [];
  private abortController: AbortController | null = null;
  private stateListeners: Set<(state: AssistantState) => void> = new Set();
  private systemContext: any = null;
  private activePendingConfirmation: PendingConfirmationAction | null = null;
  /** Populated when the AI backend is unreachable; surfaced to the user. */
  private aiUnavailableReason: string | null = null;

  /** Why the AI backend is unavailable, or null when it is healthy. */
  public getAiUnavailableReason(): string | null {
    return this.aiUnavailableReason;
  }

  private constructor() {
    this.addInitialGreeting();
  }

  public static getInstance(): AssistantCore {
    if (!AssistantCore.instance) {
      AssistantCore.instance = new AssistantCore();
    }
    return AssistantCore.instance;
  }

  public setSystemContext(context: any): void {
    this.systemContext = context;
  }

  public getState(): AssistantState {
    return this.state;
  }

  public getHistory(): AssistantMessage[] {
    return [...this.history];
  }

  public getActivePendingConfirmation(): PendingConfirmationAction | null {
    return this.activePendingConfirmation;
  }

  public subscribeState(listener: (state: AssistantState) => void): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => this.stateListeners.delete(listener);
  }

  private updateState(newState: AssistantState): void {
    this.state = newState;
    this.stateListeners.forEach(fn => fn(newState));
  }

  private addInitialGreeting(): void {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.history = [
      {
        id: 'msg-init',
        role: 'assistant',
        content: `I'm here. What would you like to work on today?`,
        timestamp: time,
      },
    ];
  }

  public stopAndCancel(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    voiceEngine.stop();
    this.activePendingConfirmation = null;
    this.updateState('cancelled');
    setTimeout(() => {
      if (this.state === 'cancelled') {
        this.updateState('idle');
      }
    }, 400);
  }

  // -------------------------------------------------------------
  // CONFIRMATION WORKFLOW HANDLERS
  // -------------------------------------------------------------

  public async confirmPendingAction(): Promise<void> {
    if (!this.activePendingConfirmation) return;

    const pending = this.activePendingConfirmation;
    this.activePendingConfirmation = null;
    this.updateState('executing');

    const result = await toolRegistry.executeCall(pending.toolCall, this.systemContext);

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const confirmationMsg: AssistantMessage = {
      id: 'ast-conf-done-' + Date.now(),
      role: 'assistant',
      content: result.resultSummary || 'Action confirmed and executed successfully.',
      timestamp: timeStr,
      toolCalls: [pending.toolCall],
      toolResults: [result],
    };

    this.history.push(confirmationMsg);
    this.updateState('speaking');

    voiceEngine.speak(confirmationMsg.content, {
      intent: 'task_completed',
      onEnd: () => this.updateState('idle'),
      onError: () => this.updateState('idle'),
    });
  }

  public cancelPendingAction(): void {
    if (!this.activePendingConfirmation) return;

    const pending = this.activePendingConfirmation;
    this.activePendingConfirmation = null;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const cancelMsg: AssistantMessage = {
      id: 'ast-conf-cancelled-' + Date.now(),
      role: 'assistant',
      content: `Action cancelled. "${pending.description}" was not performed.`,
      timestamp: timeStr,
    };

    this.history.push(cancelMsg);
    this.updateState('speaking');

    voiceEngine.speak(cancelMsg.content, {
      intent: 'casual',
      onEnd: () => this.updateState('idle'),
      onError: () => this.updateState('idle'),
    });
  }

  // -------------------------------------------------------------
  // CORE PROCESSING PIPELINE
  // -------------------------------------------------------------

  public async processUserInput(
    userInput: string,
    options?: AssistantProcessOptions
  ): Promise<AssistantMessage> {
    const cleanInput = userInput.trim();
    if (!cleanInput) {
      const msg: AssistantMessage = {
        id: 'msg-' + Date.now(),
        role: 'assistant',
        content: 'I am ready. What would you like to do?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      return msg;
    }

    // Auto-extract any stated user preferences/memories
    assistantMemory.autoExtractMemories(cleanInput);

    // Handle quick text confirmations ("yes", "confirm", "no", "cancel") if awaiting confirmation
    if (this.state === 'awaiting_confirmation' && this.activePendingConfirmation) {
      const lower = cleanInput.toLowerCase();
      if (lower.includes('yes') || lower.includes('confirm') || lower.includes('do it') || lower.includes('ha') || lower.includes('haan')) {
        await this.confirmPendingAction();
        return this.history[this.history.length - 1];
      } else if (lower.includes('no') || lower.includes('cancel') || lower.includes('dont') || lower.includes('mat')) {
        this.cancelPendingAction();
        return this.history[this.history.length - 1];
      }
    }

    // Instant User Interruption
    this.stopAndCancel();

    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: AssistantMessage = {
      id: 'user-' + Date.now(),
      role: 'user',
      content: cleanInput,
      timestamp: timeStr,
    };

    this.history.push(userMsg);
    this.updateState('thinking');
    options?.onStateChange?.('thinking');

    try {
      const payload = {
        message: cleanInput,
        conversationHistory: this.history.slice(-8).map(m => ({ role: m.role, content: m.content })),
        systemContext: {
          user: this.systemContext?.user,
          tasks: (this.systemContext?.tasks || []).map((t: any) => ({
            id: t.id,
            title: t.title,
            completed: t.completed,
            exp: t.exp,
            time: t.time,
            date: t.date,
          })),
          // Full-app telemetry so the model can answer questions about any
          // part of the system without guessing.
          goals: (this.systemContext?.goals || []).map((g: any) => ({
            id: g.id,
            title: g.title,
            current: g.current,
            target: g.target,
            completed: g.completed,
            category: g.category,
          })),
          habits: (this.systemContext?.habits || []).map((h: any) => ({
            id: h.id,
            title: h.title,
            streak: h.streak,
            completedToday: h.completedToday,
          })),
          water: this.systemContext?.water,
          sleep: this.systemContext?.sleep,
          reading: this.systemContext?.reading,
          journal: (this.systemContext?.journal || []).slice(0, 3),
          challenges: (this.systemContext?.challenges || []).filter((c: any) => !c.completed).slice(0, 5),
          systemQuests: (this.systemContext?.systemQuests || []).map((q: any) => ({ id: q.id, title: q.title, completed: q.completed })),
          workout: this.systemContext?.workout,
          study: this.systemContext?.study,
          notificationSettings: this.systemContext?.notificationSettings,
          currentScreen: this.systemContext?.activeScreen,
          selectedItem: this.systemContext?.selectedItem,
          statLogs: this.systemContext?.statLogs,
          inventory: this.systemContext?.inventory,
          skillState: this.systemContext?.skillState,
          skillTrees: (this.systemContext?.skillTrees || []).map((t: any) => ({
            tree: t.tree?.name,
            unlocked: t.unlockedCount,
            total: t.totalCount,
            skills: t.nodes
              .filter((n: any) => n.isUnlocked)
              .map((n: any) => `${n.name} Lv.${n.level}/${n.maxLevel}`),
          })),
          memories: assistantMemory.getMemories(),
          streaks: this.systemContext?.categoryStreaks,
          activeReminders: notificationService.getReminders(),
          screenAnalysis: getScreenContextAnalysis(this.systemContext),
        },
        // The registry lives here (it closes over React state setters), so we
        // hand the server our manifest and it derives Gemini's declarations from
        // it. Previously only 13 hand-written tools were exposed and several had
        // names the registry could not execute.
        toolManifest: toolRegistry.getToolManifest(),
        stream: true,
      };

      let replyText = '';
      let toolCalls: ToolCall[] = [];
      let toolResults: ToolResult[] = [];
      let sources: any[] = [];

      try {
        const res = await apiFetch('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal,
        });

        if (!res.ok) throw new Error(`Server status ${res.status}`);

        const contentType = res.headers.get('content-type') || '';

        if (contentType.includes('text/event-stream') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            if (signal.aborted) break;
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.replace(/^data:\s*/, '').trim();
              if (!trimmed) continue;
              try {
                const parsed = JSON.parse(trimmed);
                if (parsed.status) {
                  options?.onStatusUpdate?.(parsed.status);
                }
                if (parsed.text) {
                  replyText += parsed.text;
                  options?.onPartialText?.(replyText);
                }
                if (parsed.reply) {
                  replyText = parsed.reply;
                }
                if (Array.isArray(parsed.sources)) {
                  sources = parsed.sources;
                }
                if (Array.isArray(parsed.actions)) {
                  parsed.actions.forEach((act: any, idx: number) => {
                    // Skip malformed actions instead of defaulting to
                    // completeTask, which could complete a random task.
                    if (!act || typeof act.type !== 'string' || !act.type.trim()) return;
                    toolCalls.push({
                      id: `call-${Date.now()}-${idx}`,
                      name: toolRegistry.resolveToolName(act.type),
                      args: act.parameters || {},
                    });
                  });
                }
              } catch {}
            }
          }
        } else {
          const data = await res.json();
          replyText = data.reply || '';
          sources = data.sources || [];
          if (Array.isArray(data.actions)) {
            data.actions.forEach((act: any, idx: number) => {
              if (!act || typeof act.type !== 'string' || !act.type.trim()) return;
              toolCalls.push({
                id: `call-${Date.now()}-${idx}`,
                name: toolRegistry.resolveToolName(act.type),
                args: act.parameters || {},
              });
            });
          }
        }
      } catch (err: any) {
        if (err.name === 'AbortError') throw err;

        // GRACEFUL AI-UNAVAILABLE STATE (V2)
        // Rather than silently degrading, tell the user what happened and
        // which mode is now active. Local NLU still handles basic commands.
        const status = getApiStatus();
        const reason =
          err?.name === 'AbortError'
            ? 'cancelled'
            : !status.reachable
              ? 'no-backend-configured'
              : err?.name === 'TypeError'
                ? 'network-unreachable'
                : `server-error${err?.message ? ` (${String(err.message).slice(0, 80)})` : ''}`;

        console.warn(`[Assistant] AI backend unavailable (${reason}). ${describeApiConfig()}`);

        this.aiUnavailableReason = status.reachable
          ? `The System voice could not reach its backend (${reason}).`
          : status.detail;

        // Fallback to Instant Client NLU
        const clientRes = parseAssistantIntentClient(cleanInput, payload.systemContext);
        const offlineNote = this.aiUnavailableReason
          ? `\n\n[Offline mode — ${this.aiUnavailableReason} Local commands still work: complete tasks, check XP, navigate, log water/sleep/reading, set reminders.]`
          : '';
        replyText = clientRes.replyText + offlineNote;
        if (Array.isArray(clientRes.actions)) {
          clientRes.actions.forEach((act: any, idx: number) => {
            if (!act || typeof act.type !== 'string' || !act.type.trim()) return;
            toolCalls.push({
              id: `call-client-${Date.now()}-${idx}`,
              name: toolRegistry.resolveToolName(act.type),
              args: act.parameters || {},
            });
          });
        }
      }

      if (signal.aborted) {
        this.updateState('cancelled');
        throw new Error('Cancelled');
      }

      // Check if any tool calls require confirmation
      const safeCalls: ToolCall[] = [];
      let confirmationCall: ToolCall | null = null;

      for (const call of toolCalls) {
        if (
          toolRegistry.isToolConfirmationRequired(call.name) ||
          call.name.toLowerCase().includes('delete') ||
          call.name.toLowerCase().includes('reset') ||
          call.name === 'resetSystemData' ||
          call.name === 'applyApprovedRoutine'
        ) {
          confirmationCall = call;
          break; // Confirm the first destructive call
        } else {
          safeCalls.push(call);
        }
      }

      // Execute safe read-only or non-destructive calls immediately
      if (safeCalls.length > 0) {
        this.updateState('executing');
        options?.onStateChange?.('executing');

        for (const call of safeCalls) {
          const result = await toolRegistry.executeCall(call, this.systemContext);
          toolResults.push(result);
          options?.onToolExecute?.(call.name, result.resultSummary);
        }
      }

      // If a destructive action was requested, prompt for explicit confirmation
      if (confirmationCall) {
        const targetTitle =
          confirmationCall.args.taskTitleOrId ||
          confirmationCall.args.taskId ||
          confirmationCall.args.title ||
          'item';

        const promptText = `I found your ${targetTitle}. Do you want me to delete it?`;

        const pending: PendingConfirmationAction = {
          id: 'conf-' + Date.now(),
          toolCall: confirmationCall,
          promptText,
          description: `Delete/Modify ${targetTitle}`,
          isDestructive: true,
        };

        this.activePendingConfirmation = pending;
        this.updateState('awaiting_confirmation');
        options?.onStateChange?.('awaiting_confirmation');
        options?.onConfirmationRequired?.(pending);

        const assistantConfirmationMsg: AssistantMessage = {
          id: 'ast-conf-req-' + Date.now(),
          role: 'assistant',
          content: promptText,
          timestamp: timeStr,
          pendingConfirmation: pending,
        };

        this.history.push(assistantConfirmationMsg);

        voiceEngine.speak(promptText, {
          intent: 'casual',
        });

        options?.onComplete?.(assistantConfirmationMsg);
        return assistantConfirmationMsg;
      }

      // Ground the spoken reply in what the tools actually did.
      // Previously this fell back to a hardcoded 'Done.' which let the assistant
      // assert success even when every tool call had failed.
      let finalContent = replyText.trim();

      if (!signal.aborted) {
        finalContent = await this.composeGroundedReply(
          cleanInput,
          toolCalls,
          toolResults,
          finalContent,
          signal
        );
      }

      if (!finalContent) {
        finalContent = toolResults.length
          ? toolResults.map((r) => r.resultSummary).filter(Boolean).join(' ') || "That didn't go through."
          : "I heard you.";
      }
      const assistantMsg: AssistantMessage = {
        id: 'ast-' + Date.now(),
        role: 'assistant',
        content: finalContent,
        timestamp: timeStr,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        toolResults: toolResults.length > 0 ? toolResults : undefined,
        sources: sources.length > 0 ? sources : undefined,
      };

      this.history.push(assistantMsg);

      if (!signal.aborted) {
        this.updateState('speaking');
        options?.onStateChange?.('speaking');

        voiceEngine.speak(finalContent, {
          intent: toolCalls.some(c => c.name === 'completeTask') ? 'task_completed' : 'normal',
          onEnd: () => {
            this.updateState('idle');
            options?.onStateChange?.('idle');
          },
          onError: () => {
            this.updateState('idle');
            options?.onStateChange?.('idle');
          },
        });
      }

      options?.onComplete?.(assistantMsg);
      return assistantMsg;
    } catch (err: any) {
      if (err.message === 'Cancelled') {
        this.updateState('cancelled');
      } else {
        this.updateState('error');
        options?.onError?.(err);
      }

      const fallbackMsg: AssistantMessage = {
        id: 'ast-err-' + Date.now(),
        role: 'assistant',
        content: 'Standing by. What would you like to do next?',
        timestamp: timeStr,
      };
      return fallbackMsg;
    }
  }

  /**
   * Ask the server for a natural-language reply grounded in real tool outcomes.
   * Only runs when tools were actually invoked; otherwise the first-pass text is
   * already the answer. Any failure falls back to the tool summaries so the user
   * still sees a truthful result.
   */
  private async composeGroundedReply(
    userInput: string,
    toolCalls: ToolCall[],
    toolResults: ToolResult[],
    fallbackText: string,
    signal: AbortSignal
  ): Promise<string> {
    if (!toolResults.length) return fallbackText;
    try {
      const res = await apiFetch('/api/assistant/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userInput,
          conversationHistory: this.history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          toolCalls: toolCalls.map((c) => ({ name: c.name, args: c.args })),
          toolResults: toolResults.map((r) => ({
            name: r.name,
            success: r.success,
            resultSummary: r.resultSummary,
          })),
        }),
        signal,
      });
      if (!res.ok) return fallbackText;
      const data = await res.json();
      return (data.reply || '').trim() || fallbackText;
    } catch {
      // AbortError means the user interrupted; any other failure just keeps the
      // first-pass text rather than surfacing a second error.
      return fallbackText;
    }
  }
}

export const assistantCore = AssistantCore.getInstance();
