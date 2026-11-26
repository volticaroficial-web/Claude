import { Workshop } from "@workspace/api-client-react";
import { Link } from "wouter";
import { serviceLabel } from "@/lib/services";
import { waLink, waMessages } from "@/lib/whatsapp";
import { providerMeta } from "@/lib/provider-types";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function storageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http") || path.startsWith("data:")) return path;
  if (path.startsWith("/api/files/")) return `${BASE}${path}`;
  if (path.startsWith("/objects/")) return `${BASE}/api/storage${path}`;
  return path;
}
import { MessageCircle, MapPin, CheckCircle, Navigation, Heart, Star, Phone, Globe, AtSign as Instagram } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ReviewStars } from "./review-stars";
import { useFavorites } from "@/hooks/use-favorites";
import { useEmbedMode, embedLink } from "@/hooks/use-embed-mode";

interface WorkshopCardProps {
  workshop: Workshop;
  layout?: "grid" | "list" | "carousel";
}

/** Normaliza @perfil / URL completa para um link do Instagram. */
function instagramUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const v = String(raw).trim();
  if (!v) return null;
  if (v.startsWith("http")) return v;
  return `https://instagram.com/${v.replace(/^@/, "").replace(/^instagram\.com\//, "")}`;
}

function ContactRow({ workshop, size = "sm" }: { workshop: Workshop; size?: "sm" | "xs" }) {
  const ig = instagramUrl((workshop as any).instagram);
  const site = (workshop as any).website as string | null | undefined;
  const phone = workshop.phone;
  if (!ig && !site && !phone) return null;
  const cls = size === "xs" ? "h-3.5 w-3.5" : "h-4 w-4";
  const stop = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
  return (
    <div className="flex items-center gap-2 mb-3 relative z-10">
      {ig && (
        <a
          href={ig} target="_blank" rel="noopener noreferrer" aria-label="Instagram"
          onClick={(e) => { stop(e); window.open(ig, "_blank", "noopener"); }}
          className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-muted text-muted-foreground hover:text-pink-500 hover:bg-pink-500/10 transition-colors"
        >
          <Instagram className={cls} />
        </a>
      )}
      {phone && (
        <a
          href={`tel:${phone}`} aria-label="Telefone"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-muted text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
        >
          <Phone className={cls} />
        </a>
      )}
      {site && (
        <a
          href={site.startsWith("http") ? site : `https://${site}`} target="_blank" rel="noopener noreferrer" aria-label="Site"
          onClick={(e) => { stop(e); window.open(site.startsWith("http") ? site : `https://${site}`, "_blank", "noopener"); }}
          className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-muted text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
        >
          <Globe className={cls} />
        </a>
      )}
    </div>
  );
}

export function WorkshopCard({ workshop, layout = "grid" }: WorkshopCardProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const isFav = isFavorite(workshop.id);

  const formatDistance = (dist?: number | null) => {
    if (!dist) return null;
    return dist < 1 ? `${(dist * 1000).toFixed(0)}m` : `${dist.toFixed(1)}km`;
  };

  const badgeConfig = {
    premium: { color: "bg-blue-500 hover:bg-blue-600", text: "Premium" },
    sponsored: { color: "bg-amber-500 hover:bg-amber-600", text: "Patrocinado" },
    free: { color: "", text: "" }
  };

  const _pmeta = providerMeta(workshop.providerType);
  const providerBadge = _pmeta.id === "oficina" ? null : { label: _pmeta.short, color: _pmeta.badgeClass };

  const embed = useEmbedMode();
  const officinLink = embedLink(`/oficina/${workshop.slug}`, embed);

  const handleWhatsApp = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!workshop.whatsapp) return;
    const href = waLink(workshop.whatsapp, waMessages.oficina(workshop.name));
    if (href) window.open(href, "_blank");
  };

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(workshop.id);
  };

  if (layout === "list") {
    return (
      <Card className="overflow-hidden hover:border-primary/50 transition-colors group">
        <Link href={officinLink}>
          <div className="flex flex-col sm:flex-row h-full">
            <div className="relative w-full sm:w-[240px] h-[160px] sm:h-auto shrink-0 bg-muted">
              {storageUrl(workshop.bannerUrl) ? (
                <img 
                  src={storageUrl(workshop.bannerUrl)!} 
                  alt={workshop.name} 
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-secondary text-muted-foreground">
                  Sem imagem
                </div>
              )}
              
              <div className="absolute top-2 left-2 flex flex-col gap-1">
                {providerBadge && (
                  <Badge variant="secondary" className={`${providerBadge.color} text-white border-none text-xs shadow-sm`}>
                    {providerBadge.label}
                  </Badge>
                )}
                {workshop.verified && (
                  <Badge variant="secondary" className="bg-primary/90 text-primary-foreground hover:bg-primary border-none text-xs flex items-center gap-1 shadow-sm">
                    <CheckCircle className="h-3 w-3" /> Verificada
                  </Badge>
                )}
                {workshop.plan !== "free" && (
                  <Badge variant="secondary" className={`${badgeConfig[workshop.plan as keyof typeof badgeConfig].color} text-white border-none text-xs shadow-sm`}>
                    {badgeConfig[workshop.plan as keyof typeof badgeConfig].text}
                  </Badge>
                )}
              </div>
              
              <Button 
                variant="ghost" 
                size="icon" 
                className="absolute top-2 right-2 h-8 w-8 rounded-full bg-background/50 backdrop-blur hover:bg-background/80"
                onClick={handleFavorite}
              >
                <Heart className={`h-4 w-4 ${isFav ? "fill-primary text-primary" : "text-foreground"}`} />
              </Button>
            </div>
            
            <CardContent className="flex-1 p-5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-1">
                  <h3 className="font-bold text-lg group-hover:text-primary transition-colors line-clamp-1">{workshop.name}</h3>
                  <div className="flex items-center gap-1 shrink-0 bg-secondary/50 px-2 py-0.5 rounded-md">
                    <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                    <span className="font-semibold text-sm">{workshop.avgRating.toFixed(1)}</span>
                    <span className="text-xs text-muted-foreground">({workshop.reviewCount})</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    <span className="line-clamp-1">{workshop.neighborhood || workshop.city}, {workshop.state}</span>
                  </div>
                  {workshop.distance && (
                    <div className="flex items-center gap-1.5 text-primary/80 font-medium">
                      <Navigation className="h-3.5 w-3.5" />
                      <span>{formatDistance(workshop.distance)}</span>
                    </div>
                  )}
                </div>
                
                {workshop.serviceTypes && workshop.serviceTypes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {workshop.serviceTypes.slice(0, 4).map(service => (
                      <Badge key={service} variant="outline" className="font-normal text-xs bg-muted/30">
                        {serviceLabel(service)}
                      </Badge>
                    ))}
                    {workshop.serviceTypes.length > 4 && (
                      <Badge variant="outline" className="font-normal text-xs bg-muted/30">
                        +{workshop.serviceTypes.length - 4}
                      </Badge>
                    )}
                  </div>
                )}
                <ContactRow workshop={workshop} />
              </div>
              
              <div className="flex items-center gap-3 mt-2">
                <Button 
                  onClick={handleWhatsApp}
                  disabled={!workshop.whatsapp}
                  className="bg-[#25D366] hover:bg-[#20bd5a] text-white flex-1 sm:flex-none"
                >
                  <MessageCircle className="h-4 w-4 mr-2" />
                  WhatsApp
                </Button>
                <Button variant="outline" className="flex-1 sm:flex-none">
                  Ver Detalhes
                </Button>
              </div>
            </CardContent>
          </div>
        </Link>
      </Card>
    );
  }

  if (layout === "carousel") {
    return (
      <Card className="overflow-hidden hover:border-primary/50 transition-colors group w-[260px] md:w-[300px] shrink-0 snap-start flex flex-col">
        <Link href={officinLink} className="flex flex-col h-full">
          <div className="relative w-full h-[130px] md:h-[160px] bg-muted shrink-0">
            {storageUrl(workshop.bannerUrl) ? (
              <img src={storageUrl(workshop.bannerUrl)!} alt={workshop.name} loading="lazy" decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-secondary text-muted-foreground text-xs">Sem imagem</div>
            )}
            <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
              {providerBadge && (
                <Badge variant="secondary" className={`${providerBadge.color} text-white border-none text-[10px] shadow-sm`}>
                  {providerBadge.label}
                </Badge>
              )}
              {workshop.verified && (
                <Badge variant="secondary" className="bg-primary/90 text-primary-foreground border-none text-[10px] flex items-center gap-1 shadow-sm">
                  <CheckCircle className="h-3 w-3" /> Verificada
                </Badge>
              )}
            </div>
          </div>
          <CardContent className="p-3 flex-1 flex flex-col">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3 className="font-bold text-sm line-clamp-1 group-hover:text-primary transition-colors">{workshop.name}</h3>
              <div className="flex items-center gap-0.5 shrink-0 text-xs">
                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                <span className="font-semibold">{workshop.avgRating.toFixed(1)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{workshop.city}, {workshop.state}</span>
            </div>
            {workshop.serviceTypes && workshop.serviceTypes.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {workshop.serviceTypes.slice(0, 2).map(s => (
                  <Badge key={s} variant="secondary" className="font-normal text-[10px] py-0 px-1.5 h-5 bg-muted">
                    {serviceLabel(s)}
                  </Badge>
                ))}
              </div>
            )}
            <div className="mt-auto">
              <ContactRow workshop={workshop} size="xs" />
              <Button onClick={handleWhatsApp} disabled={!workshop.whatsapp} size="sm"
                className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white relative z-10">
                <MessageCircle className="h-3.5 w-3.5 mr-1.5" /> WhatsApp
              </Button>
            </div>
          </CardContent>
        </Link>
      </Card>
    );
  }

  // Grid layout
  return (
    <Card className="overflow-hidden hover:border-primary/50 transition-all duration-300 hover:shadow-md group h-full flex flex-col">
      <Link href={officinLink} className="flex flex-col h-full">
        <div className="relative w-full h-[180px] bg-muted shrink-0">
          {storageUrl(workshop.bannerUrl) ? (
            <img 
              src={storageUrl(workshop.bannerUrl)!} 
              alt={workshop.name} 
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-secondary text-muted-foreground">
              Sem imagem
            </div>
          )}
          
          <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
            {providerBadge && (
              <Badge variant="secondary" className={`${providerBadge.color} text-white border-none text-xs shadow-sm`}>
                {providerBadge.label}
              </Badge>
            )}
            {workshop.verified && (
              <Badge variant="secondary" className="bg-primary/90 text-primary-foreground hover:bg-primary border-none text-xs flex items-center gap-1 shadow-sm px-2">
                <CheckCircle className="h-3 w-3" /> Verificada
              </Badge>
            )}
            {workshop.plan !== "free" && (
              <Badge variant="secondary" className={`${badgeConfig[workshop.plan as keyof typeof badgeConfig].color} text-white border-none text-xs shadow-sm`}>
                {badgeConfig[workshop.plan as keyof typeof badgeConfig].text}
              </Badge>
            )}
          </div>
          
          <Button 
            variant="ghost" 
            size="icon" 
            className="absolute top-2 right-2 h-8 w-8 rounded-full bg-background/60 backdrop-blur hover:bg-background/90 transition-colors z-10"
            onClick={handleFavorite}
          >
            <Heart className={`h-4 w-4 transition-colors ${isFav ? "fill-primary text-primary" : "text-foreground"}`} />
          </Button>
        </div>
        
        <CardContent className="p-4 flex-1 flex flex-col">
          <div className="flex justify-between items-start mb-2 gap-2">
            <h3 className="font-bold text-base group-hover:text-primary transition-colors line-clamp-1">{workshop.name}</h3>
            <div className="flex items-center gap-1 shrink-0 bg-secondary/50 px-1.5 py-0.5 rounded text-sm">
              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
              <span className="font-semibold">{workshop.avgRating.toFixed(1)}</span>
            </div>
          </div>
          
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
            <div className="flex items-center gap-1.5 truncate pr-2">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{workshop.neighborhood || workshop.city}, {workshop.state}</span>
            </div>
            {workshop.distance && (
              <div className="flex items-center gap-1 text-primary/90 font-medium shrink-0">
                <Navigation className="h-3 w-3" />
                <span>{formatDistance(workshop.distance)}</span>
              </div>
            )}
          </div>
          
          {workshop.serviceTypes && workshop.serviceTypes.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-auto mb-4">
              {workshop.serviceTypes.slice(0, 3).map(service => (
                <Badge key={service} variant="secondary" className="font-normal text-[10px] py-0 px-1.5 h-5 bg-muted">
                  {serviceLabel(service)}
                </Badge>
              ))}
              {workshop.serviceTypes.length > 3 && (
                <Badge variant="secondary" className="font-normal text-[10px] py-0 px-1.5 h-5 bg-muted">
                  +{workshop.serviceTypes.length - 3}
                </Badge>
              )}
            </div>
          )}
          
          <ContactRow workshop={workshop} size="xs" />

          <Button 
            onClick={handleWhatsApp}
            disabled={!workshop.whatsapp}
            variant="outline"
            className="w-full mt-auto hover:bg-[#25D366]/10 hover:text-[#25D366] hover:border-[#25D366]/50 transition-colors z-10 relative"
          >
            <MessageCircle className="h-4 w-4 mr-2" />
            Contatar
          </Button>
        </CardContent>
      </Link>
    </Card>
  );
}