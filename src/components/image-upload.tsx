import { useState, useRef } from "react";
import { Upload, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const BUCKET = "workshops";

interface ImageUploadProps {
  label: string;
  currentUrl?: string | null;
  onUploaded: (url: string) => void;
  accept?: string;
  hint?: string;
}

function resolveDisplayUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http") || path.startsWith("blob:") || path.startsWith("data:")) return path;
  if (path.startsWith("/api/files/")) return `${BASE}${path}`;
  if (path.startsWith("/objects/")) return `${BASE}/api/storage${path}`;
  return path;
}

export function ImageUpload({ label, currentUrl, onUploaded, accept = "image/*", hint }: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const displayUrl = preview ?? resolveDisplayUrl(currentUrl);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Selecione um arquivo de imagem.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Imagem deve ter no máximo 8 MB.");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const { data: sess } = await supabase.auth.getUser();
      const userId = sess.user?.id ?? "anon";
      const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const key = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(key, file, { contentType: file.type, upsert: false });
      if (upErr) throw new Error(upErr.message);

      const publicPath = `/api/files/${BUCKET}/${key}`;
      setPreview(URL.createObjectURL(file));
      onUploaded(publicPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao fazer upload");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div
        className="relative border-2 border-dashed rounded-xl overflow-hidden cursor-pointer hover:border-primary/60 transition-colors group"
        style={{ minHeight: 120 }}
        onClick={() => !uploading && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file) handleFile(file);
        }}
      >
        {displayUrl ? (
          <>
            <img src={displayUrl} alt="preview" className="w-full h-32 object-cover" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <p className="text-white text-xs font-medium">Clique para trocar</p>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-32 gap-2 text-muted-foreground">
            {uploading
              ? <Loader2 className="h-6 w-6 animate-spin text-primary" />
              : <Upload className="h-6 w-6" />}
            <p className="text-xs">{uploading ? "Enviando..." : "Clique ou arraste a imagem aqui"}</p>
          </div>
        )}
        {uploading && displayUrl && (
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
          </div>
        )}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <div className="flex items-center gap-1.5 text-xs text-destructive">
          <X className="h-3.5 w-3.5" /> {error}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
      />
      {displayUrl && !uploading && (
        <Button variant="ghost" size="sm" className="text-xs text-muted-foreground h-7 px-2"
          onClick={(e) => { e.stopPropagation(); setPreview(null); onUploaded(""); }}>
          <X className="h-3 w-3 mr-1" /> Remover imagem
        </Button>
      )}
    </div>
  );
}
