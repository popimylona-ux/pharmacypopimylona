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

- PayPal configuration comes from the shared public configuration module; credentials remain server-only and must match the configured merchant to prevent mixed environments.
- Product photo uploads use private Cloud storage with public read and admin-only insert/delete policies; persist storage references and resolve temporary image URLs in shared product queries so workspace public-bucket restrictions are respected.
- Authenticated PayPal create/capture functions bind durable checkout snapshots to the user; verify capture ownership, currency and amount before the service-only atomic finalization RPC, with idempotent capture and duplicate protection.
- Social sign-in uses the managed Lovable browser adapter with a public /auth return URL; email sign-in links use existing accounts only so profile creation stays in the signup flow.
- Phone sign-in uses Supabase SMS OTP with Greek-local or E.164 numbers; new-phone signup is allowed, the signup trigger copies the verified phone to profiles, and SMS credentials belong only in Cloud Phone settings.
- Shipment updates use an authenticated admin-checked server function; carrier links come from a shared allowlist, and notifications remain unwired until sending services are connected.
- Guest checkout uses server-priced snapshots and hashed random capability tokens; service-only atomic finalization and token-scoped reads keep guest orders private without anonymous accounts.
- Keep the favicon as a square raster in public/favicon.png, linked from the root head; avoid a stale favicon.ico overriding the chosen brand icon.
- App emails use the managed server-only template helper; keep /lovable/ routes self-authenticated and outside app redirects/CSRF, with no local email queue.
- Keep email rendering's entities v4 deep-path aliases and load non-public environment variables only into server process.env to preserve SSR compatibility and secret isolation.
- Authentication email webhooks delegate verification and sending to createAuthEmailHandler and retain all six action entries; templates use the pharmacy branding on a white body.
