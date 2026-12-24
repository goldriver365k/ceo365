import { Bike, ChefHat, ClipboardList, Landmark, ReceiptText, Store, TrendingUp, Users, Utensils, Wallet, type LucideIcon } from 'lucide-react';

const map: Record<string, LucideIcon> = { utensils: Utensils, users: Users, trending: TrendingUp, bike: Bike, receipt: ReceiptText, store: Store, wallet: Wallet, clipboard: ClipboardList, chef: ChefHat, landmark: Landmark };

export default function CategoryIcon({ name, size = 24 }: { name: string; size?: number }) {
  const I = map[name] ?? Store;
  return <I size={size} aria-hidden />;
}
