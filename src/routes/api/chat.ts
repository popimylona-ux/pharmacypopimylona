import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { createOpenAI } from "@ai-sdk/openai";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import type { Database } from "@/integrations/supabase/types";
import { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId, withLovableAiGatewayRunIdHeader } from "@/server/run-id";

const MODEL = "openai/gpt-6-astra";

function userClient(token: string) {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        h.set("apikey", key);
        h.set("Authorization", `Bearer ${token}`);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
        if (!token) return new Response("Unauthorized", { status: 401 });
        const sb = userClient(token);
        const { data: userData, error: uErr } = await sb.auth.getUser(token);
        if (uErr || !userData.user) return new Response("Unauthorized", { status: 401 });
        const userId = userData.user.id;

        const body = (await request.json()) as { messages: UIMessage[]; threadId: string; lang?: string };
        if (!body.threadId || !Array.isArray(body.messages)) return new Response("Bad request", { status: 400 });

        const { data: thread } = await sb.from("chat_threads").select("id,title").eq("id", body.threadId).maybeSingle();
        if (!thread) return new Response("Not found", { status: 404 });

        const last = body.messages[body.messages.length - 1];
        if (last?.role === "user") {
          const { error } = await sb.from("chat_messages").insert({ thread_id: thread.id, user_id: userId, message_id: last.id, role: "user", parts: last.parts as never });
          if (error) console.error("save user msg", error);
          if (thread.title === "Νέα συνομιλία") {
            const text = last.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ").trim().slice(0, 60);
            if (text) await sb.from("chat_threads").update({ title: text, updated_at: new Date().toISOString() }).eq("id", thread.id);
          }
        }

        const { data: products } = await sb.from("products").select("name_el,name,category,price,stock,requires_prescription,description_el");
        const catalog = (products ?? [])
          .map((p) => `- ${p.name_el} / ${p.name} (${p.category}) €${p.price}, stock ${p.stock}${p.requires_prescription ? ", needs prescription" : ""}: ${p.description_el}`)
          .join("\n");

        const instructions = `You are the friendly virtual pharmacist of "Φαρμακείο Πόπη Μυλωνά", a Greek pharmacy. Reply in ${body.lang === "en" ? "English" : "Greek"} unless the user writes in another language. Give general, safe information about over-the-counter products, vitamins, skincare and common symptoms. Recommend products from the catalog when relevant, with prices. Never diagnose, never give dosages for prescription-only medicines, and advise seeing a doctor or calling 112/166 for serious or urgent symptoms. Keep answers concise and warm.\n\nCatalog:\n${catalog}`;

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return new Response("AI not configured", { status: 500 });
        const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
        const provider = createOpenAI({
          baseURL: "https://ai.gateway.lovable.dev/v1",
          apiKey,
          headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
          fetch: runIdFetch.fetch,
        });

        const result = streamText({
          model: provider.responses(MODEL),
          instructions,
          messages: await convertToModelMessages(body.messages),
          abortSignal: request.signal,
          providerOptions: {
            openai: {
              forceReasoning: true,
              reasoningEffort: "low",
              reasoningSummary: "auto",
              store: false,
              include: ["reasoning.encrypted_content"],
            },
          },
        });

        const response = result.toUIMessageStreamResponse({
          originalMessages: body.messages,
          sendReasoning: true,
          onFinish: async ({ responseMessage }) => {
            const { error } = await sb.from("chat_messages").insert({ thread_id: thread.id, user_id: userId, message_id: responseMessage.id, role: "assistant", parts: responseMessage.parts as never });
            if (error) console.error("save assistant msg", error);
            await sb.from("chat_threads").update({ updated_at: new Date().toISOString() }).eq("id", thread.id);
          },
          onError: (err) => {
            const status = (err as { statusCode?: number })?.statusCode;
            if (status === 429) return "Πολλά αιτήματα, δοκιμάστε ξανά σε λίγο.";
            if (status === 402) return "Δεν υπάρχουν διαθέσιμα AI credits.";
            console.error(err);
            return "Κάτι πήγε στραβά. Δοκιμάστε ξανά.";
          },
        });
        return withLovableAiGatewayRunIdHeader(response, runIdFetch);
      },
    },
  },
});
