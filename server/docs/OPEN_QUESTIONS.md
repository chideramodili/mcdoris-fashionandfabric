# Still to ask the client (running list)

Updated as we build. Answered items move to the bottom.

## Waiting on the client
1. **Customer email address:** which address should customer emails be *sent from*? It must be on mcdorisfashion.com (for example orders@mcdorisfashion.com); a Gmail address cannot be used for sending. We also need access to the domain settings (you know where it is hosted).
2. **Alert email:** she wrote `mcfashionhub@gmal.com`. Is it `gmail.com`? Which two emails and two phone numbers get the stock alerts?
3. **Tax details:**
   - Does the 6% also apply to the shipping charge? (Maryland normally taxes delivery of taxable goods; right now tax is on items only.)
   - Is any product tax-exempt?
   - Should out-of-state orders be charged tax? (Right now tax is only charged for Maryland deliveries and pickups. Confirm with her accountant.)
4. **Booking window:** "can be booked one week prior": up to a week ahead, or at least a week ahead? How long is the longest consultancy session she allows?
5. **Other services:** prices and lengths for sewing, alterations and head/scarf tying (or "contact us"), and how long a WhatsApp measurement takes.
6. **Loyalty points:** points per dollar, value of a point, expiry. (Points stay off until she decides.)
7. **Welcome discount for new newsletter sign-ups:** percent off, minimum spend, how many days valid. (Off until set.)
8. **Cart reminders:** how many hours after leaving, and with or without a discount code. (Off until set.)
9. **Zelle:** the Zelle email/phone customers pay to, her wording for the instructions, how many hours to keep items for an unpaid Zelle order (default 48), and who may mark Zelle orders paid (now owner and manager only).
10. **Shipping weights:** every product needs a weight (fabric: weight per yard) for live USPS prices. Typical box size for large orders. USPS developer account credentials.
11. **Text messages (SMS):** business details for the US texting registration (takes days to be approved). **WhatsApp:** the number's Meta business approval and message templates.
12. **Clover:** is the equipment upgrade needed for online payments, and sandbox/live keys. **Inventory sync:** she wants stock visible on both the website and Clover (decide which is the master).
13. **Out-of-state orders:** with live USPS prices the cost is known at checkout, so manual shipping quotes are not needed. Confirm she is happy with that.
14. **Hiring advert:** text for the alterations expert advert.
15. **Fabric low-stock levels** per item (set on each product).
16. **What Zelle is used for today:** only the shipping cost after she quotes it, or the whole order? Does she still want a Zelle option on the website now that live USPS prices are shown at checkout?
17. **PayPal:** client wants PayPal on the website too. She needs a PayPal Business account (the money lands there, not in Clover); we need its client ID and secret when going live.

18. **Clover items with sizes/colours (bras):** how are they set up in Clover (one item per size/colour, or an item with options)? Products with variants are not synced yet; each plain fabric/product is.
19. **Clover app approval:** the site needs a private Clover app approved by the shop owner (one click on "Connect Clover"). Clover must also approve the production app, which can take days. Start early.

## For Buddha (not the client)
- Create the Clover app (see docs/CLOVER_INVENTORY.md) and send the sandbox app ID, secret and a test API token.
- Create the Clover sandbox account and send the test keys.
- Create a PayPal developer account (developer.paypal.com) and send the sandbox client ID and secret.
- Send the Figma design export.

## Answered
- Zelle: not on the website (cannot confirm itself). Card payment through Clover only, plus PayPal. Zelle option stays built but off.
- Tax: 6% Maryland on products (services not charged online).
- Shipping: live USPS, from ZIP 20912, free over $300 within the US.
- Spanish: skip for launch (English only).
- Opening hours, closed days, 48 hour cancellation, consultancy prices.
- Phone 202-413-8520, WhatsApp 240-940-9615, texts for orders and bookings: yes.
- Reviews: only buyers, she approves first. Labels and hiring advert: yes.
- Products: listed per style with sizes and colours; Clover keeps the quantity.
