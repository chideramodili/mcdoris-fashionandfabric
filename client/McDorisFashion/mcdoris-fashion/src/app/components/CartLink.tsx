"use client";

import { useCart } from "../context/CartContext";

export default function CartLink() {
  const { count, openCart } = useCart();
  return <button onClick={openCart}>Cart ({count})</button>;
}