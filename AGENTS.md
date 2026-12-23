<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Multi-business: every menu, zone, order and role row carries `business_id`; the served business is chosen by `BUSINESS_SLUG` in `src/config/business.ts`. Why: more Annual Enterprises businesses are added as rows, not schema changes.
- Dish availability is `dishes.ready_until` (set to the next closing time by `set_dishes_ready`), not a boolean plus a nightly job. Why: dishes reset at closing time by themselves, with no scheduler to fail.
- Customers never write tables directly: orders go through the `place_order` database function, which re-checks opening hours, readiness and prices; customers read an order only via `get_order(tracking_token)`. Why: anonymous callers must not set prices or read other orders.
- Staff access comes from `user_roles` (per business), granted from `staff_invites` by email once the account's email is confirmed. Staff writes go straight to tables under RLS.
- Pricing, opening-hours and validation rules live in `src/lib/ordering.ts` with tests in `src/test/ordering.test.ts`.
- Dish photo bucket is private (workspace blocks public buckets); uploads store a long-lived signed URL in `dishes.photo_url`.
- Customer accounts are optional: the saved address and order list live in browser storage (`use-saved-address`, `use-cart`) and, when signed in, also in `customer_profiles` / `orders.customer_user_id`, read through `my_orders(slug, tokens)`. Why: the owner wants ordering to work without sign-up and to follow account holders across phones.
