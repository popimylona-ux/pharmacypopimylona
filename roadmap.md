# Terms and Conditions
- [x] Add a bilingual draft terms page and a footer link.
- [x] Verify footer navigation, language switching and phone layout.
- [x] Add owner's cancellation (allowed) and no-returns policy.
- [ ] Finalise legal terms (waiting on owner-approved business details and delivery policy).

# CAPTCHA
- [x] Prepare Turnstile checks and token forwarding for email sign-in, registration, password reset and email links.
- [x] Configure the owner-provided public Turnstile site key on account forms.
- [ ] Activate and test real CAPTCHA enforcement (waiting on publish and matching secret in Users → Settings → Advanced → CAPTCHA; allow site domains in Turnstile).

# Browser-tab icon
- [x] Expand the pharmacy mark to fill 100% of the image while preserving transparency.

# Guest checkout
- [x] Allow guest cash/card/PayPal orders without accounts, with private confirmation and tracking.
- [x] Test guest validation, payment ownership and cash-order readback after reload; phone layout verified. Real-money card capture remains in the existing payment blocker below.

# Delivery options
- [ ] Add pharmacy pickup, Speedex and Γενική Ταχυδρομική to checkout, save with cash/card orders, and show in customer/admin orders.
- [ ] Test all delivery choices and verify signed-in checkout.

# Shipment tracking and notifications
- [ ] Add voucher and safe carrier tracking website to admin/customer orders, with ready-for-pickup status.
- [ ] Send event-specific email (blocked: owned sender domain not configured).
- [ ] Send event-specific SMS (blocked: SMS connection declined).
- [ ] Test tracking rules and verify saved tracking readback.

# Product photo files
- [ ] Replace image URL entry with device file selection and preview.
- [ ] Save photos to shared storage with administrator-only uploads and verify the saved photo.

# EveryPay IRIS checkout
- [x] Add sandbox SDK loader and IRIS-configured payform adapter at checkout.
- [x] Handle callback token and success/failure pages without treating tokenization as a captured payment.
- [x] Test checkout callbacks and result navigation (automated callbacks; signed-in browser verifies unconfigured state and both result pages).
- [ ] Configure merchant sandbox public key (waiting on merchant key).
- [ ] Enable actual IRIS transactions (requires merchant credentials and EveryPay's secure session, payment verification and charge service; outside this frontend-only request).

# PayPal card checkout
- [x] Wire PayPal sandbox buttons (PayPal wallet + card) into checkout.
- [x] Fix the Client ID (merchant pasted it as text; verified with PayPal and in the signed-in preview — PayPal + card buttons render).
- [x] Create PayPal orders through an authenticated server service so the secret stays server-side.
- [x] Store updated PayPal credentials through the secure form (rotation of the disclosed secret at PayPal remains merchant responsibility).
- [x] Switch checkout to Live and repair the payment callback.
- [x] Capture/verify payments server-side and save orders atomically with duplicate protection.
- [x] Verify signed-in checkout (Live PayPal and card buttons visible, no runtime errors) and 20 payment/routing tests.
- [ ] Verify a real-money capture and saved-order readback (waiting on merchant-approved payment; no charge attempted).
- [ ] Publish Live payment changes after credentials are updated (waiting on merchant request to publish).

# Account sign-in
- [x] Rename sign-in heading to myPharmacy Popi Mylona account.
- [x] Keep existing profiles and enable Apple, Microsoft and email sign-in links.
- [x] Verify phone/desktop sign-in controls and email-link request behavior (four automated tests; provider account sign-in and email delivery not exercised).

# Account emails and incoming address
- [x] Scaffold and brand all six managed authentication emails.
- [x] Verify all six previews and unauthorized webhook rejection (55 tests passed; running server renders all six and rejects unsigned requests).
- [ ] Activate published auth email routes (waiting on publish).
- [ ] Set up receiving at info@pharmacypopimylona.online with Outlook (waiting on a Microsoft 365 business email account and its domain-verification records; no subscription purchased or inbox created).
