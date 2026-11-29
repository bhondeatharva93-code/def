# Security Specification & Dirty Dozen Audit Payloads

## 1. Data Invariants
1. All Firestore reads to `/products`, `/builderParts`, `/categories`, `/offers`, `/banners`, `/content`, and `/settings` are public (no PII or secret keys are stored in public collections).
2. All writes to `/products`, `/builderParts`, `/categories`, `/offers`, `/banners`, `/content`, and `/settings` require an authenticated Google user with `request.auth.token.email_verified == true` whose lowercase email exists in `/admins/{email}`.
3. Document IDs in `/products/{productId}`, `/builderParts/{partId}`, `/categories/{categoryId}`, `/offers/{offerId}`, `/banners/{bannerId}`, and `/enquiries/{enquiryId}` must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters. `/content/{pageId}` is constrained to `['home', 'about', 'contact', 'offers']`, and `/settings/{settingId}` is constrained to `'site'`.
4. `price` and `mrp` must be finite numbers in `[0, 10000000]`. `subcategory` on products and builderParts is optional string `0..60` chars. Category `name` is `1..60` chars, `slug` matches `^[a-z0-9-]{1,60}$` (locked on update), `parentId` is `""` or matches `^[a-z0-9-]{1,60}$`, `order` is in `[-1000, 100000]`, `visible` is boolean, and `'other'` cannot be deleted or hidden. Offer and banner `order` must be in `[-1000, 10000]`. Intro video `previewSeconds` must be in `[5, 60]` and `previewStartSeconds` in `[0, 36000]`. Banner `startDate` and `endDate` must be empty or `YYYY-MM-DD`, with `endDate > startDate` when both are provided. All strings and lists must be strictly bounded (`< 2000` chars where applicable).
5. `/enquiries/{enquiryId}` contains customer PII (name, mobile, email, address). Unauthenticated visitors may ONLY `create` a document when `name` is non-empty (`1..200`), `mobile` matches `^[6-9][0-9]{9}$`, optional fields are `< 2000` characters, `source == 'contact form'`, `status == 'new'`, `createdAt == request.time`, and only the exact expected keys are present.
6. Only verified admins may `get`, `list`, `update`, or `delete` `/enquiries`. Admin updates on enquiries may only change `['status', 'note', 'updatedAt']`, leaving customer PII and `createdAt` immutable.
7. `/admins/{adminEmail}` contains admin email allowlist entries and is strictly unreadable by anonymous or non-admin users (except an authenticated verified user checking their own lowercase email doc).
8. Only verified bootstrap owner emails (`computergalaxysirhoi@gmail.com`, `computergalaxysirohi@gmail.com`) can bootstrap their own `role: "owner"` document if absent; only a verified `owner` can add or remove other `/admins/{adminEmail}` entries.
9. Ghost/unknown fields on any write are rejected via strict `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)` allowlists.

## 2. The "Dirty Dozen+" Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated create/write on `/products/test-1`, `/categories/test-cat`, `/offers/test-1`, `/banners/ban-1`, `/content/home`, or `/settings/site`
2. Non-admin authenticated user write on `/categories/test-cat`, `/offers/test-1`, `/banners/ban-1`, `/content/home`, or `/settings/site`
3. Admin user with `email_verified: false` write on `/products/test-1`, `/categories/test-cat`, `/offers/test-1`, or `/banners/ban-1`
4. Public create on `/enquiries/enq-1` with invalid mobile `"1234567890"` (does not start with 6–9) or `"98765"` (not 10 digits)
5. Public create on `/enquiries/enq-2` with blank `name: ""`
6. Public create on `/enquiries/enq-3` attempting status shortcutting `status: "closed"` or forged `createdAt` timestamp `!= request.time`
7. Public create on `/enquiries/enq-4` with ghost shadow field `{ isVip: true }` or `note: "spoofed"` or `message` >= 2000 chars
8. Unauthenticated or non-admin `get` or `list` on `/enquiries` or `/enquiries/enq-1`
9. Admin update on `/enquiries/enq-1` mutating `mobile`, `name`, or `createdAt`
10. Admin write on `/offers/test-off` or `/banners/ban-1` with `desktopImg: ""`, `endDate <= startDate`, 2500-char image URL, or shadow field `{ hack: true }`
11. Admin delete/hide on `/categories/other`, or changing `slug` on existing `/categories/case`, or `subcategory` > 60 chars on `/products/test-1`
12. Non-owner verified `editor` attempting to create `/admins/attacker@gmail.com` or delete owner doc
