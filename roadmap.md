# EveryPay IRIS checkout
- [x] Add sandbox SDK loader and IRIS-configured payform adapter at checkout.
- [x] Handle callback token and success/failure pages without treating tokenization as a captured payment.
- [x] Test checkout callbacks and result navigation (automated callbacks; signed-in browser verifies unconfigured state and both result pages).
- [ ] Configure merchant sandbox public key (waiting on merchant key).
- [ ] Enable actual IRIS transactions (requires merchant credentials and EveryPay's secure session, payment verification and charge service; outside this frontend-only request).