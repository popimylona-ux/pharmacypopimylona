import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useMemo } from "react";
import { toast } from "sonner";
import { Pill } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputBody, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { ChatSidebar, threadsKey } from "@/components/ChatSidebar";
import { useApp } from "@/lib/app-state";

export const Route = createFileRoute("/_authenticated/chat/$threadId")({
  head: () => ({
    meta: [
      { title: "Συνομιλία — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Συνομιλία με τον ψηφιακό φαρμακοποιό." },
      { property: "og:title", content: "Συνομιλία — Φαρμακείο Πόπη Μυλωνά" },
      { property: "og:description", content: "Συνομιλία με τον ψηφιακό φαρμακοποιό." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ThreadPage,
});

function ThreadPage() {
  const { threadId } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["chat-messages", threadId],
    queryFn: async () => {
      const { data, error } = await supabase.from("chat_messages").select("message_id,role,parts").eq("thread_id", threadId).order("created_at");
      if (error) throw error;
      return data.map((m, i) => ({ id: m.message_id ?? `m${i}`, role: m.role as UIMessage["role"], parts: m.parts as UIMessage["parts"] })) as UIMessage[];
    },
  });
  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-6xl flex-col md:flex-row">
      <ChatSidebar activeId={threadId} />
      {isLoading || !data ? <div className="flex-1 p-8"><Shimmer>…</Shimmer></div> : <ChatWindow key={threadId} threadId={threadId} initial={data} />}
    </div>
  );
}

function ChatWindow({ threadId, initial }: { threadId: string; initial: UIMessage[] }) {
  const { t, lang } = useApp();
  const qc = useQueryClient();
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        headers: async (): Promise<Record<string, string>> => {
          const { data } = await supabase.auth.getSession();
          return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
        },
        body: { threadId, lang },
      }),
    [threadId, lang],
  );
  const { messages, sendMessage, status, stop } = useChat({
    id: threadId,
    messages: initial,
    transport,
    onError: (e) => toast.error(e.message || t("Σφάλμα", "Error")),
    onFinish: () => {
      qc.invalidateQueries({ queryKey: threadsKey });
      qc.invalidateQueries({ queryKey: ["chat-messages", threadId] });
    },
  });
  const busy = status === "submitted" || status === "streaming";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="mx-auto w-full max-w-3xl">
          {messages.length === 0 && (
            <ConversationEmptyState
              icon={<Pill className="size-10 text-primary" />}
              title={t("Πώς μπορώ να βοηθήσω;", "How can I help?")}
              description={t("π.χ. «Τι βιταμίνες προτείνετε για κούραση;»", "e.g. “Which vitamins help with tiredness?”")}
            />
          )}
          {messages.map((m) => (
            <Message key={m.id} from={m.role}>
              <MessageContent>
                {m.parts.map((p, i) => (p.type === "text" ? (m.role === "assistant" ? <MessageResponse key={i}>{p.text}</MessageResponse> : <span key={i}>{p.text}</span>) : null))}
              </MessageContent>
            </Message>
          ))}
          {status === "submitted" && <Shimmer>{t("Σκέφτομαι…", "Thinking…")}</Shimmer>}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      <div className="mx-auto w-full max-w-3xl p-4">
        <PromptInput
          onSubmit={(msg) => {
            const text = msg.text?.trim();
            if (!text || busy) return;
            sendMessage({ text });
          }}
        >
          <PromptInputBody>
            <PromptInputTextarea autoFocus placeholder={t("Γράψτε την ερώτησή σας…", "Type your question…")} />
          </PromptInputBody>
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit status={status} onStop={stop} />
          </PromptInputFooter>
        </PromptInput>
        <p className="mt-2 text-center text-xs text-muted-foreground">{t("Οι απαντήσεις δεν αντικαθιστούν ιατρική συμβουλή.", "Answers are not a substitute for medical advice.")}</p>
      </div>
    </div>
  );
}
