# Admin emails — decisions

## 2026-12-27 — Admin grants live in admin_emails

Hint review and the support queue treat an email as admin when it is in `admin_emails` or in the existing config allowlists. The migration seeds `mattmozer@gmail.com` and `jesfdavis@gmail.com`.

Rejected: adding the new address only to Development config, because production would not receive that file. Rejected: creating a household in the migration, because the password and consent belong to the person registering.
