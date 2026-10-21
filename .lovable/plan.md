# Φαρμακείο Πόπη Μυλωνά — rebuild with new features

## What you get
1. **Shop** (from your zip): product catalog in Greek/English, categories, prescription badge, stock, cart, checkout.
2. **Customer accounts**: sign up / sign in by email, profile with name, phone and saved delivery address, "My orders" page with order history and status.
3. **AI pharmacist chat**: signed-in customers chat in Greek or English about products and general advice; separate conversations saved to their account, each with its own page.
4. **Admin dashboard**: add/edit/delete products (price, stock, image, prescription flag), view all orders and change their status. Only accounts with the admin role can open it.
5. **Payments**: Stripe only (cards, Apple Pay, Google Pay). Built-in Stripe needs a paid Lovable plan; if unavailable, checkout places the order as "pay on delivery" until Stripe is connected.

## Pages
```text
/              shop + hero
/product/$id   product detail
/cart          cart & checkout
/auth          sign in / sign up, /reset-password
/account       profile + address        (signed in)
/orders        my order history         (signed in)
/chat, /chat/$threadId  AI pharmacist   (signed in)
/admin         products & orders        (admin only)
```

## Technical details
- Lovable Cloud: tables profiles, user_roles (+has_role), products, orders, order_items, chat_threads, chat_messages, all with RLS. Existing 2 products seeded via migration.
- AI via Lovable AI Gateway (default model), streamed through a TanStack server route, AI Elements chat UI.
- Design: clean pharmacy green/cream palette, serif headings, Greek-first copy.
- Viva Wallet, PayPal, bank transfer and SMTP from the original are dropped per your choice.
