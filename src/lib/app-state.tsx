import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Lang = "el" | "en";
export type CartItem = { id: string; name: string; name_el: string; price: number; image: string | null; quantity: number };

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (el: string, en: string) => string;
  session: Session | null;
  isAdmin: boolean;
  authReady: boolean;
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  clearCart: () => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("el");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    try {
      const l = localStorage.getItem("lang");
      if (l === "en" || l === "el") setLangState(l);
      const c = localStorage.getItem("cart");
      if (c) setCart(JSON.parse(c));
    } catch {}
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return setIsAdmin(false);
    supabase
      .rpc("has_role", { _user_id: session.user.id, _role: "admin" })
      .then(({ data }) => setIsAdmin(!!data));
  }, [session?.user.id]);

  const persist = (c: CartItem[]) => {
    setCart(c);
    try { localStorage.setItem("cart", JSON.stringify(c)); } catch {}
  };

  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("lang", l); } catch {}
  };

  const t = useCallback((el: string, en: string) => (lang === "el" ? el : en), [lang]);

  const addToCart: Ctx["addToCart"] = (item, qty = 1) => {
    const existing = cart.find((c) => c.id === item.id);
    persist(existing ? cart.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + qty } : c)) : [...cart, { ...item, quantity: qty }]);
  };
  const setQty = (id: string, qty: number) =>
    persist(qty <= 0 ? cart.filter((c) => c.id !== id) : cart.map((c) => (c.id === id ? { ...c, quantity: qty } : c)));
  const clearCart = () => persist([]);

  return (
    <AppCtx.Provider value={{ lang, setLang, t, session, isAdmin, authReady, cart, addToCart, setQty, clearCart }}>
      {children}
    </AppCtx.Provider>
  );
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

export const CATEGORIES: { key: string; el: string; en: string }[] = [
  { key: "Medication", el: "Φάρμακα", en: "Medication" },
  { key: "Vitamins", el: "Βιταμίνες", en: "Vitamins" },
  { key: "Skincare", el: "Περιποίηση", en: "Skincare" },
  { key: "Baby", el: "Βρεφικά", en: "Baby" },
  { key: "Other", el: "Άλλα", en: "Other" },
];

export const ORDER_STATUSES: { key: string; el: string; en: string }[] = [
  { key: "pending", el: "Σε αναμονή", en: "Pending" },
  { key: "confirmed", el: "Επιβεβαιώθηκε", en: "Confirmed" },
  { key: "shipped", el: "Απεστάλη", en: "Shipped" },
  { key: "ready_for_pickup", el: "Έτοιμη για παραλαβή", en: "Ready for pickup" },
  { key: "delivered", el: "Παραδόθηκε", en: "Delivered" },
  { key: "cancelled", el: "Ακυρώθηκε", en: "Cancelled" },
];

export const euro = (n: number) => `€${Number(n).toFixed(2)}`;
