import { redirect } from "next/navigation";
import { startTransition } from "react";
import { Cart } from "../../shopify/types";
import { CART_STORAGE_KEY } from "./cart-context";

export function saveCart(cart: Cart) {
  startTransition(() =>
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)),
  );
}

export function redirectToCheckout(cart: Cart, note?: string) {
  const checkoutParams = cart.lines.map((item) => {
    return item.merchandise.id.split("/").at(-1) + ":" + item.quantity;
  });
  // "Additional comments" travel as the order note (cart permalink
  // ?note=), shown on the order in Shopify admin.
  const trimmed = note?.trim();
  const query = trimmed ? `?note=${encodeURIComponent(trimmed)}` : "";
  const cartPermalink = `${cart.checkoutUrl}${checkoutParams}${query}`;
  redirect(cartPermalink);
}
