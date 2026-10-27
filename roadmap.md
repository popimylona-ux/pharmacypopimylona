# EveryPay IRIS checkout
- [x] Add sandbox SDK loader and IRIS-configured payform adapter at checkout.
- [x] Handle callback token and success/failure pages without treating tokenization as a captured payment.
- [x] Test checkout callbacks and result navigation (automated callbacks; signed-in browser verifies unconfigured state and both result pages).
- [ ] Configure merchant sandbox public key (waiting on merchant key).
- [ ] Enable actual IRIS transactions (requires merchant credentials and EveryPay's secure session, payment verification and charge service; outside this frontend-only request).

# PayPal card checkout
- [x] Wire PayPal sandbox buttons (PayPal wallet + card) into checkout.
- [ ] Fix the Client ID: the one read from the screenshot is rejected by PayPal ("client-id not recognized"); waiting on the merchant to paste it as text.
- [x] Create PayPal orders through an authenticated server service so the secret stays server-side.
- [ ] Store the PayPal secret key (waiting on the merchant to save it via the secure form).
- [ ] Capture/verify payments server-side and place the order only after a confirmed capture.
