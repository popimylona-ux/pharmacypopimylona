import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-state";
import { cn } from "@/lib/utils";

export const threadsKey = ["chat-threads"];

export function useCreateThread() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { session } = useApp();
  return async () => {
    if (!session) return;
    const { data, error } = await supabase.from("chat_threads").insert({ user_id: session.user.id }).select("id").single();
    if (error || !data) return;
    await qc.invalidateQueries({ queryKey: threadsKey });
    navigate({ to: "/chat/$threadId", params: { threadId: data.id } });
  };
}

export function ChatSidebar({ activeId }: { activeId?: string }) {
  const { t } = useApp();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const create = useCreateThread();
  const { data } = useQuery({
    queryKey: threadsKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("chat_threads").select("id,title,updated_at").order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  async function remove(id: string) {
    await supabase.from("chat_threads").delete().eq("id", id);
    await qc.invalidateQueries({ queryKey: threadsKey });
    if (id === activeId) navigate({ to: "/chat" });
  }
  return (
    <aside className="flex w-full flex-col gap-2 border-b p-3 md:w-64 md:border-b-0 md:border-r">
      <Button onClick={create}><Plus /> {t("Νέα συνομιλία", "New chat")}</Button>
      <div className="flex max-h-40 flex-col gap-1 overflow-y-auto md:max-h-none">
        {data?.map((th) => (
          <div key={th.id} className={cn("group flex items-center rounded-lg text-sm", th.id === activeId ? "bg-secondary" : "hover:bg-muted")}>
            <Link to="/chat/$threadId" params={{ threadId: th.id }} className="flex-1 truncate px-3 py-2">{th.title}</Link>
            <button onClick={() => remove(th.id)} className="p-2 opacity-0 group-hover:opacity-100" aria-label="Delete"><Trash2 className="size-4" /></button>
          </div>
        ))}
      </div>
    </aside>
  );
}
