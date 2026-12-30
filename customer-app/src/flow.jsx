import { UtensilsCrossed, ShoppingBag, ReceiptText, Gamepad2, ScanLine, User, CreditCard, PartyPopper, Timer } from 'lucide-react';
import './flow.css';

/** Page change: a serving cloche covers the screen, then lifts to reveal the next page. */
export const FLOW = {
  menu: { label: 'Menu', color: '#1D5C45', Icon: UtensilsCrossed }, item: { label: 'Dish', color: '#1D5C45', Icon: UtensilsCrossed },
  cart: { label: 'Your cart', color: '#B3761A', Icon: ShoppingBag }, pay: { label: 'Checkout', color: '#B3761A', Icon: CreditCard },
  success: { label: 'Order placed', color: '#2B7A4B', Icon: PartyPopper }, track: { label: 'Your orders', color: '#2F6592', Icon: ReceiptText },
  games: { label: 'Game zone', color: '#6B4FB3', Icon: Gamepad2 }, scan: { label: 'Scan', color: '#26332C', Icon: ScanLine },
  login: { label: 'Account', color: '#1D5C45', Icon: User }, account: { label: 'Profile', color: '#1D5C45', Icon: User }, expired: { label: 'Session', color: '#26332C', Icon: Timer },
};
export default function Flow({ tx }) {
  if (!tx) return null; const { Icon } = tx;
  return <div className={'px px-' + tx.phase} style={{ '--fc': tx.color }} aria-hidden="true">
    <div className="px-bg" />
    <div className="px-scene">
      <div className="px-dish"><Icon /><b>{tx.label}</b></div>
      <div className="px-steam"><i /><i /><i /></div>
      <svg className="px-dome" viewBox="0 0 200 120"><circle cx="100" cy="14" r="11" /><path d="M14 108C14 -4 186 -4 186 108Z" /><path className="shine" d="M40 88Q46 46 82 34" /><rect x="2" y="106" width="196" height="12" rx="6" /></svg>
    </div></div>;
}
