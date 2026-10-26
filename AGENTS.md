<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep EveryPay SDK loading and callback parsing in the browser-safe payment adapter, with checkout mounting the form and dedicated payment result routes; importing routes must remain SSR-safe.
- IRIS session signatures must come from an authenticated merchant server service injected into the payment form; never fabricate a signature or equate a frontend token with a charged order.
- PayPal sandbox: the Client ID is publishable (VITE_PAYPAL_CLIENT_ID); the secret stays server-only (PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET) and orders are created only through the authenticated createPayPalOrder server function; browser approval is not a captured charge.
