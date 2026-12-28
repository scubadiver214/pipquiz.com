# Admin emails

Admin access for hint review and the support queue is stored in `admin_emails`. Config lists `Admin:Emails` and `Support:StaffEmails` still grant the same access, so existing tests and Railway variables keep working.

Migration `202612271800` creates the table and inserts `mattmozer@gmail.com` and `jesfdavis@gmail.com`. The grant is the email address. It does not create a household or a password. The person signs in with a verified parent account on that address.

The Admin header link shows for any verified parent whose `/api/auth/me` reports `canReviewSupport`.
