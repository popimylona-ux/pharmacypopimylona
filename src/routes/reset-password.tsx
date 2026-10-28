import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Νέος κωδικός — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Ορίστε νέο κωδικό πρόσβασης." },
      { property: "og:title", content: "Νέος κωδικός" },
      { property: "og:description", content: "Ορίστε νέο κωδικό πρόσβασης." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const [pw, setPw] = useState("");
  const navigate = useNavigate();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return void toast.error(error.message);
    toast.success("Ο κωδικός άλλαξε.");
    navigate({ to: "/account" });
  }
  return (
    <form onSubmit={save} className="mx-auto flex max-w-sm flex-col gap-4 px-4 py-16">
      <h1 className="text-3xl">Νέος κωδικός</h1>
      <Input type="password" minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} required />
      <Button type="submit">Αποθήκευση</Button>
    </form>
  );
}
