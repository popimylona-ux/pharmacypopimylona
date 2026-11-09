import { createFileRoute } from "@tanstack/react-router";
import { Pill } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatSidebar, useCreateThread } from "@/components/ChatSidebar";
import { useApp } from "@/lib/app-state";

export const Route = createFileRoute("/_authenticated/chat/")({
  head: () => ({
    meta: [
      { title: "PopiBot — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Ρωτήστε τον ψηφιακό φαρμακοποιό μας για προϊόντα και συμβουλές." },
      { property: "og:title", content: "PopiBot" },
      { property: "og:description", content: "Ρωτήστε τον ψηφιακό φαρμακοποιό μας." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChatHome,
});

function ChatHome() {
  const { t } = useApp();
  const create = useCreateThread();
  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-6xl flex-col md:flex-row">
      <ChatSidebar />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground"><Pill className="size-8" /></span>
        <h1 className="text-3xl">{t("PopiBot — ο ψηφιακός φαρμακοποιός σας", "PopiBot — your digital pharmacist")}</h1>
        <p className="max-w-md text-muted-foreground">{t("Ρωτήστε για προϊόντα, βιταμίνες ή συμπτώματα. Για επείγοντα, καλέστε 112.", "Ask about products, vitamins or symptoms. For emergencies, call 112.")}</p>
        <Button size="lg" onClick={create}>{t("Ξεκινήστε συνομιλία", "Start a chat")}</Button>
      </div>
    </div>
  );
}
