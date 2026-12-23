"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { CartItem } from "../types/cart";

type CartContextType = {
  items: CartItem[];
  loaded: boolean;
  isOpen: boolean;
  count: number;
  subtotal: number;
  addItem: (item: Omit<CartItem, "key">) => void;
  removeItem: (key: string) => void;
  changeQuantity: (key: string, quantity: number) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  // Load the saved cart when the site opens
  useEffect(() => {
    try {
      const saved = localStorage.getItem("cart");
      if (saved) setItems(JSON.parse(saved));
    } catch {
      // Ignore a broken or missing saved cart.
    }
    setLoaded(true);
  }, []);

  // Save the cart every time it changes
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem("cart", JSON.stringify(items));
    } catch {
      // Storage not available. The cart still works for this visit.
    }
  }, [items, loaded]);

  function addItem(item: Omit<CartItem, "key">) {
    const key = `${item.productId}-${item.size}`;

    setItems((current) => {
      const existing = current.find((i) => i.key === key);
      if (existing) {
        return current.map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + item.quantity } : i
        );
      }
      return [...current, { ...item, key }];
    });
  }

  function removeItem(key: string) {
    setItems((current) => current.filter((i) => i.key !== key));
  }

  function changeQuantity(key: string, quantity: number) {
    const safe = Math.max(1, quantity);
    setItems((current) =>
      current.map((i) => (i.key === key ? { ...i, quantity: safe } : i))
    );
  }

  function clearCart() {
    setItems([]);
  }

  const count = items.reduce((total, i) => total + i.quantity, 0);
  const subtotal = items.reduce((total, i) => total + i.price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        loaded,
        isOpen,
        count,
        subtotal,
        addItem,
        removeItem,
        changeQuantity,
        clearCart,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}