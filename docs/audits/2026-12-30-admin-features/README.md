# Shared permissions for admins

The server owner sets permissions in **Backstage → People → Admins → In Coast**. Each admin can still choose among the features available to them. These captures show the complete sidebar on the local production build in Chromium, with two invented accounts.

| Owner | Admin |
| --- | --- |
| ![Owner with ten feature pickers](owner.png) | ![Admin with the same ten pickers disabled](admin.png) |

## Checks

- In a new database, only New interface defaults to On. The owner used the Games picker to select Off, On, then As the server. The three writes saved false, true, then removed the key. All other settings stayed put.
- The second account had ten disabled controls. A direct POST from that account returned HTTP 403. A new read showed the same settings the owner had left.
- The PostgreSQL tests compare every feature in the normal TypeScript read, the transaction read and `coast_feature_enabled`. They cover the upgrade default, all ten group choices, a personal refusal and grant, personal preferences, owner exemption, membership restrictions, a library-only account, promotion, demotion and a managed home.
- The owner-only write checks ownership again inside the transaction. Tests check stale ownership, the general settings route and the audit entry. A repeated withdrawal queues only one reconciliation for the affected admin. The worker cancels their pending request and leaves the other admin, owner and member alone.
- The worker lease tests from `63606900` now run the shared permission resolver with Parties withdrawn for admins. The two checks still cover a valid lease and loss of the lease between batches.

The unmerged migration `0160_admin_feature_access.sql` replaces the draft version. No follow-up migration or account rewrite is needed when upgrading from main.
