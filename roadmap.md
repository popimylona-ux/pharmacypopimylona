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
- [ ] Replace PayPal credentials with Live credentials through the secure form (merchant must rotate the disclosed secret).
- [ ] Switch checkout to Live and repair the payment callback.
- [ ] Capture/verify payments server-side and save orders atomically with duplicate protection.
- [ ] Verify checkout and payment tests; real-money capture requires a merchant-approved payment.
