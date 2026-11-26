import { Star, StarHalf } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReviewStarsProps {
  rating: number;
  max?: number;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function ReviewStars({ rating, max = 5, className, size = "md" }: ReviewStarsProps) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = max - fullStars - (hasHalfStar ? 1 : 0);

  const sizeClass = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5"
  }[size];

  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      {Array.from({ length: fullStars }).map((_, i) => (
        <Star key={`full-${i}`} className={cn("fill-yellow-400 text-yellow-400", sizeClass)} />
      ))}
      {hasHalfStar && <StarHalf className={cn("fill-yellow-400 text-yellow-400", sizeClass)} />}
      {Array.from({ length: emptyStars }).map((_, i) => (
        <Star key={`empty-${i}`} className={cn("text-muted-foreground/30", sizeClass)} />
      ))}
    </div>
  );
}