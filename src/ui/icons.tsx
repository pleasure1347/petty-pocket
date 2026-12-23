import {
  Armchair, Award, Baby, Banknote, Bike, BookOpen, Briefcase, Bus, Cake, Camera, Car, Clapperboard, Coffee, CreditCard, Croissant, Droplets, Dumbbell, Fuel, Gamepad2, Gem, Gift,
  GraduationCap, Hammer, HandCoins, HandHeart, HeartPulse, House, IceCreamCone, Landmark, Laptop, Music, Package, PawPrint, PiggyBank, Pill, Pizza, Plane, ReceiptText, Scissors, Shapes,
  Shirt, ShoppingBag, ShoppingBasket, Smartphone, Soup, Sprout, Ticket, TramFront, Utensils, Wallet, Wifi, Wrench, Zap, type LucideIcon,
} from 'lucide-react';
import { useCategoryColor } from '../app/prefs';
import type { Category } from '../domain/types';

/** Icon names as stored in the database. Old names must keep working, so only ever add to this list. */
const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils, coffee: Coffee, tram: TramFront, basket: ShoppingBasket, receipt: ReceiptText, bag: ShoppingBag, clapperboard: Clapperboard, house: House, heart: HeartPulse,
  graduation: GraduationCap, scissors: Scissors, gift: Gift, plane: Plane, shapes: Shapes, pizza: Pizza, soup: Soup, croissant: Croissant, icecream: IceCreamCone, cake: Cake,
  car: Car, bus: Bus, bike: Bike, fuel: Fuel, phone: Smartphone, wifi: Wifi, zap: Zap, water: Droplets, shirt: Shirt, gem: Gem, armchair: Armchair, wrench: Wrench, hammer: Hammer,
  dumbbell: Dumbbell, game: Gamepad2, music: Music, ticket: Ticket, camera: Camera, book: BookOpen, pill: Pill, baby: Baby, paw: PawPrint, sprout: Sprout, package: Package, donate: HandHeart,
  briefcase: Briefcase, laptop: Laptop, award: Award, coins: HandCoins, piggy: PiggyBank, wallet: Wallet, landmark: Landmark, banknote: Banknote, card: CreditCard,
};
export const EXPENSE_ICONS = Object.keys(ICONS).slice(0, 44);
export const INCOME_ICONS = ['briefcase', 'laptop', 'award', 'coins', 'shapes', 'piggy', 'gift', 'graduation', 'house', 'package', 'donate', 'banknote'];
export const ACCOUNT_ICONS = ['wallet', 'landmark', 'banknote', 'card', 'phone', 'piggy', 'coins', 'bag'];

export const iconFor = (name: string): LucideIcon => ICONS[name] ?? Shapes;

/** The tinted square with a category's icon. The name always stands next to it, so it's hidden from screen readers. */
export function Chip({ icon, color, tint = color, size = 2.25 }: { icon: LucideIcon; color: string; tint?: string; size?: number }) {
  const Icon = icon;
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-[28%]"
      style={{ width: `${size}rem`, height: `${size}rem`, color, background: `color-mix(in srgb, ${tint} var(--tint), transparent)` }}
    >
      <Icon style={{ width: '55%', height: '55%' }} strokeWidth={1.9} />
    </span>
  );
}
export function CategoryChip({ category, size }: { category: Pick<Category, 'icon' | 'color'> | undefined; size?: number }) {
  const { icon, fill } = useCategoryColor()(category?.color);
  return <Chip icon={iconFor(category?.icon ?? 'shapes')} color={icon} tint={fill} size={size} />;
}

/** The app icon in the main colour: a pocket with a chart rising out of it. */
export const Logo = ({ className = 'size-6' }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="var(--chart)" strokeWidth="3.8">
    <path d="M6.70 10.00A5.3 5.3 0 0 1 10.27 4.99" /><path d="M11.08 4.78A5.3 5.3 0 0 1 15.41 5.94" opacity=".5" /><path d="M16.00 6.52A5.3 5.3 0 0 1 17.30 10.00" opacity=".75" />
    <path d="M3 10.8a.8.8 0 0 1 .8-.8h16.4a.8.8 0 0 1 .8.8V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="var(--chart)" stroke="none" />
    <path d="M3 12.6h18" stroke="var(--page)" strokeWidth=".8" />
  </svg>
);
