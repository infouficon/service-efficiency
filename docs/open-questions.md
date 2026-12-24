# Open questions — Phase 1

Only unresolved matters affecting future implementation are listed here. Sources: [requirements](requirements.md), [confirmed answers](decisions.md), and the current Phase 1 request. Resolved answers from decisions.md have been incorporated into the design documents; they are not asked again. Conflicting statements remain OPEN.

## OQ-01 — ADMIN session actions

D1 grants ADMIN cancel and pre-confirmation edit actions, but D4 says ADMIN Session view/cancel/edit needs separate confirmation. Which statement controls cancellation and editing? View is explicit in D1–3; generic Session deletion and other unnamed CRUD remain unspecified. Do not infer deletion or immutable-data overrides from “manage Customer Session.”

## OQ-02 — Cancellation substate/action boundaries

STAFF cancellation permission in DEMO, PRODUCT_SELECTION, STOCK and CASHIER is explicitly confirmed by requirements §25 and the Phase 1 correction; it is not an open question and does not require an additional workflow role. Only the following finer-grained state/action boundaries remain unresolved.

Which exact substates in Stock and Cashier permit cancellation? Does eligibility include CONFIRMATION, STOCK_REQUESTED, SENT_TO_CASHIER or BILL_OPENED before COMPLETED? No cancellation is allowed after a terminal outcome. Confirmation UI, reasons, optional/required notes, return to queue and no undo are already resolved in D18–20.

## OQ-04 — Physical state and outcome representation

The flow closes NOT_BUY/OUT_OF_STOCK Sessions, while D7 names those outcomes as terminal states. Should storage use CLOSED plus a terminal outcome or outcome-specific terminal states? Both must retain exact NOT_BUY/OUT_OF_STOCK meaning and immediate finality. BUY/NOT_BUY naming is resolved by D11; NOT_PURCHASE must not be introduced.

## OQ-05 — Action boundaries and missing grants

- Who may record the customer decision and begin/end DEMO beyond the explicitly confirmed STAFF grant?
- Are BUY recording and Product Selection start separate actions? Which moment generates each approved event/timestamp?
- Is CONFIRMATION a persisted review state or a UI step? What pre-confirmation return-to-edit behavior is permitted?
- Are accepted confirmation and Stock request separate actions? If separate, who dispatches and how is the confirmed-but-not-yet-requested situation represented without inventing a state?
- What are the concrete actions/fields for System Configuration management beyond D4's broad grant? Role assignment is resolved by D39.

## OQ-06 — Work ownership and concurrency contract

How is current work assigned to Staff at walk-in and subsequent stages? What handoff/reassignment, if any, is allowed? Clarify STAFF's “own current work” visibility predicate and the effect of workflow handoff. What response/retry contract applies to duplicate or simultaneous actions? Single active DEMO per Staff, multiple active Sessions per Customer and no auto-timeout are already confirmed.

## OQ-07 — Product hierarchy and historical integrity

D13 confirms `product_Category`, `product_SubCategory`, `product_SubSubCategory`, `product_name` and selection down to Product/Model/SKU, but not their exact hierarchy/cardinalities. Confirm keys, relationships and required selection fields before physical FKs are designed.

ADMIN Product/Model/SKU CRUD is confirmed. What happens to referenced records on edit/delete, and how must already-confirmed purchases retain their historical product meaning? Do not infer cascades, snapshots or versioning as business requirements. Approved mock records await the user's master-data file (D14). Future external integration remains unspecified and outside version one.

## OQ-08 — Session reference details

**Resolved for what staff see by D57 (2026-10-13):** the day is Asia/Bangkok; staff see a queue number per Branch, per customer-type letter, per day (four digits after 999). The internal `SES-YYYYMMDD-NNNNNN` reference stays global per Bangkok day (a day above 999999 is not handled and not expected).

For confirmed `SES-YYYYMMDD-NNNNNN` daily numbering, what business timezone defines YYYYMMDD, is the sequence global or per Branch, and what happens after 999999 in a day? No numbering rule is inferred from the developer machine timezone.

## OQ-09 — Remaining field constraints

Confirm Customer Phone Number uniqueness, Branch Code uniqueness scope, accessory quantity maximum (if any) and duplicate-selection behavior. Confirm how `None` combined with real options is handled at input (no-selection persistence itself is confirmed). Final field lengths, nullability and referential actions remain subject to ERD approval; do not add extra business fields.

## OQ-10 — Authentication lifecycle

D39 resolves idle timeout, multiple devices, current-device logout, per-account lockout, temporary-password change, reset session invalidation and initial ADMIN. MFA, password-reset delivery outside the administrator-entered temporary-password flow and future additional authentication policies remain unspecified. No MFA, external reset delivery or absolute lifetime is introduced in this phase.

## OQ-11 — Dashboard, reports and exports

Confirm KPI/Efficiency formulas, targets, SLA thresholds, Dashboard metrics, Date/Branch/Staff/Role filter behavior and default ranges, report grouping/aggregation, and Excel/CSV columns/filters/report definitions. Preserve raw timestamps; no duration formula or KPI metric is approved by examples in D32.

## OQ-12 — Deployment

Provide Coolify web/API domains, reverse-proxy configuration, MySQL instance/version, production database settings, CORS origins and environment variables (D38). These remain deployment-phase decisions.

## OQ-13 — A customer who refuses to give a phone number

D56 makes the phone number the first step of a walk-in, required (10 ASCII digits), with no skip. Must a customer who refuses still be servable? If yes: how is it recorded (a reason, a flag, a placeholder number) and does it still get a queue number?

## OQ-14 — The three new payment methods (meeting 2026-10-13, F6)

Names of the three extra payment methods. **Handled by D66 (2026-10-13):** the payment methods became a list ADMIN keeps (Admin → ช่องทางชำระเงิน), so the owner adds the three names there with no deploy. Still open: the owner's preference, if three fixed names in code are wanted instead.

## OQ-15 — Registration URL printed as a QR on the receipt (F10)

One QR per branch at the bottom of the receipt for the customer to register. Which URL does each branch encode (U•POS `/register` has no branch parameter today; it would need `?branch=<code>`)? **Handled by D67 (2026-10-13):** a per-branch URL field that ADMIN fills in (Admin → จัดการสาขา → QR ลงทะเบียน), so no code change is needed once the address is known.

## OQ-16 — Should staff pick accessory SKUs, not only the fixed accessory list? (D72)

With D72 the warroom accessory categories ("Apple Accy", 577 SKUs) become real SKUs with branch stock, but the staff picker still offers accessories only as the fixed list (`Apple Pencil`, `Case`, …) with a quantity (D48): an accessory SKU is visible and countable in the back office, not selectable on a customer session. Does the business want per-SKU accessory selling (reserve and decrement stock per accessory), and which accessory categories?

## OQ-17 — "ปิดการขาย (แทน U•POS)" on an order whose held bill FileMaker cancelled (D121, D140)

When the cashier cancels the held bill in FileMaker, the order in SES stays `SENT_TO_CASHIER` (D121) and ADMIN still sees the button
"ปิดการขาย (แทน U•POS)". Pressing it records a sale for a bill that no longer exists in U•POS. Should the button be hidden while the
latest FileMaker answer is `CANCELLED (บิลพัก)`, ask for confirmation with a warning, or stay as it is (ADMIN knows best)?

## OQ-18 — Floor Assist: brand ranking by customer, and sending the session back (D218)

1. `GET /api/accessories` takes a `customer_id` (POS `invcust_id`) to rank by the customer's preferred brands (STG-62). Getting it means sending the customer's
   phone to `POST /api/customer-history` of Floor Assist, which answers with personal data. D218 does not do it. Should Step 3 do it? (Step 2's phone lookup does send the phone, D220.)
2. Floor Assist keeps its own sessions (`POST /api/sessions`, `POST /api/sessions/{id}/items/shown`). D218 does not send SES sessions or the cards shown
   there. Does Floor Assist want them (and which fields), or is the read-only use enough?
3. Section 2 for accessory taxonomies lists the results of a text search (`/api/products/search`) filtered by taxonomy, so it can show a product that does not fit
   the customer's device (for example AppleCare for another product). Does Floor Assist have an endpoint that lists products by taxonomy for a device?

## OQ-19 — Branch positions for the stock check (D221)

1. ADMIN has to enter the latitude and longitude of every branch (Admin → branches → "พิกัด"; a Google Maps link can be pasted, D222); until then the nearest-branch order only works for branches with a position, and the rest are listed last. Who enters them, and should they come from the ERP instead?
2. Distance is a straight line, not the drive time. Is that enough for staff to choose which branch to call?

## OQ-20 — Pre-interested customers (D224)

1. The consent line in the form is a neutral placeholder. Who approves the wording (PDPA), and how long may the name, phone and e-mail be kept after the product is back or the customer is not reached?
2. Nothing contacts the customer or watches the stock yet. Should SES tell staff when a waited-for product is back in their branch (and by what channel)?
3. When only some items are out of stock and the customer goes on with the rest, the missing items leave the order, so no pre-interested record can be made for them. Should that case be covered, and how?
4. Is the "ไม่มีสินค้า/สินค้าหมด" cancel reason also wanted in the survey and reports as its own reason?
