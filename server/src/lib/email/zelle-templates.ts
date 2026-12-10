import { esc, layout, ORANGE, type Shop } from "./templates";
import { formatUSD } from "../money";
import type { IOrder } from "../../models/Order";

type Out = { subject: string; html: string; text: string };
export type ZelleInfo = { recipient: string; instructions: string };

/** To the customer: the order is saved, here is how to pay. */
export function orderAwaitingZelle(o: IOrder, shop: Shop, zelle: ZelleInfo, appUrl: string, holdHours: number): Out {
  const link = `${appUrl}/order/track?number=${encodeURIComponent(o.number)}`;
  const total = formatUSD(o.totals.totalCents);
  const body = `<p style="font-size:15px">Thank you! We saved your order <strong>${esc(o.number)}</strong>. To finish it, please pay with Zelle:</p>
<table style="font-size:15px;margin:8px 0"><tr><td style="padding:4px 12px 4px 0;color:#555">Send to</td><td><strong>${esc(zelle.recipient)}</strong></td></tr><tr><td style="padding:4px 12px 4px 0;color:#555">Amount</td><td><strong>${esc(total)}</strong></td></tr><tr><td style="padding:4px 12px 4px 0;color:#555">Note</td><td><strong>${esc(o.number)}</strong></td></tr></table>
<p style="font-size:14px">${esc(zelle.instructions)}</p><p style="font-size:14px;color:#555">We keep your items for ${esc(holdHours)} hours. Your order is confirmed once we see the payment.</p>
<p><a href="${esc(link)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none">Track your order</a></p>`;
  const text = `Order ${o.number} saved. Pay with Zelle: send ${total} to ${zelle.recipient} with ${o.number} in the note.\n${zelle.instructions}\nWe keep your items for ${holdHours} hours.\n${link}`;
  return { subject: `Order ${o.number}: please pay with Zelle`, html: layout(shop, "Pay with Zelle", body, esc(shop.name)), text };
}

/** To the shop: a Zelle order is waiting for the money. */
export function staffZelleOrder(o: IOrder, shop: Shop, appUrl: string): Out {
  const link = `${appUrl}/admin/orders/${encodeURIComponent(o.number)}`;
  const total = formatUSD(o.totals.totalCents);
  const body = `<p style="font-size:15px">New order <strong>${esc(o.number)}</strong> (${esc(total)}) from ${esc(o.contact.email)} is waiting for a Zelle payment. When the money arrives, open the order and press "Mark as paid".</p><p><a href="${esc(link)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none">Open order</a></p>`;
  return { subject: `Zelle order ${o.number} waiting for payment (${total})`, html: layout(shop, "Waiting for Zelle payment", body, esc(shop.name)), text: `Order ${o.number} (${total}) is waiting for a Zelle payment.\n${link}` };
}
