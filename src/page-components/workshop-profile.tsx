import { useRoute } from "wouter";
import { useEffect, useRef, useState, useCallback } from "react";
import { 
  CheckCircle, MapPin, Clock, Phone, 
  MessageCircle, Globe, Share2, Heart, Shield,
  Zap, Wrench, Battery, Star, Send, X, Copy, Check, FileText,
  Snowflake, Sun, Home
} from "lucide-react";
import { RequestQuoteDialog } from "@/components/request-quote-dialog";
import { useGetWorkshopBySlug, useListReviews, useCreateReview } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { waLink, waMessages, waShareLink } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ReviewStars } from "@/components/review-stars";
import { useFavorites } from "@/hooks/use-favorites";
import { MapView } from "@/components/map-view";
import { MapErrorBoundary } from "@/components/map-error-boundary";
import { parseHorario, horarioToString } from "@/components/horario-selector";
import { serviceLabel } from "@/lib/services";
import { instagramLink } from "@/lib/instagram";
import { useReviewToast as useToast } from "@/hooks/use-review-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "@tanstack/react-router";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/** Convert an object storage path to a displayable URL */
function storageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http") || path.startsWith("data:")) return path;
  if (path.startsWith("/api/files/")) return `${BASE}${path}`;
  if (path.startsWith("/objects/")) return `${BASE}/api/storage${path}`;
  return path;
}

const ICON_MAP: Record<string, React.ElementType> = {
  "mecanica-ev":        Wrench,
  "eletrica":           Zap,
  "bateria-hv":         Battery,
  "carregadores":       Zap,
  "instalacoes":        Wrench,
  "diagnostico":        Zap,
  "hibridos":           Zap,
  "ar-condicionado":    Snowflake,
  "limpeza-placa-solar": Sun,
  "eletrica-residencial": Home,
  "desbloqueio-multimidia": Zap,
};

// ?embed=1 → hide header/footer (for WordPress iframe integration)
// Shared hook with sessionStorage persistence — imported from hooks
import { useEmbedMode } from "@/hooks/use-embed-mode";

// ── Inner content (no Layout wrapper) ─────────────────────────────────────────

function ProfileContent({ slug, embed }: { slug: string; embed: boolean }) {
  const { data: workshop, isLoading, error } = useGetWorkshopBySlug(slug, {
    query: { enabled: !!slug, queryKey: ["/api/workshops/slug", slug] }
  });

  const qc = useQueryClient();
  const { data: reviewsData } = useListReviews(
    { workshopId: workshop?.id || 0 },
    { query: { enabled: !!workshop?.id, queryKey: ["/api/reviews", workshop?.id] } }
  );

  const { isFavorite, toggleFavorite } = useFavorites();
  const { toast } = useToast();
  const createReview = useCreateReview();
  const { user } = useAuth();

  const [shareOpen, setShareOpen] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [quoteDialogOpen, setQuoteDialogOpen] = useState(false);

  useEffect(() => {
    function onOutsideClick(e: MouseEvent) {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    }
    if (shareOpen) document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, [shareOpen]);

  const handleShare = useCallback(async () => {
    if (!workshop) return;
    const url = window.location.href;
    const title = workshop.name;
    const text = `Confira ${workshop.name} na VoltiCar — especialistas em veículos elétricos e híbridos`;

    try {
      const { shareContent } = await import("@/lib/native/share");
      await shareContent({ title, text, url });
    } catch {
      setShareOpen(v => !v);
    }
  }, [workshop]);

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Link copiado!", description: window.location.href });
    }
  }, [toast]);

  // Review form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewName, setReviewName] = useState("");
  const [reviewComment, setReviewComment] = useState("");

  function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !workshop?.id || reviewRating === 0) return;
    createReview.mutate(
      { data: { workshopId: workshop.id, rating: reviewRating, authorName: reviewName || "Anônimo", comment: reviewComment || undefined } },
      {
        onSuccess: () => {
          toast({ title: "Avaliação enviada!", description: "Obrigado! Sua avaliação será publicada após aprovação da equipe VoltiCar." });
          setShowReviewForm(false);
          setReviewRating(0);
          setReviewName("");
          setReviewComment("");
          qc.invalidateQueries({ queryKey: ["/api/reviews", workshop.id] });
        },
        onError: () => toast({ variant: "destructive", title: "Erro ao enviar avaliação" }),
      }
    );
  }

  // Geocode address → real map coordinates (Nominatim)
  const [mapCoords, setMapCoords] = useState<[number, number] | null>(null);
  useEffect(() => {
    if (!workshop) return;
    setMapCoords(null);
    const q = encodeURIComponent(
      `${workshop.address}, ${workshop.neighborhood}, ${workshop.city}, ${workshop.state}, Brasil`
    );
    fetch(`https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1&countrycodes=br`, {
      headers: { "User-Agent": "VoltiCar/1.0" },
    })
      .then((r) => r.json())
      .then((data: Array<{ lat: string; lon: string }>) => {
        if (data?.[0]) {
          setMapCoords([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
        } else {
          setMapCoords([workshop.lat, workshop.lng]);
        }
      })
      .catch(() => setMapCoords([workshop.lat, workshop.lng]));
  }, [workshop?.id]);

  // Track view once per page load
  const tracked = useRef(false);
  useEffect(() => {
    if (!workshop?.id || tracked.current) return;
    tracked.current = true;
    fetch(`${BASE}/api/workshops/${workshop.id}/track-view`, {
      method: "POST", credentials: "include",
    }).catch(() => {});
  }, [workshop?.id]);

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Skeleton className="h-64 w-full rounded-2xl mb-8" />
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-4">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-32 w-full mt-8" />
          </div>
          <div><Skeleton className="h-64 w-full rounded-xl" /></div>
        </div>
      </div>
    );
  }

  if (error || !workshop) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl font-bold mb-4">Oficina não encontrada</h1>
        <p className="text-muted-foreground mb-8">O link pode estar quebrado ou a oficina foi removida.</p>
        <Button onClick={() => window.history.back()}>Voltar</Button>
      </div>
    );
  }

  const isFav = isFavorite(workshop.id);

  return (
    <>
      {/* Banner */}
      <div className="w-full h-[200px] md:h-[320px] bg-muted relative">
        {storageUrl(workshop.bannerUrl) ? (
          <img src={storageUrl(workshop.bannerUrl)!} alt={workshop.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-secondary" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />
      </div>

      <div className={`container mx-auto px-4 relative -mt-20 md:-mt-32 pb-20 ${embed ? "pt-4" : ""}`}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">

            {/* Header Info */}
            <div className="bg-card rounded-2xl p-6 shadow-sm border">
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="w-24 h-24 rounded-xl border-4 border-background bg-card shadow-md shrink-0 overflow-hidden">
                  {storageUrl(workshop.logoUrl) ? (
                    <img src={storageUrl(workshop.logoUrl)!} alt={workshop.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-bold text-2xl">
                      {workshop.name.substring(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <h1 className="text-3xl font-bold">{workshop.name}</h1>
                    {workshop.verified && (
                      <Badge className="bg-primary/90 hover:bg-primary border-none text-white gap-1 py-1">
                        <CheckCircle className="h-3.5 w-3.5" /> Verificada VoltiCar
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-muted-foreground mb-4">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4" />
                      <span>{workshop.neighborhood}, {workshop.city}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <ReviewStars rating={workshop.avgRating} />
                      <span className="font-medium text-foreground ml-1">{workshop.avgRating.toFixed(1)}</span>
                      <span>({workshop.reviewCount} avaliações)</span>
                    </div>
                  </div>

                  <div className="flex gap-2 flex-wrap">
                    <Button
                      className="bg-primary hover:bg-primary/90 text-white"
                      onClick={() => setQuoteDialogOpen(true)}
                    >
                      <FileText className="mr-2 h-4 w-4" /> Pedir orçamento
                    </Button>
                    <Button
                      className="bg-[#25D366] hover:bg-[#20bd5a] text-white"
                      onClick={() => {
                        if (!workshop.whatsapp) return;
                        fetch(`${BASE}/api/workshops/${workshop.id}/track-click`, {
                          method: "POST", credentials: "include",
                        }).catch(() => {});
                        const href = waLink(workshop.whatsapp, waMessages.oficina(workshop.name));
                        if (href) window.open(href, "_blank");
                      }}
                      disabled={!workshop.whatsapp}
                    >
                      <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
                    </Button>
                    <Button variant="outline" size="icon" onClick={() => toggleFavorite(workshop.id)}>
                      <Heart className={`h-4 w-4 ${isFav ? "fill-primary text-primary" : ""}`} />
                    </Button>
                    <div className="relative" ref={shareRef}>
                      <Button variant="outline" size="icon" onClick={handleShare}>
                        <Share2 className="h-4 w-4" />
                      </Button>
                      {shareOpen && (
                        <div className="absolute right-0 top-full mt-2 w-52 bg-card border rounded-xl shadow-xl z-50 overflow-hidden">
                          <p className="text-xs font-semibold text-muted-foreground px-3 pt-3 pb-1 uppercase tracking-wide">Compartilhar</p>
                          <a
                            href={waShareLink(`${workshop.name} — especialistas em EVs\n${window.location.href}`)}
                            target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted transition-colors"
                            onClick={() => setShareOpen(false)}
                          >
                            <span className="text-[#25D366] text-base">●</span> WhatsApp
                          </a>
                          <a
                            href={`https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(workshop.name)}`}
                            target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted transition-colors"
                            onClick={() => setShareOpen(false)}
                          >
                            <span className="text-[#2AABEE] text-base">●</span> Telegram
                          </a>
                          <a
                            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`}
                            target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted transition-colors"
                            onClick={() => setShareOpen(false)}
                          >
                            <span className="text-[#1877F2] text-base">●</span> Facebook
                          </a>
                          <button
                            className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted transition-colors w-full text-left border-t"
                            onClick={() => { copyLink(); setShareOpen(false); }}
                          >
                            {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4 text-muted-foreground" />}
                            {copied ? "Copiado!" : "Copiar link"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* About */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold">Sobre a Oficina</h2>
              <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                {workshop.description || "Nenhuma descrição fornecida."}
              </p>
            </div>

            {/* Gallery */}
            {workshop.images && workshop.images.length > 0 && (
              <>
                <Separator />
                <div className="space-y-4">
                  <h2 className="text-xl font-bold">Fotos</h2>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {workshop.images.map((img: { id: number; url: string; caption?: string | null }) => (
                      <a key={img.id} href={storageUrl(img.url) ?? img.url} target="_blank" rel="noopener noreferrer"
                        className="aspect-video rounded-xl overflow-hidden bg-muted block hover:opacity-90 transition-opacity">
                        <img
                          src={storageUrl(img.url) ?? img.url}
                          alt={img.caption ?? "Foto"}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Separator />

            {/* Services & Brands */}
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-4">Especialidades</h2>
                <div className="flex flex-wrap gap-2">
                  {workshop.serviceTypes?.map(service => {
                    const Icon = ICON_MAP[service] || Zap;
                    return (
                      <Badge key={service} variant="secondary" className="px-3 py-1.5 text-sm bg-primary/10 text-primary hover:bg-primary/20 border-none">
                        <Icon className="mr-2 h-4 w-4" /> {serviceLabel(service)}
                      </Badge>
                    );
                  })}
                </div>
              </div>

              {workshop.brands && workshop.brands.length > 0 && (
                <div>
                  <h3 className="font-semibold text-muted-foreground mb-3 text-sm uppercase tracking-wider">Marcas Atendidas</h3>
                  <div className="flex flex-wrap gap-2">
                    {workshop.brands.map(brand => (
                      <Badge key={brand} variant="outline" className="px-3 py-1 bg-background text-sm">{brand}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Reviews */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Avaliações</h2>
                {!showReviewForm && (
                  user ? <Button variant="outline" onClick={() => setShowReviewForm(true)}>
                    <Star className="h-4 w-4 mr-2" /> Escrever Avaliação
                  </Button> : <Button variant="outline" asChild><Link to="/entrar">Entrar para avaliar</Link></Button>
                )}
              </div>

              {/* Inline review form */}
              {showReviewForm && (
                <form onSubmit={submitReview} className="bg-card border rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-semibold">Sua avaliação</p>
                    <button type="button" onClick={() => setShowReviewForm(false)} className="text-muted-foreground hover:text-foreground">
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Interactive star picker */}
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Nota *</p>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onMouseEnter={() => setReviewHover(n)}
                          onMouseLeave={() => setReviewHover(0)}
                          onClick={() => setReviewRating(n)}
                          className="p-0.5 focus:outline-none"
                          aria-label={`${n} estrelas`}
                        >
                          <Star
                            className={`h-7 w-7 transition-colors ${
                              n <= (reviewHover || reviewRating)
                                ? "fill-yellow-400 text-yellow-400"
                                : "text-muted-foreground/30"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    {reviewRating === 0 && <p className="text-xs text-muted-foreground mt-1">Clique nas estrelas para dar uma nota</p>}
                  </div>

                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Seu nome</p>
                    <Input
                      placeholder="Nome (opcional)"
                      value={reviewName}
                      onChange={(e) => setReviewName(e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>

                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Comentário</p>
                    <Textarea
                      placeholder="Conte sua experiência com esta oficina..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      className="h-24 text-sm resize-none"
                    />
                  </div>

                  <div className="flex gap-2 justify-end">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setShowReviewForm(false)}>Cancelar</Button>
                    <Button type="submit" size="sm" disabled={!user || reviewRating === 0 || createReview.isPending}>
                      {createReview.isPending ? "Enviando..." : <><Send className="h-3.5 w-3.5 mr-1.5" />Enviar avaliação</>}
                    </Button>
                  </div>
                </form>
              )}

              {reviewsData && reviewsData.length > 0 ? (
                <div className="space-y-4">
                  {reviewsData.map(review => (
                    <div key={review.id} className="bg-card p-5 rounded-xl border">
                      <div className="flex justify-between items-start mb-2">
                        <div className="font-semibold">{review.authorName || "Usuário anônimo"}</div>
                        <ReviewStars rating={review.rating} size="sm" />
                      </div>
                      <p className="text-muted-foreground text-sm">{review.comment}</p>
                      {review.ownerReply && (
                        <div className="mt-4 bg-muted/50 p-3 rounded-lg border-l-2 border-primary text-sm">
                          <span className="font-semibold block mb-1">Resposta da oficina:</span>
                          <span className="text-muted-foreground">{review.ownerReply}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">Ainda não há avaliações. Seja o primeiro a avaliar!</p>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <div className="bg-card rounded-2xl border shadow-sm overflow-hidden lg:sticky lg:top-20">
              <div className="h-[220px] w-full bg-muted">
                {mapCoords ? (
                  <MapErrorBoundary>
                    <MapView
                      key={`map-${workshop.id}`}
                      workshops={[{ ...workshop, lat: mapCoords[0], lng: mapCoords[1] }]}
                      center={mapCoords}
                      zoom={16}
                    />
                  </MapErrorBoundary>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                    Carregando mapa…
                  </div>
                )}
              </div>

              <div className="p-6 space-y-6">
                <div className="space-y-4">
                  <div className="flex gap-3">
                    <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <div className="font-medium text-sm">{workshop.address}</div>
                      <div className="text-muted-foreground text-sm">{workshop.neighborhood}, {workshop.city} - {workshop.state}</div>
                      <div className="text-muted-foreground text-sm">{workshop.zipCode}</div>
                    </div>
                  </div>

                  {workshop.openingHours && (
                    <div className="flex gap-3">
                      <Clock className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                      <div className="text-sm font-medium whitespace-pre-line">
                        {horarioToString(parseHorario(workshop.openingHours))}
                      </div>
                    </div>
                  )}

                  {workshop.whatsapp && (
                    <div className="flex gap-3 items-center">
                      <MessageCircle className="h-5 w-5 text-[#25D366] shrink-0" />
                      <a
                        href={waLink(workshop.whatsapp, waMessages.oficina(workshop.name)) ?? "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        +55 {workshop.whatsapp.replace(/\D/g, "").replace(/^55/, "").replace(/(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3")}
                      </a>
                    </div>
                  )}

                  {workshop.phone && (
                    <div className="flex gap-3 items-center">
                      <Phone className="h-5 w-5 text-primary shrink-0" />
                      <a href={`tel:${workshop.phone.replace(/\D/g, "")}`} className="text-sm font-medium hover:underline">
                        {workshop.phone}
                      </a>
                    </div>
                  )}

                  {(() => {
                    const ig = instagramLink((workshop as { instagram?: string | null }).instagram);
                    if (!ig) return null;
                    return (
                      <div className="flex gap-3 items-center">
                        <svg viewBox="0 0 24 24" className="h-5 w-5 text-primary shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
                        <a href={ig.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline line-clamp-1">
                          @{ig.handle}
                        </a>
                      </div>
                    );
                  })()}

                  {workshop.website && (
                    <div className="flex gap-3 items-center">
                      <Globe className="h-5 w-5 text-primary shrink-0" />
                      <a href={workshop.website} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:underline line-clamp-1">
                        {workshop.website.replace(/^https?:\/\//, "")}
                      </a>
                    </div>
                  )}
                </div>

                <div className="bg-primary/5 rounded-xl p-4 border border-primary/20">
                  <h3 className="font-semibold flex items-center gap-2 mb-2 text-sm">
                    <Shield className="h-4 w-4 text-primary" /> Garantia VoltiCar
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Ao clicar e agendar um serviço, você terá a melhor experiência — todas as oficinas da VoltiCar são especializadas em veículos elétricos e híbridos, garantindo atendimento técnico de excelência.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <RequestQuoteDialog
        open={quoteDialogOpen}
        onOpenChange={setQuoteDialogOpen}
        workshopId={workshop.id}
        workshopName={workshop.name}
      />
    </>
  );
}

// ── Page wrapper — uses Layout only when not in embed mode ────────────────────

export default function WorkshopProfile() {
  const [, params] = useRoute("/oficina/:slug");
  const slug = params?.slug || "";
  const embed = useEmbedMode();

  if (embed) {
    return (
      <div style={{ background: "var(--background)", minHeight: "100vh" }}>
        <ProfileContent slug={slug} embed />
      </div>
    );
  }

  return (
    <Layout>
      <ProfileContent slug={slug} embed={false} />
    </Layout>
  );
}
