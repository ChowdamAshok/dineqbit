import { UtensilsCrossed, ShoppingBag, ReceiptText, Gamepad2, ScanLine, User, CreditCard, PartyPopper, Timer } from 'lucide-react';

/** Where each page "pours in from": colour, icon and name shown while the liquid sweeps over the screen. */
export const FLOW = {
  menu: { label: 'Menu', color: '#1D5C45', Icon: UtensilsCrossed }, item: { label: 'Dish', color: '#1D5C45', Icon: UtensilsCrossed },
  cart: { label: 'Your cart', color: '#B3761A', Icon: ShoppingBag }, pay: { label: 'Checkout', color: '#B3761A', Icon: CreditCard },
  success: { label: 'Order placed', color: '#2B7A4B', Icon: PartyPopper }, track: { label: 'Your orders', color: '#2F6592', Icon: ReceiptText },
  games: { label: 'Game zone', color: '#6B4FB3', Icon: Gamepad2 }, scan: { label: 'Scan', color: '#26332C', Icon: ScanLine },
  login: { label: 'Account', color: '#1D5C45', Icon: User }, account: { label: 'Profile', color: '#1D5C45', Icon: User }, expired: { label: 'Session', color: '#26332C', Icon: Timer },
};
const WAVE = 'M0,55 Q150,0 300,55 T600,55 T900,55 T1200,55 V100 H0Z';
export default function Flow({ tx }) {
  if (!tx) return null; const { Icon } = tx;
  return <div className={'flow ' + tx.phase} style={{ '--fc': tx.color }} aria-hidden="true">
    <svg className="wave" viewBox="0 0 1200 100" preserveAspectRatio="none"><path d={WAVE} /></svg>
    <div className="fbody"><div className="fic"><Icon /></div><b>{tx.label}</b><span className="fdrops"><i /><i /><i /></span></div>
    <div className="wflip"><svg className="wave" viewBox="0 0 1200 100" preserveAspectRatio="none"><path d={WAVE} /></svg></div></div>;
}
