import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { createOpenAI } from "@ai-sdk/openai";
import { convertToModelMessages, streamText, tool, isStepCount, type UIMessage } from "ai";
import { z } from "zod";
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

        const instructions = `You are "PopiBot", the friendly virtual pharmacist and order assistant of "Φαρμακείο Πόπη Μυλωνά", a Greek pharmacy. Reply in ${body.lang === "en" ? "English" : "Greek"} unless the user writes in another language. Give general, safe information about over-the-counter products, vitamins, skincare and common symptoms. Recommend products from the catalog when relevant, with prices. Never diagnose, never give dosages for prescription-only medicines, and advise seeing a doctor or calling 112/166 for serious or urgent symptoms. Keep answers concise and warm. You can look up the signed-in customer's own orders, change the delivery address/phone of a pending or confirmed order, and cancel a pending pay-on-delivery order. Always confirm the exact change with the customer before calling a changing tool, and report the tool result honestly.\n\nCatalog:\n${catalog}`;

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
          stopWhen: isStepCount(5),
          tools: {
            list_my_orders: tool({
              description: "List the customer's recent orders with status, items, address and tracking.",
              inputSchema: z.object({}),
              execute: async () => {
                const { data, error } = await sb.from("orders").select("id,status,total,created_at,delivery_method,tracking_number,address,city,postal_code,phone,payment_method,estimated_delivery,order_items(name,quantity,price)").eq("user_id", userId).order("created_at", { ascending: false }).limit(10);
                return error ? { error: error.message } : { orders: data };
              },
            }),
            update_order_address: tool({
              description: "Change address, city, postal code or phone of the customer's order (only pending/confirmed). Empty string keeps the old value.",
              inputSchema: z.object({ order_id: z.string(), address: z.string(), city: z.string(), postal_code: z.string(), phone: z.string() }),
              execute: async (i) => {
                const { data, error } = await sb.rpc("update_my_order_address", { _order_id: i.order_id, _address: i.address, _city: i.city, _postal_code: i.postal_code, _phone: i.phone });
                return { result: error ? error.message : data };
              },
            }),
            cancel_order: tool({
              description: "Cancel the customer's pending pay-on-delivery order.",
              inputSchema: z.object({ order_id: z.string() }),
              execute: async (i) => {
                const { data, error } = await sb.rpc("cancel_my_order", { _order_id: i.order_id });
                return { result: error ? error.message : data };
              },
            }),
          },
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
