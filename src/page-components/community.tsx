import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useUserVehicles } from "@/hooks/use-garage";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Heart, MessageCircle, Image as ImageIcon, Send, Loader2, X, Trash2, Users, Car } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

type Post = {
  id: string;
  author_id: string;
  content: string;
  image_url: string | null;
  model_id: number | null;
  likes_count: number;
  comments_count: number;
  created_at: string;
  author?: { display_name: string; avatar_url: string | null };
  liked?: boolean;
};
type Comment = {
  id: string;
  post_id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  author?: { display_name: string; avatar_url: string | null };
};

type ModelTab = { id: number; label: string };

function initials(name: string) {
  return name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
}

function timeAgo(iso: string) {
  try { return formatDistanceToNow(new Date(iso), { locale: ptBR, addSuffix: true }); }
  catch { return ""; }
}

async function fetchAuthorsMap(ids: string[]) {
  if (!ids.length) return {} as Record<string, { display_name: string; avatar_url: string | null }>;
  const { data } = await supabase
    .from("community_profiles")
    .select("user_id, display_name, avatar_url")
    .in("user_id", ids);
  const map: Record<string, { display_name: string; avatar_url: string | null }> = {};
  (data ?? []).forEach((p: any) => { map[p.user_id] = { display_name: p.display_name, avatar_url: p.avatar_url }; });
  const missing = ids.filter(id => !map[id]);
  if (missing.length) {
    const { data: u } = await (supabase as any).rpc("get_public_user_profiles", { _auth_ids: missing });
    (u ?? []).forEach((row: any) => { map[row.auth_user_id] = { display_name: row.name || "Membro", avatar_url: null }; });
  }
  ids.forEach(id => { if (!map[id]) map[id] = { display_name: "Membro", avatar_url: null }; });
  return map;
}

function readQueryModelId(): number | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("modelo");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export default function CommunityPage() {
  const { user } = useAuth();
  const { data: userVehicles } = useUserVehicles(!!user);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null); // null = Geral
  const fileRef = useRef<HTMLInputElement>(null);

  // Lista de modelos do usuário (únicos)
  const modelTabs: ModelTab[] = useMemo(() => {
    const map = new Map<number, string>();
    (userVehicles ?? []).forEach((uv) => {
      const m = uv.model;
      if (m?.id) {
        const label = `${uv.brand?.name ?? ""} ${m.name}`.trim();
        if (!map.has(m.id)) map.set(m.id, label);
      }
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [userVehicles]);

  // Pré-seleciona via ?modelo= se o usuário tem aquele modelo
  useEffect(() => {
    const q = readQueryModelId();
    if (q && modelTabs.some((m) => m.id === q)) setSelectedModelId(q);
  }, [modelTabs]);

  const currentTabLabel = selectedModelId
    ? modelTabs.find((m) => m.id === selectedModelId)?.label ?? "Comunidade"
    : "Comunidade Geral";

  async function ensureProfile() {
    if (!user) return;
    const { data } = await supabase.from("community_profiles").select("user_id").eq("user_id", user.authUserId).maybeSingle();
    if (!data) {
      await supabase.from("community_profiles").insert({ user_id: user.authUserId, display_name: user.name });
    }
  }

  async function loadPosts() {
    setLoading(true);
    let query = supabase
      .from("community_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (selectedModelId == null) {
      query = query.is("model_id", null);
    } else {
      query = query.eq("model_id", selectedModelId);
    }
    const { data, error } = await query;
    if (error) { toast.error("Erro ao carregar posts"); setLoading(false); return; }
    const list = (data as Post[]) ?? [];
    const authors = await fetchAuthorsMap(Array.from(new Set(list.map(p => p.author_id))));
    let likedSet = new Set<string>();
    if (user && list.length) {
      const { data: likes } = await supabase
        .from("community_likes")
        .select("post_id")
        .eq("user_id", user.authUserId)
        .in("post_id", list.map(p => p.id));
      likedSet = new Set((likes ?? []).map((l: any) => l.post_id));
    }
    setPosts(list.map(p => ({ ...p, author: authors[p.author_id], liked: likedSet.has(p.id) })));
    setLoading(false);
  }

  useEffect(() => {
    loadPosts();
    if (user) ensureProfile();
    const ch = supabase
      .channel(`community-feed-${selectedModelId ?? "geral"}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "community_posts" }, () => loadPosts())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "community_posts" }, (payload) => {
        setPosts(prev => prev.map(p => p.id === (payload.new as any).id ? { ...p, ...(payload.new as any) } : p));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.authUserId, selectedModelId]);

  function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast.error("Imagem deve ter no máximo 5MB"); return; }
    setImageFile(f);
    setImagePreview(URL.createObjectURL(f));
  }

  function clearImage() {
    setImageFile(null);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handlePost() {
    if (!user) { toast.error("Faça login para postar"); return; }
    if (!content.trim() && !imageFile) { toast.error("Escreva algo ou anexe uma foto"); return; }
    setPosting(true);
    try {
      await ensureProfile();
      let imageUrl: string | null = null;
      if (imageFile) {
        const ext = imageFile.name.split(".").pop() || "jpg";
        const path = `${user.authUserId}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("community").upload(path, imageFile, { upsert: false });
        if (upErr) throw upErr;
        const { data: signed } = await supabase.storage.from("community").createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
        imageUrl = signed?.signedUrl ?? null;
      }
      const { error } = await supabase.from("community_posts").insert({
        author_id: user.authUserId,
        content: content.trim() || "📷",
        image_url: imageUrl,
        model_id: selectedModelId,
      });
      if (error) throw error;
      setContent(""); clearImage();
      toast.success("Post publicado!");
      loadPosts();
      import("@/lib/permission-nudge").then(m => m.nudgePushPermission("generic")).catch(() => {});
      try {
        const { notifyAdminEvent } = await import("@/lib/admin-notify.functions");
        notifyAdminEvent({ data: { kind: "comment_created", title: "Novo post na comunidade", details: { autor: user.name || user.email || user.authUserId, conteudo: (content.trim() || "📷").slice(0, 140), imagem: imageUrl || "—", comunidade: currentTabLabel } } }).catch(() => {});
      } catch {}
    } catch (e: any) {
      toast.error(e?.message || "Erro ao publicar");
    } finally {
      setPosting(false);
    }
  }

  async function toggleLike(post: Post) {
    if (!user) { toast.error("Faça login para curtir"); return; }
    if (post.liked) {
      setPosts(prev => prev.map(p => p.id === post.id ? { ...p, liked: false, likes_count: Math.max(0, p.likes_count - 1) } : p));
      await supabase.from("community_likes").delete().eq("post_id", post.id).eq("user_id", user.authUserId);
    } else {
      setPosts(prev => prev.map(p => p.id === post.id ? { ...p, liked: true, likes_count: p.likes_count + 1 } : p));
      const { error } = await supabase.from("community_likes").insert({ post_id: post.id, user_id: user.authUserId });
      if (error && !String(error.message).includes("duplicate")) toast.error("Erro ao curtir");
    }
  }

  async function deletePost(post: Post) {
    if (!confirm("Apagar este post?")) return;
    const { error } = await supabase.from("community_posts").delete().eq("id", post.id);
    if (error) { toast.error("Erro ao apagar"); return; }
    setPosts(prev => prev.filter(p => p.id !== post.id));
    toast.success("Post apagado");
  }

  return (
    <div className="container mx-auto max-w-2xl px-4 py-6 space-y-6">
      <div>
        <h1 className="fluid-2xl font-bold">Comunidade VoltiCar</h1>
        <p className="text-muted-foreground text-sm">
          {selectedModelId
            ? `Conversa exclusiva entre donos de ${currentTabLabel}`
            : "Compartilhe sua experiência com elétricos e híbridos"}
        </p>
      </div>

      {/* Tabs de comunidade */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
        <button
          onClick={() => setSelectedModelId(null)}
          className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
            selectedModelId === null
              ? "bg-foreground text-background border-foreground"
              : "bg-background hover:bg-muted border-border text-foreground"
          }`}
        >
          <Users className="w-3.5 h-3.5" /> Geral
        </button>
        {modelTabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setSelectedModelId(t.id)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              selectedModelId === t.id
                ? "bg-foreground text-background border-foreground"
                : "bg-background hover:bg-muted border-border text-foreground"
            }`}
          >
            <Car className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
        {user && modelTabs.length === 0 && (
          <span className="text-xs text-muted-foreground self-center pl-1">
            Cadastre um veículo na garagem para ver comunidades por modelo.
          </span>
        )}
      </div>

      {/* Composer */}
      {user ? (
        <div className="rounded-2xl border bg-card p-4 space-y-3">
          {selectedModelId && (
            <Badge variant="secondary" className="text-xs">
              Postando em: {currentTabLabel}
            </Badge>
          )}
          <div className="flex gap-3">
            <Avatar className="h-10 w-10"><AvatarFallback>{initials(user.name)}</AvatarFallback></Avatar>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={selectedModelId ? `O que rola com seu ${currentTabLabel}?` : "O que está acontecendo com seu EV?"}
              maxLength={4000}
              className="resize-none min-h-[80px]"
            />
          </div>
          {imagePreview && (
            <div className="relative inline-block">
              <img src={imagePreview} alt="" className="max-h-48 rounded-lg" />
              <button onClick={clearImage} className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1"><X className="w-3.5 h-3.5" /></button>
            </div>
          )}
          <div className="flex items-center justify-between">
            <input ref={fileRef} type="file" accept="image/*" onChange={onPickImage} className="hidden" />
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              <ImageIcon className="w-4 h-4 mr-1" /> Foto
            </Button>
            <Button onClick={handlePost} disabled={posting} size="sm">
              {posting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Send className="w-4 h-4 mr-1" />}
              Publicar
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border bg-card p-6 text-center">
          <p className="text-muted-foreground mb-3">Entre para participar da comunidade</p>
          <Button asChild><Link href="/entrar">Entrar</Link></Button>
        </div>
      )}

      {/* Feed */}
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : posts.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>
            {selectedModelId
              ? `Ainda não há posts em ${currentTabLabel}. Seja o primeiro!`
              : "Ainda não há posts. Seja o primeiro!"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map(post => (
            <PostCard key={post.id} post={post} currentUserId={user?.authUserId} onLike={toggleLike} onDelete={deletePost} />
          ))}
        </div>
      )}
    </div>
  );
}

function PostCard({ post, currentUserId, onLike, onDelete }: { post: Post; currentUserId?: string; onLike: (p: Post) => void; onDelete: (p: Post) => void; }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);

  async function loadComments() {
    setLoading(true);
    const { data } = await supabase
      .from("community_comments")
      .select("*")
      .eq("post_id", post.id)
      .order("created_at", { ascending: true });
    const list = (data as Comment[]) ?? [];
    const authors = await fetchAuthorsMap(Array.from(new Set(list.map(c => c.author_id))));
    setComments(list.map(c => ({ ...c, author: authors[c.author_id] })));
    setLoading(false);
  }

  useEffect(() => {
    if (!open) return;
    loadComments();
    const ch = supabase
      .channel(`post-${post.id}-comments`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "community_comments", filter: `post_id=eq.${post.id}` }, () => loadComments())
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "community_comments", filter: `post_id=eq.${post.id}` }, () => loadComments())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, post.id]);

  async function sendComment() {
    if (!currentUserId) { toast.error("Faça login para comentar"); return; }
    if (!draft.trim()) return;
    setSending(true);
    const commentContent = draft.trim();
    const { error } = await supabase.from("community_comments").insert({
      post_id: post.id,
      author_id: currentUserId,
      parent_id: replyTo?.id ?? null,
      content: commentContent,
    });
    setSending(false);
    if (error) { toast.error("Erro ao comentar"); return; }
    setDraft(""); setReplyTo(null);
    try {
      const { notifyAdminEvent } = await import("@/lib/admin-notify.functions");
      notifyAdminEvent({ data: { kind: "comment_created", title: "Novo comentário na comunidade", details: { postId: post.id, conteudo: commentContent.slice(0, 140), respondeu: replyTo?.id || "—" } } }).catch(() => {});
    } catch {}
  }

  async function removeComment(c: Comment) {
    if (!confirm("Apagar comentário?")) return;
    const { error } = await supabase.from("community_comments").delete().eq("id", c.id);
    if (error) { toast.error("Erro ao apagar"); return; }
  }

  const threaded = useMemo(() => {
    const roots = comments.filter(c => !c.parent_id);
    const childrenOf = (id: string) => comments.filter(c => c.parent_id === id);
    return { roots, childrenOf };
  }, [comments]);

  return (
    <article className="rounded-2xl border bg-card overflow-hidden">
      <div className="p-4">
        <div className="flex items-center gap-3 mb-3">
          <Avatar className="h-10 w-10">
            {post.author?.avatar_url && <AvatarImage src={post.author.avatar_url} />}
            <AvatarFallback>{initials(post.author?.display_name || "U")}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{post.author?.display_name || "Membro"}</p>
            <p className="text-xs text-muted-foreground">{timeAgo(post.created_at)}</p>
          </div>
          {currentUserId === post.author_id && (
            <button onClick={() => onDelete(post)} className="text-muted-foreground hover:text-destructive p-1">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
        <p className="text-sm whitespace-pre-wrap mb-3">{post.content}</p>
        {post.image_url && (
          <img src={post.image_url} alt="" className="rounded-xl w-full max-h-[500px] object-cover mb-3" loading="lazy" />
        )}
        <div className="flex items-center gap-4 pt-2 border-t">
          <button onClick={() => onLike(post)} className={`flex items-center gap-1.5 text-sm transition-colors ${post.liked ? "text-red-500" : "text-muted-foreground hover:text-foreground"}`}>
            <Heart className={`w-5 h-5 ${post.liked ? "fill-current" : ""}`} />
            {post.likes_count}
          </button>
          <button onClick={() => setOpen(o => !o)} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <MessageCircle className="w-5 h-5" />
            {post.comments_count}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t bg-muted/30 p-4 space-y-3">
          {loading ? (
            <div className="flex justify-center py-4"><Loader2 className="w-4 h-4 animate-spin" /></div>
          ) : (
            <div className="space-y-3">
              {threaded.roots.map(c => (
                <CommentItem key={c.id} comment={c} children={threaded.childrenOf(c.id)} currentUserId={currentUserId} onReply={setReplyTo} onDelete={removeComment} />
              ))}
              {threaded.roots.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">Seja o primeiro a comentar</p>}
            </div>
          )}
          {currentUserId ? (
            <div className="flex gap-2 pt-2 border-t">
              <div className="flex-1">
                {replyTo && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground bg-background rounded px-2 py-1 mb-1">
                    Respondendo a <strong>{replyTo.author?.display_name || "membro"}</strong>
                    <button onClick={() => setReplyTo(null)}><X className="w-3 h-3" /></button>
                  </div>
                )}
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={replyTo ? "Sua resposta…" : "Escreva um comentário…"}
                  maxLength={2000}
                  className="resize-none min-h-[60px] bg-background"
                />
              </div>
              <Button onClick={sendComment} disabled={sending || !draft.trim()} size="sm">
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground text-center"><Link href="/entrar" className="underline">Entre</Link> para comentar</p>
          )}
        </div>
      )}
    </article>
  );
}

function CommentItem({ comment, children, currentUserId, onReply, onDelete }: { comment: Comment; children: Comment[]; currentUserId?: string; onReply: (c: Comment) => void; onDelete: (c: Comment) => void; }) {
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Avatar className="h-7 w-7">
          {comment.author?.avatar_url && <AvatarImage src={comment.author.avatar_url} />}
          <AvatarFallback className="text-[10px]">{initials(comment.author?.display_name || "U")}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="bg-background rounded-lg px-3 py-2">
            <p className="text-xs font-semibold">{comment.author?.display_name || "Membro"}</p>
            <p className="text-sm whitespace-pre-wrap break-words">{comment.content}</p>
          </div>
          <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
            <span>{timeAgo(comment.created_at)}</span>
            {currentUserId && <button onClick={() => onReply(comment)} className="hover:text-foreground">Responder</button>}
            {currentUserId === comment.author_id && <button onClick={() => onDelete(comment)} className="hover:text-destructive">Apagar</button>}
          </div>
        </div>
      </div>
      {children.length > 0 && (
        <div className="ml-9 space-y-2">
          {children.map(child => (
            <CommentItem key={child.id} comment={child} children={[]} currentUserId={currentUserId} onReply={onReply} onDelete={onDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
