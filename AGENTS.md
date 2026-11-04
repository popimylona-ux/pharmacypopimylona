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
- PayPal configuration comes from the shared public configuration module; credentials remain server-only and must match the configured merchant to prevent mixed environments.
- Product photo uploads use private Cloud storage with public read and admin-only insert/delete policies; persist storage references and resolve temporary image URLs in shared product queries so workspace public-bucket restrictions are respected.
- Authenticated PayPal create/capture functions bind durable checkout snapshots to the user; verify capture ownership, currency and amount before the service-only atomic finalization RPC, with idempotent capture and duplicate protection.
- Social sign-in uses the managed Lovable browser adapter with a public /auth return URL; email sign-in links use existing accounts only so profile creation stays in the signup flow.
