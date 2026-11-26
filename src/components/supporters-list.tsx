import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Heart, Sparkles } from "lucide-react";

interface Supporter {
  id: string;
  display_name: string;
  message: string | null;
  anonymous: boolean;
  created_at: string;
}

export function SupportersList() {
  const [list, setList] = useState<Supporter[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const { data } = await (supabase as any)
      .from("supporters")
      .select("id,display_name,message,anonymous,created_at")
      .eq("approved", true)
      .order("created_at", { ascending: false })
      .limit(100);
    setList(data ?? []);
    setLoading(false);
  }
  useEffect(() => {
    load();
    window.addEventListener("volticar:donation-confirmed", load);
    return () => window.removeEventListener("volticar:donation-confirmed", load);
  }, []);

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="w-4 h-4 text-amber-500" />
        <h3 className="font-bold text-base">Apoiadores</h3>
      </div>

      {loading ? (
        <div className="h-20 rounded-xl bg-muted animate-pulse" />
      ) : list.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">
          Seja o primeiro a apoiar e aparecer aqui 💚
        </p>
      ) : (
        <ul className="divide-y max-h-[210px] overflow-y-auto pr-1 -mr-1">
          {list.map((s) => (
            <li key={s.id} className="py-2.5 flex items-start gap-2.5">
              <Heart className="w-4 h-4 text-rose-500 fill-rose-500 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">
                  {s.anonymous ? "Apoiador anônimo" : s.display_name}
                </div>
                {s.message && (
                  <div className="text-xs text-muted-foreground italic">"{s.message}"</div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
