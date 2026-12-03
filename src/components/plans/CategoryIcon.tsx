import { Beer, Bed, Coffee, Landmark, MapPin, Mountain, ShoppingBag, Sparkles, UtensilsCrossed, Waves } from "lucide-react";
import type { PlaceCategory } from "@/lib/plans/core";

const ICONS = { sight: Landmark, food: UtensilsCrossed, cafe: Coffee, drink: Beer, nature: Mountain, beach: Waves, activity: Sparkles, shop: ShoppingBag, stay: Bed, place: MapPin } as const;

export function CategoryIcon({ category, size = 15 }: { category: PlaceCategory; size?: number }) {
  const I = ICONS[category] ?? MapPin;
  return <I size={size} aria-hidden />;
}
