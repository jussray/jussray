# Acquisition interest workflow: deployment boundary

This feature is intentionally separate from the existing /api/leads service and from JussPay checkout. It records adult-attested, non-binding strategic-interest indications only. It does not accept payment, form a contract, grant a license, transfer intellectual property, or automatically accept an offer.

## Source components

- workers/acquisition.mjs: API Worker plus the AcquisitionControl and AcquisitionTarget Durable Objects.
- workers/acquisition-targets.mjs: explicit target registry. Product names are not proof that rights are transferable.
- site/products.html and site/assets/acquisition-interest.*: public target counters and adult-only interest form.
- site/acquisition-review.html: private review interface. The API independently validates Cloudflare Access JWTs; hiding the page is not treated as authorization.
- wrangler.acquisition.example.jsonc: isolated Worker route and Durable Object bindings.

## Required configuration before any live activation

1. Create a verified sending domain with the chosen transactional email provider.
2. Set RESEND_API_KEY as a Worker secret. Never commit it or paste it into chat.
3. Set ACQUISITION_VERIFY_PEPPER as a separate high-entropy Worker secret.
4. Replace the sender, private founder recipient, Access team domain, Access audience, and admin email placeholders in the Wrangler config.
5. Create the two dedicated rate-limit namespaces and replace their placeholder IDs.
6. Configure Cloudflare Access to protect /acquisition-review.html and /api/acquisition/admin*, restricted to the intended founder identity. The Worker also verifies the JWT signature, issuer, audience, expiry, and exact admin email.
7. Review the target registry and privacy notice. Underlying capabilities are intentionally not selectable until separable rights are verified. Choose and publish a retention schedule before enabling intake.
8. Deploy this Worker only after reviewing the resulting resource bindings and route. The Durable Object kill switch starts OFF. Enabling intake requires ACQUISITION_ALLOW_ENABLE=true, ACQUISITION_RETENTION_APPROVED=true, and an authenticated founder action in the review console.

## Safety and privacy behavior

- Public API responses expose only the highest email-verified non-binding indication per target and its timestamp. No bidder identity, company, email, count, or bid history is public.
- Each target has its own Durable Object and atomic counter update. A single control Durable Object owns the global kill switch.
- Verification codes are one-time, HMAC-hashed with a Worker secret, expire after ten minutes, and lock after five failed attempts.
- The form requires an adult, authorized company representative, email verification, privacy acknowledgement, and non-binding acknowledgement.
- Email verification proves access to the mailbox only. It does not prove company authority.
- Founder notifications contain the private company, email, target, amount, and timestamp. Delivery uncertainty is visible in the private console; public success does not imply the notification was delivered.
- The feature fails closed when Durable Object bindings, rate limiters, email configuration, or verification secrets are absent.
- No production route, Worker, Durable Object namespace, secret, email, or payment setting is created or changed by a source-only PR.
