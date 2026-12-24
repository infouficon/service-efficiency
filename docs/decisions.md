Open Questions — Confirmed Answers
Permissions

1. Complete role/action permission matrix
   Action ADMIN MANAGER STAFF STOCK CASHIER
   Create Customer Session ✓ ถ้ามี STAFF role ✓ ✗ ✗
   View current Session ✓ ✓ ✓ เฉพาะงานปัจจุบัน ✓ เฉพาะ Stock workflow ✓ เฉพาะ Cashier workflow
   View historical Session ✓ ✓ ✗ ✗ ✗
   Cancel Session ✓ ถ้ามี STAFF role ✓ ✓ ตาม Stock workflow ✓ ตาม Cashier workflow
   Edit before Product confirmation ✓ ถ้ามี STAFF role ✓ ✗ ✗
   Select Product ✓ ถ้ามี STAFF role ✓ ✗ ✗
   Edit Product before confirmation ✓ ถ้ามี STAFF role ✓ ✗ ✗
   Confirm Product/Purchase ✓ ถ้ามี STAFF role ✓ ✗ ✗
   View Stock request ✓ ✓ ✗ ✓ ✗
   SEARCHING ✓ ✗ ✗ ✓ ✗
   FOUND ✓ ✗ ✗ ✓ ✗
   OUT_OF_STOCK ✓ ✗ ✗ ✓ ✗
   SENT_TO_CASHIER ✓ ✗ ✗ ✓ ✗
   CASHIER_RECEIVED ✓ ✗ ✗ ✗ ✓
   CASHIER_SCAN ✓ ✗ ✗ ✗ ✓
   BILL_OPENED ✓ ✗ ✗ ✗ ✓
   COMPLETED ✓ ✗ ✗ ✗ ✓
   Manage Staff ✓ ✓ เฉพาะ Branch ตัวเอง ✗ ✗ ✗
   Manage Branch ✓ ✗ ✗ ✗ ✗
   Manage Product/Model/SKU ✓ ✗ ✗ ✗ ✗
   Reports ✓ ✓ ✗ ✗ ✗
   Export ✓ ✓ ✗ ✗ ✗

Role combination rule

Staff 1 คนสามารถมีหลาย Role พร้อมกัน
สิทธิ์ของแต่ละ Role รวมกัน (union of permissions)
ตัวอย่าง:
MANAGER + STAFF → ได้สิทธิ์ของทั้ง MANAGER และ STAFF
STAFF + STOCK → ได้สิทธิ์ STAFF + STOCK
MANAGER + CASHIER → ได้สิทธิ์ MANAGER + CASHIER
Role ที่ไม่ได้ assign จะไม่มีสิทธิ์ของ Role นั้น

ข้อนี้ทำให้ Manager ที่มี STAFF role สามารถทำ action ของ STAFF ได้

2. STOCK / CASHIER เห็นงานนอก Branch หรือไม่?

ไม่เห็น

STOCK → เห็นเฉพาะ Session ของ Branch ตัวเอง
CASHIER → เห็นเฉพาะ Session ของ Branch ตัวเอง
MANAGER → เห็นเฉพาะ Branch ของตัวเอง
ADMIN → Global / ทุก Branch 3. STAFF ดู Historical Sessions หรือไม่?

ไม่

STAFF:

เห็นงานปัจจุบันที่ตนเองกำลังดำเนินการ
ไม่สามารถเปิด Historical Sessions ได้

Historical Sessions:

MANAGER → Branch ตัวเอง
ADMIN → ทุก Branch
STAFF แก้ข้อมูลอะไรได้บ้าง?

STAFF แก้ได้เฉพาะ ก่อน Product/Purchase Confirmation

หลัง Confirmation:

Purchase data → immutable
Recorded timestamps → immutable
Event/Audit → immutable 4. ADMIN ทำอะไรได้บ้าง?

ADMIN เป็น Global Admin และสามารถจัดการ:

Staff
Roles
Branch
Product
Model
SKU
Customer Session
Reports
Export
System Configuration

สำหรับ:

Accessories
Ontop
Points
Burn Point
Payment

ตอนนี้ ไม่ทำ Admin UI สำหรับแก้ master options เหล่านี้ เพราะรายการถูกกำหนดเป็น fixed master data

รายละเอียด action ของ ADMIN ต่อ Session เช่น edit/cancel/delete ยังไม่ควรสร้าง CRUD แบบกว้าง ๆ จนกว่าจะกำหนดเพิ่ม หากต้องการให้ ADMIN มี view/cancel/edit โดยเฉพาะ ควรยืนยันแยก

Customer sessions and data model 5. Customer เดียวกันมีหลาย Active Sessions ได้หรือไม่?

ได้

Customer คนเดียวสามารถมีหลาย Active Sessions พร้อมกันได้

แต่:

DEMO Staff 1 คน สามารถ handle ลูกค้าได้เพียง 1 คน/1 Session ในเวลาเดียวกัน

ดังนั้น constraint นี้อยู่ที่ Staff + DEMO workload ไม่ใช่ Customer

6. Session Number / Reference

ใช้รูปแบบ:

SES-YYYYMMDD-NNNNNN

ตัวอย่าง:

SES-20260925-000001
SES-20260925-000002
SES-20260925-000003

เลขรันต่อวัน

7. Session Timeout / Abandonment

ไม่มี Timeout

ไม่มีระบบ:

auto timeout
auto abandonment
auto close

Session จะอยู่จนกว่าจะเข้าสู่ terminal state เช่น:

NOT_BUY
OUT_OF_STOCK
CUSTOMER_CANCELLED
COMPLETED 8. Main Product assign เมื่อใด?

Session ถูกสร้างตั้งแต่ Walk-in ดังนั้น Product ยังไม่มีในตอนสร้าง Session

Customer Walk-in
↓
Session created
↓
Product = NULL
↓
DEMO
↓
Decision
↓
BUY
↓
Product Selection
↓
Product assigned

ดังนั้น:

Session.productId = nullable

และ Product/Model/SKU จะถูกเลือกใน Product Selection

9. ERD

Approved direction:

Branch
│
├── Staff
│ └── StaffRole
│ └── Role
│
└── CustomerSession
│
├── Customer
│
├── Product
│ ├── Model
│ │ └── SKU
│
├── Accessories
├── Ontop
├── Points
├── BurnPoint
├── Payment
│
├── Cancellation
│
└── SessionEvent

แต่ ERD field-level และ FK behavior ยังไม่ควรถือว่า finalized ทั้งหมด จนกว่า Product hierarchy และ Event schema จะได้รับการยืนยัน

10. Timestamp mapping

ยืนยัน mapping ดังนี้:

Concept Database field
startedAt customer_walk_in_at
demoStartedAt demo_start_at
demoEndedAt demo_end_at
Product Selection started product_selection_start_at
Product Selection confirmed product_selection_confirmed_at
Stock started stock_started_at
Stock found stock_found_at
Cashier received cashier_received_at
Cashier scan cashier_scan_at
Bill opened bill_opened_at
Decision decision_at
Cancellation cancelled_at

ทั้งหมดเป็น server-generated timestamps

และห้าม client ส่ง timestamp เพื่อใช้เป็น authoritative timestamp

11. NOT_PURCHASE conflict

ใช้:

BUY
NOT_BUY

เท่านั้น

ไม่สร้าง NOT_PURCHASE

ดังนั้น conceptual workflow ต้องเปลี่ยนเป็น:

CUSTOMER DECISION
├── BUY
└── NOT_BUY
Product and other master data 12. ADMIN จัดการ Product / Model / SKU ได้หรือไม่?

ได้

ADMIN สามารถ:

Create
Read
Update
Delete

สำหรับ:

Product
Model
SKU 13. Product / Model / SKU relationship

ส่วนนี้ ยังไม่ถือว่า finalized

ข้อมูลที่ยืนยันแล้วคือมี Product master structure:

product_Category
product_SubCategory
product_SubSubCategory
product_name

และต้องมีข้อมูลลงถึง:

Product
Model
SKU

แต่ยังต้องยืนยันว่า relationship ที่ถูกต้องคือ:

Category
↓
SubCategory
↓
SubSubCategory
↓
Product
↓
Model
↓
SKU

หรือไม่

จึงยังไม่ควร lock Prisma FK structure ในข้อนี้

14. Approved mock Product/Model/SKU records

ยังไม่มีรายการ records ที่ approved

จะใช้ไฟล์ mock master data ที่ผู้ใช้จะนำมาให้ในภายหลัง

ดังนั้นตอนนี้:

Schema = ออกแบบได้
Seed data = ยังไม่ finalize 15. Accessories / Ontop / Points / Burn Point / Payment Admin UI

ไม่ต้องมี Admin UI ใน Version แรก

เป็น fixed master options

Accessories

16 options ที่กำหนดไว้แล้ว

Apple Pencil
Apple Keyboard
Magic Mouse
Magic Trackpad
Case
Protection
Power & Battery
AirPods & Audio
Adapters & Hubs
Charging
Storage / Connectivity
Headphones & speakers
Apple Care+
iProtect
Software
None
Ontop
AIS
True
CATH
U Trade
None
Points / Burn Point
MCard
The 1
UJOY
None
Payment
Cash
Transfer
SPayLater
TrueMoney
Full Credit Card
0% Credit Card
PayNext
UFund
Ulite
Thisshop
Kashjoy

None ไม่ถูก persist เป็น transaction line

16. Future external master-data integration

ยังไม่กำหนด

Version แรกใช้ Local Mock Master Data

External integration จะกำหนดภายหลัง

Decisions and cancellation 17. NOT_BUY → อื่น ๆ

ต้องกรอก Additional Text

เหมือน cancellation:

result = อื่น ๆ
→ other_reason required 18. Cancellation confirmation UI

ต้องมี

ทุก stage ที่อนุญาตให้ Cancel:

DEMO
Product Selection
Stock
Cashier

ต้อง:

กด CUSTOMER_CANCELLED
↓
เลือก Reason
↓
ถ้า "อื่น ๆ" → กรอกข้อความ
↓
Confirm
↓
CANCELLED 19. Cancellation notes
Reason Additional text
ลูกค้าเปลี่ยนใจ ไม่บังคับ
รอนาน ไม่บังคับ
อื่น ๆ บังคับ 20. หลัง Cancellation

เมื่อ Cancel สำเร็จ:

CUSTOMER_CANCELLED
↓
Terminal
↓
Return to Queue

Session ไม่ reopen และไม่มี Undo

21. Cancellation permissions / transition guards

Cancellation ทำได้ใน:

DEMO
Product Selection
Stock
Cashier

Role ที่เกี่ยวข้องกับ workflow มีสิทธิ์ Cancel ตาม role/action ที่กำหนด

STAFF → Cancel งานใน Staff workflow
STOCK → Cancel งานใน Stock workflow
CASHIER → Cancel งานใน Cashier workflow

Cancellation ต้องเกิดจาก authenticated user และบันทึก:

cancelledBy
cancelledAt
reason
otherReason
Stock and Cashier 22. FOUND → SENT_TO_CASHIER

ให้ STOCK กด action/button

FOUND
↓
[SENT TO CASHIER]
↓
SENT_TO_CASHIER 23. OUT_OF_STOCK reason

Optional

สามารถใส่ reason/note ได้ แต่ไม่บังคับ

24. Cashier timestamps

ต้องมี dedicated actions/buttons:

[รับสินค้า]
↓
cashier_received_at

[Scan]
↓
cashier_scan_at

[เปิดบิล]
↓
bill_opened_at 25. หลัง BILL_OPENED

BILL_OPENED ไม่ใช่ COMPLETED ทันที

ต้องมี action แยก:

BILL_OPENED
↓
[COMPLETED]
↓
COMPLETED

ดังนั้น COMPLETED เป็น separate action/state

26. Invoice / Bill / Transaction ID

ยังไม่เก็บในระบบนี้

เนื่องจากปัจจุบัน Cashier ใช้ FileMaker และกรอกข้อมูลเอง

ยังไม่มี FileMaker API integration

จึงไม่เพิ่ม:

Invoice Number
Bill Number
Transaction ID

ใน Version แรก

Immutable Event / Audit 27. Event model

แนวทางที่อนุมัติให้ใช้คือ SessionEvent

แนวคิด:

SessionEvent
├── id
├── sessionId
├── eventType
├── actorStaffId
├── createdAt
└── metadata

Event ถูกสร้างโดย server และ ห้ามแก้ไข / ลบ

Event types ที่สอดคล้องกับ workflow:

SESSION_CREATED
DEMO_STARTED
DEMO_ENDED
DECISION_MADE

PRODUCT_SELECTION_STARTED
PRODUCT_SELECTION_CONFIRMED

STOCK_REQUESTED
STOCK_SEARCHING
STOCK_FOUND
STOCK_SENT_TO_CASHIER
STOCK_OUT_OF_STOCK

CUSTOMER_CANCELLED

CASHIER_RECEIVED
CASHIER_SCANNED
BILL_OPENED
COMPLETED

อย่างไรก็ตาม รายละเอียด metadata ของแต่ละ Event ยังไม่จำเป็นต้อง lock ก่อน implement สามารถกำหนดเป็น structured JSON ที่เก็บเฉพาะข้อมูลประกอบของ event ที่จำเป็น

Authentication 28. Password policy

ยืนยัน:

Minimum password length = 8 characters

Password reset:

Admin reset password 29. Account lockout

เดิมยังไม่กำหนด — superseded by D39: 5 consecutive failures, 15-minute lockout per account.

ไม่ควรสมมติว่า:

5 attempts
10 attempts
temporary lock
permanent lock

จนกว่าจะกำหนด

30. Login session/token

Lifecycle below was originally unspecified; D39 now governs the implemented account phase.

ยืนยัน:

Cookie / Session based authentication

แต่:

Session lifetime
Idle timeout
Absolute timeout
Logout behavior
Session rotation

ยังไม่กำหนด

31. MFA

ยังไม่กำหนด

Dashboard / Reports / Export 32. KPI / Efficiency Formula

ยังไม่กำหนด

ระบบ Version แรกต้องเก็บ raw timestamps ให้ครบ เพื่อให้สามารถคำนวณ KPI ภายหลังได้

ตัวอย่างเช่น:

demo_duration
product_selection_duration
stock_wait_duration
cashier_wait_duration
total_service_duration

แต่ ยังไม่ควรสร้างสูตรเป็น business rule ตอนนี้

33. Target / SLA

ยังไม่กำหนด

34. Dashboard metrics

ยังไม่กำหนด

ดังนั้นยังไม่ควร hard-code KPI cards หรือ chart metrics

35. Dashboard filters

ยังไม่กำหนดทั้งหมด

ข้อมูลที่ควรเตรียมให้สามารถ filter ภายหลังได้:

Date
Branch
Staff
Role

แต่รายละเอียด filter behavior / default range ยังไม่กำหนด

36. Report grouping / aggregation

ยังไม่กำหนด

37. Excel / CSV

ต้องรองรับ:

Excel
CSV

แต่:

exact columns
filters
aggregation
report definitions

ยังไม่กำหนด

ดังนั้น Version แรกควรออกแบบ data layer ให้ export raw operational data ได้ โดยไม่สร้าง KPI/report logic ที่ยังไม่มี requirement

Deployment configuration 38. Coolify

Target deployment:

Coolify

แต่ยังไม่ได้กำหนด:

Web domain
API domain
Reverse proxy configuration
MySQL instance
MySQL version
Production database configuration
CORS origins
Production environment variables

ส่วนนี้เลื่อนไป Deployment phase

## D39 — Confirmed backend phase: accounts (2026-09-28)

The user confirmed Q1–Q11 and instructed implementation. This section supersedes the unspecified lifecycle details in D28–30 and the former OQ-03; it does not change D1/D4 workflow conflicts.

- First deliver real Login + Staff/Role/Branch with development MySQL; connect workflow incrementally. Remove only the mocks replaced by working APIs.
- Branches and additional Staff are entered by the user through management UI. Bootstrap ADMIN `0001` with the temporary password supplied by the user outside source control; force a password change.
- ADMIN-only has no Branch. Any other assigned role requires exactly one home Branch. Role grants remain a union.
- MANAGER manages operational roles STAFF/STOCK/CASHIER only in their Branch. Only ADMIN grants ADMIN/MANAGER or transfers Branch. A Manager cannot modify a higher-privilege account through an operational-role update.
- Deactivating Staff revokes all sessions. Do not deactivate a Branch with active Staff. Do not remove/deactivate the last active ADMIN.
- Eight-hour idle timeout; multiple devices; logout current device only. No absolute timeout introduced.
- Minimum eight-character passwords. New/reset accounts and initial ADMIN must change temporary passwords. Five consecutive failed logins lock that account for fifteen minutes. ADMIN reset invalidates all sessions and requires another password change.

### Technical implementation, not additional business policy

- NestJS account module, Prisma/MySQL persistent accounts and opaque cookie sessions. Session tokens are random, stored only as SHA-256 hashes. Passwords use salted scrypt.
- HttpOnly/SameSite=Lax cookie; Secure in production. Unsafe requests require an allowed Origin and a custom request header. UI uses same-origin `/api` proxy; no tokens in localStorage.
- The server checks current roles, active status and Branch on every protected request. Session idle time uses server request time; UI sends an activity check at most once per minute during real interaction, with no perpetual keepalive.
- Account transactions lock one security mutex row. This serializes last-ADMIN/Branch/role checks with writes and failed-login counting. It is deliberately limited to this initial account module; no workflow concurrency policy is inferred.
- Branch has a technical UUID; Branch Code uniqueness scope remains OPEN and is not constrained by this phase. Staff ID identifies login accounts; role codes are fixed. DTO maximum lengths are implementation storage/request bounds, not new business format rules.
- Local development uses isolated MySQL 8.4 on port 3307, API 3001. Existing unrelated MySQL/.env configuration is preserved. Tests use a separate database and remove only their own fixtures.
- The initial account bootstrap is explicit, refuses a nonempty Staff table and never resets existing accounts. No seed passwords are committed.

## D40 — Confirmed Stock Missing Items & Staff Decision Flow (2026-09-30)

- When Stock reports missing or out-of-stock items for a session during `SEARCHING` or `STOCK_REQUESTED` stage:
  - Stock posts `POST /sessions/:id/stock/report-missing` with `missingItems: string[]`, `foundItems?: string[]`, and optional `stockNote`.
  - Backend stores `stockReview` on `CustomerSession` and records immutable `SessionEvent` with type `STOCK_REPORTED_MISSING`.
- Notification & Resolution:
  - The assigned Staff (or Branch Manager / Global Admin) sees an alert banner on the session in Staff Workspace across all devices/browsers.
  - Customer decision is resolved via `POST /sessions/:id/staff/resolve-stock-review` with one of three choices:
    1. `ACCEPT_PARTIAL`: Updates selection to remove missing items, transitions state to `FOUND` (with server `stockFoundAt = now()`), clears `stockReview`, logs `STAFF_RESOLVED_STOCK_REVIEW` and `STOCK_FOUND` events.
    2. `CHANGE_ITEMS`: Clears `stockReview`, resets `confirmed = false`, transitions state back to `PRODUCT_SELECTION`, logs `STAFF_RESOLVED_STOCK_REVIEW` event.
    3. `CANCEL`: Clears `stockReview`, transitions outcome to `CUSTOMER_CANCELLED` with reasons, logs `STAFF_RESOLVED_STOCK_REVIEW` and `CUSTOMER_CANCELLED` events.

## D41 — Confirmed Branch-Isolated Product & Stock System (2026-10-09)

1. **Master Catalog & Branch Inventory**:
   - Master Catalog (`Product`, `ProductModel`, `ProductSku`) is managed centrally by ADMIN.
   - Branch-level inventory and status are tracked in `BranchInventory` (`branchId`, `skuId`, `stock`, `active`).
   - Defaults when a new SKU or Branch is created: `stock = 0`, `active = true`.
2. **Permissions & Visibility**:
   - **ADMIN**: Global visibility. Can create/edit Master Catalog, update stock quantities (`stock`) across all branches, and toggle `active` per branch.
   - **MANAGER**: Branch-level visibility. Can toggle `active` (Enable/Disable) for SKUs in their own branch. Cannot modify stock quantity.
   - **STAFF / STOCK / CASHIER**: Branch-level visibility based on trusted session `branchId`. Only sees SKUs with `active = true` in their branch.
     - SKUs with `stock > 0` are selectable.
     - SKUs with `stock == 0` display as "สินค้าหมด" (Out of Stock) and cannot be selected.
     - SKUs with `active == false` are completely hidden from branch staff.
3. **Workflow Stock Deduction & Restoration**:
   - At `FOUND` (`STOCK_FOUND`): System deducts 1 from `BranchInventory.stock` for the selected SKU at that branch within a database transaction.
   - At `CUSTOMER_CANCELLED` after `FOUND`: System automatically restores 1 to `BranchInventory.stock`.
   - At `OUT_OF_STOCK` (or reported missing):
     - System immediately resets `BranchInventory.stock` of that SKU at that branch to 0 to prevent further selection.
     - Creates alert/notification for Branch Manager to investigate loss vs misplaced item. Misplaced items found later are adjusted back by Admin.

## D42 — Confirmed Cascading Deactivation & Consolidated Stock Status UI (2026-10-09)

1. **Cascading Deactivation Behavior**:
   - When Admin deactivates a Master Product (`active = false`), the system automatically cascades `active = false` to all child Models, child SKUs, and all `BranchInventory` rows across all branches.
   - When Admin deactivates a Master Model (`active = false`), the system cascades `active = false` to all child SKUs and all their `BranchInventory` rows across all branches.
   - When Admin deactivates a Master SKU (`active = false`), the system cascades `active = false` to all `BranchInventory` rows of that SKU across all branches.
   - When reactivating (`active = true`) at a Master level, only that specific Master record is enabled; branch-level statuses remain as set previously.
2. **Consolidated Stock & Status UI**:
   - The product management table combines the "Stock Quantity" and "Branch Active Status" into a single consolidated column: `สต็อกคงเหลือ & สถานะสาขา`.
   - Each branch displays: `[Branch Code] [Toggle Button (Active/Inactive)] [Stock Badge] [Adjust Stock Button (Admin)]`.

## D43 — Confirmed Unified Product Table & Stock View Navigation (2026-10-09)

1. **Main Product Management Table**:
   - The bottom section of Product Management is redesigned into a single unified table where each row represents one Master Product.
   - Columns:
     - `Product`: Product Name (e.g. iPhone 16 Pro)
     - `LOB`: Category (iPhone, iPad, Mac, Watch)
     - `Status`: Active / Inactive status
     - `Inventory`: 2 lines (Line 1: `มีสินค้าทั้งหมด X ชิ้น` total available units across all branches; Line 2: `Y SKUs` count of child SKUs)
     - `Actions`:
       - `แก้ไข`: Opens modal to edit Product details, Models, and SKUs.
       - `ดู Stock`: Switches to the in-page Stock View.
2. **Stock View & Branch Breakdown Modal**:
   - In-page view switch with a `← กลับหน้ารายการสินค้า` button and a Product selector dropdown.
   - Table columns: `SKU`, `Product`, `สาขา` (e.g. `16/17 สาขา` indicating branches with stock > 0), `Available` (total units + in-stock/out-of-stock badge), and an action button to open the breakdown modal.
   - Branch Stock Breakdown Modal: Displays all branches with their branch code/name, inline toggle `[● เปิด / ○ ปิด]` for active status, and editable stock quantity with direct save.

## D44 — Confirmed Unsaved Branch Stock Warning & Batch Save UI (2026-10-09)

1. **Unsaved Modifications Warning**:
   - In the Branch Stock Breakdown Modal, when Admin edits stock quantity values (`stockInputs[branchId] !== inv.stock`) and attempts to close the modal (via close 'X', backdrop click, or Escape key), system prompts with an in-app Custom Confirmation Dialog.
   - Dialog provides two clear actions:
     - `ละทิ้งและปิด`: Discards unsaved edits and closes the modal.
     - `กลับไปแก้ไข`: Retains unsaved inputs and returns to editing.
   - Status toggle `[● เปิด / ○ ปิด]` remains immediate persistence to the backend and does not trigger unsaved prompt.
2. **Batch Save Capability**:
   - In addition to per-row "บันทึก" buttons, the Branch Stock Breakdown Modal provides a "บันทึกทั้งหมด" (Save All) action in the modal footer when any branch stock has been modified.
   - Clicking "บันทึกทั้งหมด" submits all dirty branches simultaneously and clears the dirty tracking upon success.

## D45 — Confirmed Product Management Sidebar Sub-Navigation (2026-10-09)

1. **Sidebar Sub-Menu Expansion**:
   - When the user navigates to "จัดการสินค้า" (`view === 'products'`), the sidebar navigation expands to display two indented sub-items:
     - `รายการสินค้า` (Main Products Catalog) with icon
     - `Stock สินค้า` (Stock Overview per SKU & Branch) with icon
2. **Bidirectional Navigation State**:
   - Clicking either sub-item in the sidebar switches the view mode (`MAIN` vs `STOCK`).
   - Clicking "ดู Stock" on any table row or "← กลับหน้ารายการสินค้า" in the workspace updates the active sub-item indicator in the sidebar automatically.

## D46 — Confirmed Accessories Product Category Expansion (2026-10-09)

1. **Category & LOB Expansion**:
   - Expanded `ProductCategory` enum to `['iPhone', 'iPad', 'Mac', 'Watch', 'Accessories']`.
   - Migration `202610090002_add_accessories_category` applied to MySQL `Product` table.
2. **Initial Seed & Iconography**:
   - Standard accessory products (e.g. _Apple 20W USB-C Power Adapter_, _AirPods 4_, _MagSafe Cases_) seeded with multi-branch stock.
   - Frontend UI uses `Headphones` icon for the `Accessories` category in filters, table badges, and selection views.

## D47 — Confirmed Today-Only Operational Scope for Stock & Cashier (2026-10-09)

1. **Active Queue Scope**:
   - The operational queues in Stock Workspace (`/stock`) and Cashier Workspace (`/cashier`) strictly filter sessions initiated today (`customerWalkInAt` falls on current calendar day: 00:00:00 - 23:59:59).
   - Past-date sessions are excluded from active operational queues so staff focus entirely on today's tasks.
2. **Sidebar Badge Counters**:
   - Queue badge indicators on the sidebar for Stock (items in `STOCK_REQUESTED` / `SEARCHING`) and Cashier (items in `SENT_TO_CASHIER` through `BILL_OPENED`) also filter strictly by today's date to match the workspace queue counts.
3. **Historical Audit**:
   - Full history across all dates remains accessible via Session Logs (`/logs`).

## D48 — Confirmed Staff Service Main Device Tabs & Dedicated Accessories Section (2026-10-09)

1. **Staff Service Category Tabs**:
   - In Staff Workspace product selection (`SelectionEditor.tsx`), the primary device tabs display only the four main hardware device categories: `['iPhone', 'iPad', 'Mac', 'Watch']`.
   - `Accessories` is excluded from the top tabs to avoid confusion with main device selection.
2. **Dedicated Accessories Section**:
   - Accessories are selected via the dedicated section below the main device grid with checkbox and quantity controls.
3. **Master Catalog**:
   - In Product Management (`/products`), `Accessories` remains available as a full catalog category with models and branch stock levels.

## D49 — Confirmed System-Wide Sticky Table Headers (2026-10-09)

1. **Sticky Header Behavior**:
   - All data table headers (`<th>`) across the application (`.admin-table th`, `.logs-table th`) use `position: sticky; top: 0; z-index: 5;` to remain fixed at the top when scrolling through data.
   - Covers Product Catalog table, Stock Overview table, Branch Stock Modal, Transaction History Logs, and Admin Management tables.
2. **Visual Hierarchy & Depth**:
   - Opaque background (`#f0f7f6` / `#f0f7f5`) with bottom borders and subtle box-shadow ensure data rows slide cleanly underneath without visual clutter.

## D50 — Confirmed In-Table Scroll Container & Sticky Header Architecture (2026-10-09)

1. **In-Table Scroll Scoping**:
   - In Transaction History (`SessionLogsWorkspace.tsx`) and Data Tables, the table wrapper container maintains its own scroll viewport (`max-height: calc(100vh - 290px); overflow-y: auto; overflow-x: auto;`).
   - Top search bars, quick date filters, and action headers remain visible while table rows scroll beneath the pinned `<th>` headers.
2. **CSS Sticky Compatibility**:
   - Eliminated `overflow: hidden` on `<table>` elements and set `border-collapse: separate; border-spacing: 0;` so sticky headers (`position: sticky; top: 0; z-index: 10;`) lock reliably without border flickering or disappearing.

## D51 — Removal of Redundant `stock_requested_at` in Favor of `product_selection_confirmed_at` (2026-10-09)

1. **Single Milestone Timestamp**:
   - The timestamp when a staff member confirms customer purchase/selection (`product_selection_confirmed_at`) and when the stock request is dispatched to the stock queue are identical in workflow execution.
   - Removed the redundant `stock_requested_at` timestamp field across frontend types, UI log columns, workflow checks, and system documentation.
2. **Source of Truth**:
   - `product_selection_confirmed_at` serves as the authoritative server timestamp representing both selection confirmation and stock request initiation.
   - Logs table and CSV export display `Product Selection Confirmed At` without duplicate columns.

## D52 — Confirmed ERP stock source and availability rule (2026-10-12)

Owner answers to the questions in `docs/agents/erp-integration.md` §2.

1. **Source.** Product and stock data already pulled from the ERP into the warroom database (`taspotae-lab/dashboard-npi-warroom`) are used as they are. SES does not pull products or stock from FileMaker itself; it consumes warroom through an API.
2. **Product key.** SES follows the product identifiers used by warroom ("use warroom's, they are right"). OPEN detail: which warroom column is the key (`product_upc` or the Apple part number in `ProductStore::product_model`, e.g. `MG8G4ZP/A`) and the rule for loading SES `ProductSku.sku` from it.
3. **Availability.** First version: available = ERP `ready` stock − sessions that SES has taken to `FOUND` and that the ERP has not billed yet. OPEN details: how SES learns that a unit has been billed in the ERP, what happens to D41's manual quantity edits and its zero-on-missing rule, and the API/auth for warroom (G-11).

## D53 — Confirmed Branch master comes from the ERP (2026-10-12)

1. **Scope.** Only ERP branches whose `branch_group` is `iStudio` or `U-Store` (20 rows on 2026-10-12: 8 iStudio, 12 U-Store).
2. **Key.** `branch_code` (unique and never empty across the 45 ERP rows).
3. **Direction.** SES `Branch` rows are created and updated from the ERP; SES is updated from the ERP, not the other way round. OPEN details: which fields are copied (proposal in `erp-integration.md` §3.2), how often, and what happens to a branch the ERP marks closed while SES still has active Staff (D39 forbids deactivating a Branch with active Staff).

## D54 — Confirmed staff import from the ERP (2026-10-12)

Owner answers to G-12 questions 1 to 3 (see `docs/agents/erp-integration.md` §3).

1. **Source.** SES staff and their login are taken from the ERP `staff` table through OData, refreshed daily at 10:00 (Bangkok time), together with the D53 branch list.
2. **Who counts as employed.** `status` is `active` (the ERP also has `Active`; treated as the same value, ignoring case).
3. **Who gets an account.** Staff whose branch is one of the D53 branches (`branch_group` iStudio or U-Store).
4. **Passwords.** "Use them as they are for now, no encryption needed" (owner). Settled afterwards: SES hashes the ERP password with scrypt at import (owner: "OK"). Users log in with the same password as in the ERP and the existing login code is unchanged.
5. **Existing SES accounts are kept** for testing. The sync never changes, deactivates or deletes an account it did not create.
6. **Login id.** `staffId` = the ERP `staff_id` (the ERP `user name` equals it for all 65 people who have one, so typing either works; the 24 people without `user name` log in with `staff_id`). A row whose `user name` differs from `staff_id` is reported, not aliased.
7. **Password owner.** The ERP, always. Synced accounts have no forced password change, and SES change-password and reset-password are refused for them (the daily sync would overwrite them).
8. **Roles.** The owner will give the role mapping later. Until then the sync grants only STAFF/STOCK/CASHIER from `position` (one table in the code, easy to change) and never grants or removes ADMIN/MANAGER.
   OPEN: leavers and closed branches (proposal in `erp-integration.md` §3.4), how failures are reported, the exact role table (owner, later).

## D55 — Products and stock are read from the warroom database (2026-10-12)

Owner instruction: "products come from warroom" and the read-only connection of warroom's own `DATABASE_URL_READONLY` was handed over; the API route proposed earlier (warroom PR #1) is therefore not used. Defaults below were proposed in the conversation and then "go" was given; correct them here if the owner disagrees.

1. **Source.** SES reads `mart.stock_mv` in the warroom Postgres with a READ ONLY connection (`WARROOM_DATABASE_URL`), from inside Coolify. Warroom refreshes it from the ERP only 5 times a day (12:15, 15:15, 18:15, 21:15, 23:45 Bangkok), so every number carries `erpAsOf`.
2. **Modes.** `off` | `shadow` (default; stores ERP numbers for SKUs SES already has, nothing visible changes, no catalog) | `on` (creates/updates the catalog and uses the ERP numbers). First use is a dry run, then `shadow`, then `on`.
3. **Availability (D52 formula, defaults chosen).** available = ERP `ready` − sessions that reached FOUND (24 h window anchored to the oldest snapshot in play) without an outcome and not completed before the snapshot; 0 when a D41 missing/out-of-stock report is newer than the snapshot and younger than 6 hours. D41's other rules stay for rows without ERP data.
4. **Locks in mode `on`.** Manual stock edits are refused for rows with ERP data (ADMIN may still switch `active`); names, codes, colour, storage and category of `erpManaged` products/models/SKUs are read-only.
5. **Scope.** All categories found in `stock_mv`, only parts that some SES branch stocks, branches matched by `Branch.code`. Category text that the rules do not recognise is skipped and reported, never guessed.
   OPEN: the final category rules (after the first dry run), a dedicated read-only database role for SES, and whether the 12.5 h overnight gap needs an extra warroom slot.

## D56 — A walk-in starts at the customer's phone number (2026-10-13)

Owner, relaying the 2026-10-13 meeting: "เริ่มการทำงานที่ กรอก เบอร์โทร". **Supersedes** requirements §6 and `erd.md` "Confirmed phone collection timing" (phone only after BUY, never at walk-in or NOT_BUY).

1. **First step.** `POST /api/sessions` needs `phone` (exactly 10 ASCII digits, as before). The `Customer` row is created or linked in the same transaction and the session stores `phone` and `customerId` from the first moment.
2. **Consequences.** A NOT_BUY or cancelled visit now keeps the customer's phone number (the privacy wording and any retention rule are the owner's call). The phone field at the BUY step stays, pre-filled, so a typo can still be corrected before confirmation (the 10-digit check at confirmation is unchanged).
3. **Walk-in time.** `customerWalkInAt` is the moment the start form is submitted; the phone is typed before the session exists.
4. **Default, not yet confirmed.** The phone is required and there is no "customer refused" path. OPEN: must a customer who refuses still be servable? If yes, say how it is recorded (a reason, a flag).

## D57 — Customer types and queue numbers replace the `SES-…` reference on screen (2026-10-13)

Owner: "เปลี่ยนการรันคิวแบบดูง่ายเพื่อให้เรียกลูกค้าง่าย", "ให้ทุกที่ที่เป็น SES-XXXXX เปลี่ยนเป็น คิว ให้หมด", "แยกประเภทลูกค้าเป็น A B โดยแบ่ง B พวกใช้เวลานาน"; asked how the types are made, the owner chose: "ทำให้ตั้งค่าหลังบ้าน สร้าง type เอง เรียงจาก a-z". Supersedes D6 for what is shown; D6's format stays as the internal key.

1. **Customer types** are a back-office list (ADMIN: Admin → "ประเภทลูกค้า / คิว"): a letter A-Z (unique, the sort order, never changed after creation), a name, a description, an active flag. The migration seeds `A ลูกค้าทั่วไป` and `B ลูกค้าใช้เวลานาน`; the owner renames them or adds more (a new type takes the next free letter unless one is given). Types are switched off, never deleted, and at least one stays active.
2. **Choosing.** The staff member picks the type at the phone step; the active type with the lowest letter is the default. The type cannot be changed afterwards (default, not yet confirmed).
3. **Queue number** = type letter + a running number, **per branch, per type letter, per Bangkok calendar day** (restarts at 00:00 Asia/Bangkok): `A001`, `B012`; four digits after 999. It is stored on the session (`queueLetter`, `queueNo`, the letter frozen at creation) and shown as "คิว A012" on every screen (staff, stock, cashier, logs, alerts, audit view, export).
4. **`reference` stays** as the internal unique key (`SES-YYYYMMDD-NNNNNN`, now with the Bangkok date): lookups, deep links, React keys. It is not shown, except as the last identification column of the CSV export, because queue numbers repeat across branches, types and days.
5. **Sessions from before this change** show their old per-day running number without a letter ("คิว 007").
6. **"B = takes long"** is only the name the owner gives. Reports compare durations by type; the export has a "ประเภทลูกค้า" column (the per-step durations arrive with the export change).
7. **Allocation** is atomic (`DailyCounter`, one INSERT … ON DUPLICATE KEY UPDATE inside the walk-in transaction) and fixes H-05. See [ADR 0001](adr/0001-atomic-daily-counters-for-queue-numbers.md).

## D58 — Receipt shows no prices (2026-10-13)

Owner, asked whether the printed receipt shows prices: "ไม่แสดงราคา (แนะนำ)". The "พิมพ์ใบเสร็จ" button prints an **order summary**: branch name and phone, date and time, queue number, staff, items with quantities, payment method names and the branch registration QR. No prices or totals; the legal receipt stays in U POS. SES keeps storing no money amounts (requirements §20, D26). Defaults, not yet confirmed: 80 mm paper, printable once the order is confirmed.

**Built 2026-10-13.** A "พิมพ์ใบเสร็จ" button under the order summary on the cashier screen and in the history detail (confirmed sessions), a print stylesheet for an 80 mm sheet (the browser's print dialog; nothing else is printed), titled "ใบเสร็จรับสินค้า (สรุปรายการ ไม่แสดงราคา)": branch name and phone, the time of printing, the queue number, the staff, the main products and accessories with quantities, the payment methods, Ontop / points, the registration QR (D67) and a thank-you line. No customer phone number is printed.

## D59 — "Stock unlimited" is one global ADMIN switch (2026-10-13)

Owner, asked for the scope of the temporary "unlimited stock" request: "สวิตช์รวมของ ADMIN (แนะนำ)". One setting, stored in the database (not an env var), switched by ADMIN; **on** by default until the warroom sync is switched to `on` (D55). While on: no SKU is blocked by stock (D41's "สินค้าหมด" does not apply), the screens show "ไม่จำกัด", FOUND does not decrement and a cancel does not give a unit back; it overrides the ERP numbers.

**Built 2026-10-13.** The switch is a `Setting` row (`stockUnlimited`; no row = on), changed at Admin → ซิงก์ ERP (shows who and when) via `GET/PUT /api/settings`. `GET /api/products` marks every SKU with `stockSource` (`unlimited` | `erp` | `manual`) and still returns the real number. FOUND records how many units it really took in the STOCK_FOUND event (`metadata.deducted`) and a cancel gives back exactly that, so toggling the switch between FOUND and cancel can never invent or lose a unit; events from before this change carry no figure and count as one unit, as before. D41's other rules (zero on a missing report, the manager alert) are unchanged.

## D60 — Bill opening on U POS works both ways (2026-10-13)

Owner, asked how SES and U POS (`infouficon/UFPOS`) should meet so the cashier no longer does the work twice and the KPI can be measured: "สองทาง (แนะนำ)". SES sends the order lines to U POS so the bill is pre-filled; U POS reports back when the bill is really opened, and SES records that moment (instead of the click on "เปิดบิล"). It needs a contract with the U POS team (a GitHub issue labelled `integration:pos` in `infouficon/UFPOS`); nothing has been opened there yet.

**SES side built 2026-10-13, U POS side not started.** `GET /api/integrations/pos/orders?branch=<code>[&queue=]` (the orders at the cashier with their lines, no prices) and `POST /api/integrations/pos/bills {reference, billNo, openedAt}` (moves an order at the cashier to BILL_OPENED at the real time, or stores the bill beside the cashier's own click; idempotent), behind a bearer key `POS_API_KEY` (unset or shorter than 32 characters = the routes answer 404). The contract and the request to paste into UFPOS: [docs/agents/pos-integration.md](agents/pos-integration.md).

## D61 — A session holds several main products, each with a quantity (2026-10-13)

Owner, relaying the 2026-10-13 meeting: "Main product เพิ่มได้หลายอัน" and "ตัวเลข จำนวนที่เพิ่ม ให้มี + − เพื่อให้ง่ายต่อการใช้". **Supersedes** requirements §5 / D8 ("exactly one main Product", `erd.md` "One main Product once selected").

1. **Items.** A Customer Session has any number of main products: `SessionItem` = a SKU and a quantity of 1 or more; a SKU appears once per session (picking it again raises its quantity). The old `productId/modelId/skuId` columns of `CustomerSession` are kept for history and never written again; the migration copied every existing main product into one item (quantity 1).
2. **Confirmation** needs at least one main product (as before: at least one). Accessories stay the fixed list of D48.
3. **Stock follows the items.** FOUND takes each item's quantity off the branch shelf (unless the D59 switch is on) and records it per item (`deducted`); a cancel gives back exactly that. D41's "missing report sets the SKU to 0" applies to each missing item. The ERP availability (D52/D55) subtracts the quantity of every promised item.
4. **Stock review (D40).** STOCK ticks what it found item by item and reports the missing main products **by item id** (accessories still by name). ACCEPT_PARTIAL keeps the rest (and takes it off the shelf); CHANGE_ITEMS drops the missing ones and reopens the selection. A review made before this change names the main product instead and is still understood.
5. **Default, not confirmed.** In the screen, `+` on a main product stops at the stock figure unless "stock unlimited" is on (a customer cannot be promised more than is on the shelf).

## D62 — The product picker goes step by step, like the trade-in app (2026-10-13)

Owner: "กดเลือกหมวดหมู่ ทำแบบเทรนอิน เพื่อให้ดูง่าย". The picker shows big tiles: **category** (iPhone, iPad, Mac, Watch) → **product** → **model** → **capacity / colour**; a step with a single choice is skipped, a back button climbs one step, and every pick lands in the list of chosen main products (D61). Built from the hierarchy the catalog already has (Product → Model → SKU). OPEN: the trade-in app (u-bid.uficon.com, behind a login) could not be looked at, so the tiles follow the description only; a screenshot of its category screen would let the look match.

## D63 — Any role can cancel; stock is told until it acknowledges (2026-10-13)

Owner, relaying the meeting: "ยกเลิกได้ทุก role เมื่อยกเลิกแล้ว แจ้ง stock แบบเห็นชัดๆ". **Supersedes** the stage-based cancel matrix (`permissions.md`, H-13; OQ-01 / OQ-02 about who may cancel where no longer matter). D20 stays: a cancelled session is final, nothing reopens it.

1. **Who and when.** Any signed-in role of the branch (STAFF, STOCK, CASHIER, MANAGER; ADMIN everywhere) can cancel any session that has not ended, at any stage. The reason is required (`อื่น ๆ` needs text).
2. **Stock is told.** When the session had already been confirmed (the stock request exists), the cancel is a notice for stock: a red banner on **every page** for STOCK users (with a short beep when a new one arrives) and a list at the top of the stock page. It says "ต้องคืนสินค้าเข้าชั้น" when the goods had been picked (FOUND or later) and "หยุดค้นหา" otherwise, with the items, the reason and who cancelled.
3. **It stays until acknowledged.** A STOCK user, a MANAGER of the branch or an ADMIN presses "คืนของเข้าชั้นแล้ว" / "รับทราบ". That is stored on the session (`stockAckAt`, `stockAckBy`, event `STOCK_ACKNOWLEDGED_CANCEL`) and shows on every device, replacing the browser-only dismissal (H-23 for this alert). A STOCK user who cancels before anything was picked needs no acknowledgement; a cancel before the stock request tells stock nothing.
4. **Units** go back exactly as D41/D59/D61 say.

## D64 — The cashier can send an order back to stock (2026-10-13)

Owner: "Cashier สามารถ reject order กลับมา stock ได้ กรณีหยิบสินค้ามาผิด".

1. **When.** From SENT_TO_CASHIER, CASHIER_RECEIVED or CASHIER_SCAN (not once the bill is open), by a CASHIER, with a reason: `หยิบสินค้าผิด`, `สินค้าชำรุด/มีตำหนิ` or `อื่น ๆ` (+ text). The reasons are a default, the owner gave none.
2. **Effect.** The whole order (not per item, default) goes back to the stock stage (`SEARCHING`); the units FOUND took return to the shelf; the stock-found, cashier-received and cashier-scan milestones start over for the new pass (the first pass stays in the events); event `CASHIER_REJECTED {reason, fromState}`. Stock sees "Cashier ส่งกลับ: <reason>" on the card and in the detail until it finds the goods again.
3. This is the first backward transition besides D40's CHANGE_ITEMS. The per-step durations in the export (F14) now add up the steps of every pass.

## D65 — Change reasons and "buy again" (2026-10-13)

Owner: "เหตุผลในการเปลี่ยน เปลี่ยนรุ่น สี ความจุ พนง เลือกสินค้าผิดพลาด (มีปุ่ม ให้กดซื้อใหม่โดยดึง data อันเก่า ใช้คิวเก่าในการทำงาน)".

1. **Reasons.** Four new cancel reasons: `เปลี่ยนรุ่น`, `เปลี่ยนสี`, `เปลี่ยนความจุ`, `พนักงานเลือกสินค้าผิดพลาด`.
2. **Buy again.** A session cancelled with one of them shows "ซื้อใหม่ (คิว A012)" to STAFF. It creates a **new** session (D20: nothing is reopened) pre-filled with the customer, customer type, the queue letter **and number** (the counter does not move), items, accessories, Ontop, Points, Burn Points and payments. It starts at product selection (the customer already decided to buy; no DEMO), belongs to the staff who pressed the button, and points back with `rebuyOfId`. Each cancelled session can be bought again once; a bought-again session can itself be changed again.
3. **Time.** The new session has its own milestones (walk-in = the moment of the rebuy). The visit as a whole (first walk-in to the end of the last session) is a column of the export, next to columns that link the two references; the stock side of the old session is an ordinary cancel (D63).

## D66 — Payment methods are a list the back office keeps (2026-10-13)

Owner, relaying the meeting: "เพิ่มช่องทางชำระเงินอีก 3 ช่องทาง". The names were not given, so instead of three hard-coded guesses the list becomes data ADMIN keeps; the owner adds the three (and any later ones) at Admin → ช่องทางชำระเงิน with no deploy. **This relaxes D15 for this one list** (the fixed option lists stay fixed in code, and "admin UI for the fixed option lists" in CONTEXT §5 is no longer true for payments). Default, not confirmed: say if three fixed names are preferred.

1. **List.** `PaymentMethod` (name unique, active, position). The migration seeds the eleven methods the app offered, in their order.
2. **What ADMIN can do.** Add a method (it goes to the end), switch one off or on, move it up or down. A name is what a session stores, so it is **never renamed or deleted**; at least one method stays active.
3. **Staff** see the active methods in that order when they pick payments (the built-in list is the fallback when it cannot be loaded). A method switched off after it was picked on a session stays visible on that session. The server still does not check the picked names against the list (H-11 stays open for payments).

## D67 — One registration QR per branch, at the foot of the receipt (2026-10-13)

Owner: "QR แนบท้ายใบเสร็จ เพื่อกรอกข้อมูลลงทะเบียน ไว้ (QR แยกแต่ละสาขา)". The address to encode was not given (OQ-15), so it is data: `Branch.registrationUrl`.

1. **Where it is set.** Admin → จัดการสาขา → "QR ลงทะเบียน" (ADMIN): an http(s) address up to 512 characters, with a live preview of the QR; empty clears it. `PUT /branches/:id/registration-url`. It also works on ERP-managed branches (the ERP does not own this field, D53).
2. **On the receipt.** The QR is drawn in the browser from the branch's address (error correction M, quiet zone, black on white; the text is encoded as UTF-8). A branch without an address prints no QR, and the screen says so next to the print button.
3. **The address pattern is the owner's / the U POS team's.** U POS's `/register` has no branch parameter today; a `?branch=<code>` would let it attribute the registration (to ask in the integration request, see D60). Until then any address can be set.

## D68 — Direct to Product Selection on Walk-in, Demo and Buy/Not-Buy Removed (2026-10-14)

Owner instruction via `/grill-me`: "หลังจากกรอกเบอร์โทรเรียบร้อย ให้เริ่มที่ step Product เลย ตัดส่วน demo และ BUY / NOT BUY ออกได้เลย ไม่เก็บข้อมูล timestemp ส่วนนี้แล้ว". Supersedes D10/D11 and the former DEMO/DECISION intermediate states for the walk-in service flow.

1. **Direct to Product Selection.** Submitting the walk-in form (10-digit phone number and customer type, D56/D57) immediately creates the session in `PRODUCT_SELECTION` state (`customerWalkInAt = now()`, `productSelectionStartAt = now()`, events `SESSION_CREATED` and `PRODUCT_SELECTION_STARTED`). The Staff Workspace immediately opens the step-by-step product selection wizard (D62).
2. **DEMO and BUY / NOT BUY Removed.** The `startDemo`, `endDemo`, and `buy` steps are completely removed from the operational workflow. Milestones `demoStartAt`, `demoEndAt`, and `decisionAt` are no longer recorded (remain null for new sessions). The database columns are retained as nullable so historical data remains intact.
3. **Customer Drop-off / Not Buy.** If a customer decides not to purchase or walks away during selection, Staff uses the existing "ยกเลิกคำขอบริการ" (Cancel) button, selecting reason "ลูกค้าเปลี่ยนใจ" (outcome: `CUSTOMER_CANCELLED`). No separate NOT BUY button is provided.
4. **Product Selection Duration.** Time spent on product selection begins at the moment the walk-in form is submitted (`productSelectionStartAt = customerWalkInAt`) and ends when staff confirms the purchase (`productSelectionConfirmedAt`).
5. **Staff Workspace Progress Bar.** The progress stepper on the staff screen displays five clear steps:
   - 1. กรอกเบอร์โทร (Completed upon walk-in submission)
   - 2. เลือกสินค้า (Active during product selection)
   - 3. ตรวจสอบยืนยัน (Active during order review)
   - 4. ฝ่ายคลัง (Active while in stock queue and searching)
   - 5. แคชเชียร์ (Active while at cashier until completion)
6. **Phone Number Verification & Correction.** Staff can inspect and edit the customer's phone number on the "ตรวจสอบยืนยัน" (Review & Confirmation) screen before clicking "ยืนยันการสั่งซื้อ" to handle any typo made at the walk-in step.
7. **CSV Export & Duration Reports.** The export columns for `Demo Start At`, `Demo End At`, `Decision At`, and duration steps `รอก่อนเริ่ม DEMO`, `DEMO`, `ตัดสินใจหลัง DEMO`, `เริ่มเลือกสินค้าหลังตัดสินใจ` are removed from the CSV export, showing only the active operational steps.

## D69 — Customer Type Auto-Classification by Payment Method (2026-10-14)

Owner instruction via `/grill-me`: "หน้า ประเภทลูกค้าและคิว (Customer Types) ให้สามารถกดได้ว่าการจ่ายเงินแบบไหนบ้างเป็นประเภท A / B".

1. **Payment Methods Configured per Customer Type.** In Admin → ประเภทลูกค้าและคิว (`CustomerTypesPanel`), ADMIN can configure which payment methods map to a customer type (stored as `CustomerType.paymentMethods` JSON array of payment method names). By default, Type B ("ลูกค้าใช้เวลานาน") maps long-service financing/installment methods (`0% Credit Card`, `PayNext`, `UFund`, `Ulite`, `Thisshop`, `Kashjoy`).
2. **Walk-in Flow Unchanged.** Walk-in queue issuance does not require payment method selection; the customer receives an initial ticket (e.g. A001) as usual.
3. **Auto-Classification on Payment Selection.** When Staff selects payment method(s) on a session (`PUT /sessions/:id/selection`), the system checks if any selected method matches an active Customer Type with configured `paymentMethods`. If matched (including in split payments where at least one method matches, e.g. Cash + UFund), `session.customerTypeId` automatically updates to that type (e.g. Type B). If no methods match, `session.customerTypeId` reverts to the type corresponding to the original walk-in `queueLetter` (e.g. Type A).
4. **Queue Number Invariant.** The customer's physical ticket (`queueLetter` and `queueNo`, e.g. "A001") is never altered mid-service so the customer does not lose their place or ticket number. Only `customerTypeId` and report classification update to reflect the accurate KPI and service duration category.

## D70 — Queue Number Allocation at Order Confirmation & Multi-Criteria Type B (2026-10-14)

Owner instruction via `/grill-me`: "ในส่วน ประเภทลูกค้าและคิว (Customer Types) ให้สามารถกำหนดได้ว่าถ้าเลือก Ontop Points Burn Point หรือ Payment แบบใดบ้างจะเป็นคิว B โดยที่จะมีคิวขึ้นก็ต่อเมื่อ ตรวจสอบยืนยัน เรียบร้อย ก่อนหน้าขั้นตอนนี้ หากต้องมีการแสดงคิว ให้แสดงเป็นเบอร์โทรลูกค้า และเอาการเลือก A B ในหน้า Walk in ออก"

1. **Walk-in Form Simplification:**
   - The Customer Type (A / B) selection is removed from the Walk-in screen.
   - Walk-in requires only the customer's 10-digit phone number.
   - No queue number is issued at Walk-in (`queueLetter = null`, `queueNo = null`, `customerTypeId = null`).
2. **Display Pre-Confirmation:**
   - Prior to confirmation (during Walk-in and Product Selection), wherever a queue number was previously displayed (workspace header, session list cards, stock alerts, rebuy button), the customer's phone number is displayed instead (e.g. `ลูกค้า 0812345678`).
   - Customer Type badges (e.g. `ประเภท A`) are hidden until a queue number is allocated.
3. **Multi-Criteria for Customer Type B:**
   - In Admin → ประเภทลูกค้าและคิว, ADMIN can configure matching criteria across four categories: **Payment Methods**, **Ontop promotions**, **Points earn**, and **Burn Points** (stored as JSON arrays on `CustomerType`: `paymentMethods`, `ontop`, `points`, `burnPoints`).
   - Matching rule: **OR logic** across all four categories. If an order matches ANY configured criterion in Payment, Ontop, Points, or Burn Point, it is classified as Type B; otherwise Type A (or default active type).
4. **Queue Allocation at Confirmation:**
   - When Staff clicks "ยืนยันการสั่งซื้อ" (`confirmPurchase`), the system evaluates the order's selected payments, ontop, points, and burn points against active Customer Types.
   - The queue number (e.g. `A001` or `B001`) is atomically allocated via `QueueService.allocate(tx, branchId, matchedTypeId, now)`.
   - The order moves to `STOCK_REQUESTED`.
5. **Automatic 80mm Slip Printing:**
   - Immediately upon confirmation, the system triggers the print dialog (`window.print()`) rendering the 80mm receipt/queue slip (`ReceiptSheet`).
   - The slip displays the allocated Queue Number in large font, branch name/code, date/time, customer phone number, selected products/accessories, payment methods, and the branch registration QR.
6. **Cancellation Before Confirmation:**
   - If a customer cancels before order confirmation, no queue number is allocated. In reports and session history, their reference and phone number identify the session.
7. **Buy Again (Rebuy) Invariant (F11):**
   - Retains the existing queue letter and number from the original session so the customer keeps their queue place.

## D71 — Payment Methods Drag-and-Drop Reordering (2026-10-14)

Owner instruction via `/grill-me`: "ช่องทางชำระเงิน ให้สามารถกดแล้วลากเพื่อเลื่อนจัดอันดับได้". Extends D66 (payment methods management).

1. **Drag & Drop Handle:**
   - In Admin → ช่องทางชำระเงิน (`PaymentMethodsPanel`), each row in the table contains a dedicated drag handle column with a `GripVertical` icon (`⠿`) at the left.
   - Dragging is enabled specifically when interacting with the drag handle to prevent unintended row dragging when clicking action buttons or selecting text.
   - Visual feedback during drag: dragged row displays reduced opacity (`0.35`), target insertion row displays clear drop highlight indicator (`#0abab5` border).
2. **Auto-save on Drop:**
   - When a row is dropped at a new position, the UI updates optimistically and immediately persists the new ordering to the backend via `PUT /api/payment-methods/reorder` with `{ ids: string[] }`.
   - On success, displays a toast notification: "บันทึกลำดับช่องทางชำระเงินเรียบร้อย".
   - If an error occurs, the order reverts to its previous state and an error toast is displayed.
3. **Retention of Up / Down Buttons:**
   - The single-step Up / Down arrow buttons (`↑` / `↓`) in the Actions column are retained alongside drag & drop for accessibility and touch/mobile devices.
4. **Backend Atomic Reordering:**
   - Endpoint `PUT /api/payment-methods/reorder` executes within a single transaction, validating all IDs and reassigning `position = 1..n`.

## D72 — Product categories are data; other brands get a category of their own, switched off (2026-10-14)

Owner, after the first warroom dry run (5,078 parts, 18 warroom categories, 7 of them "not mapped"): "ทำไมสินค้ายังไม่เข้าระบบ … สร้างหมวดหมู่เพิ่มได้หากไม่มีรองรับ อย่างเช่น Apple Accy คือหมวดของ Accessories ระบบ SES ตอนนี้เปิดเฉพาะ Apple ยังไม่เอาสินค้าจาก HUAWEI แต่อนาคตอาจจะมีก็ได้ … SKU เอาตาม warroom เลย".

1. **Why nothing came in.** Two reasons, neither a bug: mode `shadow` never creates products (D52), and `mapCategory` did not know "Apple Accy" (577), "Third Party Accy" (4,107) or the five "HUAWEI …" categories (129), so 4,813 of the 5,078 parts were skipped.
2. **Categories become data.** `Category` (name unique and never renamed, `active`, `position`, `isAccessory`, `erpManaged`). The migration seeds the five Apple categories (iPhone, iPad, Mac, Watch, Accessories) and turns `Product.category` from the `ProductCategory` enum into a plain string holding the name (supersedes the enum of D46). ADMIN keeps the list in Admin → หมวดหมู่สินค้า: add, switch on/off, move, flag accessory-like. A product can only be put in a category that exists.
3. **Mapping.** Apple words still map to the five categories, and "Apple Accy" now maps to Accessories. Anything else, and every other brand ("HUAWEI …", "Third Party Accy"), becomes a category named exactly as warroom spells it. The sync adds it **switched off** (in `shadow` and `on`, not in a dry run).
4. **Only active categories get products.** A part whose category is off is counted as `waitingForCategory` and not created; staff only see products of an active category. When ADMIN opens a category, the next sync run ("ซิงก์ตอนนี้") creates its products. Stock numbers are only stored for SKUs that exist (or are about to be created).
5. **Picker.** The main-product tiles are the active categories that are not accessory-like (accessories keep their own step, D48); the four device lines are the fallback when the list cannot be loaded.
6. **SKU = warroom part number** (`product_model`, unchanged since D52). The UPC (`product_upc`) is kept next to it in `ProductSku.upc` (filled by the sync, searchable in the back office).
7. **Not decided.** Whether staff should pick an accessory SKU (Apple Accy, 577 SKUs) the way they pick a main product: today accessories are the fixed list with quantities (OQ-16).

## D73 — "Clear the old catalog and queue history" is an ADMIN action, and the demo catalog is gone (2026-10-14)

Owner: "clear ของเก่าออกให้หมดเลย แล้วใช้ตามในนี้" and, asked what to do with products old queues point at: "ลบทุกอย่างรวมประวัติคิว".

1. **What it removes.** Every queue session (with items, accessories, payments, events …), the customers, the queue counters, and every product / model / SKU with its branch stock. Staff, branches, categories, payment methods, customer types and settings stay.
2. **How.** Admin → ซิงก์ ERP → "ล้างสินค้าและประวัติคิวเดิม": a first click only counts (`POST /admin/warroom-sync/reset-catalog?dryRun=true`); the real run needs the typed word `ล้างข้อมูล` in the body. It is refused while a sync is running, runs in one transaction, and leaves a `catalog-reset` row (who, counts) in the run history table. Irreversible: take a database backup first. It is deliberately not a migration, so nobody gets it by deploying.
3. **The demo catalog is removed.** `ProductsService` used to create a hard-coded demo catalog (fake SKUs, 5 units in every branch) whenever `Product` was empty, so a cleared catalog would have refilled itself at the next restart (H-17, the seed half). Nothing is seeded any more: the catalog comes from warroom or from ADMIN.

## D74 — Cascading Dropdowns for Main Product Selection (2026-10-14)

Owner instruction via `/grill-me`: "ตอนเลือก เพิ่มสินค้าหลัก ข้างใน ให้เป็นรูปแบบ dropdown เลือก ประเภทอุปกรณ์ รุ่น ความจุ สี". Supersedes the 4-step wizard tiles picker (D62).

1. **4-Level Cascading Dropdowns Form:**
   - In `SelectionEditor.tsx`, main product selection uses an inline form with four cascading `<select>` dropdowns:
     1. **ประเภทอุปกรณ์ (Device Category)**: iPhone, iPad, Mac, Watch, Accessories.
     2. **รุ่น (Model)**: Filtered models belonging to the selected category.
     3. **ความจุ (Capacity / Storage)**: Storage options available for the selected model (e.g. 128GB, 256GB, 512GB, 1TB).
     4. **สี (Color / SKU)**: Color options available for the selected model and storage.
2. **Auto-Skip & Smart Pre-selection:**
   - If a product model has no storage variations (e.g. AirPods, power adapters, cables, cases), the "ความจุ" dropdown is automatically skipped/hidden.
   - If a model or storage selection has only a single option (or single SKU), it is automatically selected to minimize clicks.
   - Changing an upstream dropdown resets downstream selections.
3. **Stock Visibility & Prevention:**
   - Stock availability is displayed directly inside the color dropdown `<option>` text (e.g. `Black Titanium (คงเหลือ 5 ชิ้น)` or `Desert Titanium (สินค้าหมด)`).
   - An out-of-stock SKU option is disabled in the dropdown.
   - A summary preview card renders the selected SKU code, specifications, and `StockBadge`. The "+ เพิ่มลงรายการ" button is disabled if the item is out of stock (unless unlimited stock mode D59 is active).
4. **Post-Add Workflow:**
   - Clicking "+ เพิ่มลงรายการ" adds the item to `value.items` using the existing stepper list (`addItem`).
   - The dropdown form automatically collapses/closes, while retaining the "+ เพิ่มสินค้าหลัก" button to reopen and add more items at any time.
   - When no main products are currently selected (`value.items.length === 0`), the dropdown form remains open by default.

## D75 — Return to Staff on Missing Stock (2026-10-14)

Owner instruction via `/grill-me`: "เมื่อ stock แจ้งสินค้าไม่ครบ/หมด (0/4) → ส่งเรื่องให้ Staff ให้คิวนั้นหายไปจาก stock เพราะ คิวนั้นได้กลับไปให้ staff แล้ว". Extends D40 (Stock Review).

1. **Immediate Removal from Stock Queue:**
   - In `StockWorkspace.tsx`, when Stock reports missing items (`reportStockMissingApi` / "แจ้งสินค้าไม่ครบ/หมด → ส่งเรื่องให้ Staff"), the session is immediately excluded from `stockQueue` (where `!s.stockPendingReview`).
   - Applies to all returned cases (both 0 items found and partial items found), as responsibility for customer consultation has transitioned back to Staff.
2. **Sidebar & Stats Counter Consistency:**
   - The pending counter pills in Stock Workspace and the sidebar menu badge (`stockPendingCount` in `App.tsx`) exclude `stockPendingReview` sessions so stock staff only see actionable search tasks.
3. **User Feedback:**
   - Upon successfully reporting missing items, Stock Workspace displays a prominent success notice ("ส่งเรื่องให้ Staff เรียบร้อยแล้ว (คิว ... ถูกส่งกลับไปให้ Staff ดำเนินการต่อ)") and resets the selection/view to return to the active queue list.
4. **Return Paths to Stock:**
   - If Staff and the customer choose to proceed with remaining found items (`ACCEPT_PARTIAL`), the session advances to `FOUND` (with `stockReview` cleared) and reappears in the Stock Workspace "พบแล้ว" tab to be dispatched to Cashier.
   - If Staff and the customer choose to change items (`CHANGE_ITEMS`), the session reopens at `PRODUCT_SELECTION` (confirmed=false); once Staff confirms the replacement selection, the session returns to Stock Workspace as a new `STOCK_REQUESTED` request.

## D76 — Cashier Reject Item Selection & Stock Re-pick (2026-10-14)

Owner instruction via `/grill-me`: "ส่งสินค้ากลับ Stock ให้สามารถเลือกได้ด้วยว่าหยิบชิ้นไหนผิด" and "ตรงด้านขวาของสินค้าที่แสดง แจ้งหยิบผิด ให้เป็น dropdown เลือกเหตุผลว่า หยิบสินค้าผิด สินค้าชำรุด/มีตำหนิ หรือ อื่น ๆ พร้อมกรอก ข้อความเพิ่มเติม (ระบุรายละเอียด) *". Extends D64 (Cashier Reject).

1. **Per-Item Reason Selection at Cashier Reject:**
   - In `CashierWorkspace.tsx` (`CashierRejectForm.tsx`), when Cashier sends an order back to stock ("ส่งสินค้ากลับ Stock"), the modal provides an itemized checklist of all items in the order (both main products and accessories).
   - The global bottom radio group is removed. Instead, when an item is checked, a dropdown appears on the right side of that specific item with reasons: `หยิบสินค้าผิด` (default), `สินค้าชำรุด/มีตำหนิ`, and `อื่น ๆ`.
   - If `อื่น ๆ` is chosen for an item, an inline text input `ข้อความเพิ่มเติม (ระบุรายละเอียด) *` expands directly underneath that item row with mandatory validation.
   - Cashier must select at least one item before the submit button is enabled.
   - `POST /api/sessions/:id/cashier/reject` accepts `reason` (auto-summarized distinct reasons), `wrongItems: string[]` (e.g. `[label] ([reason])`), `wrongItemIds: string[]`, and structured `wrongItemDetails: Record<string, { reason: string; note?: string }>`.
   - The `CASHIER_REJECTED` event records all these details inside its event metadata.

2. **Stock Visibility & Item-Specific Badges:**
   - When a session is rejected back to Stock, the red notice banner in `StockWorkspace.tsx` displays the list of problematic items with reasons: `สินค้าที่แคชเชียร์แจ้งมีปัญหา: [รายการ]`.
   - In the product details summary, accessories list, and interactive search checklist (`SEARCHING` state), each flagged item displays a badge reflecting its actual reason: `⚠️ หยิบสินค้าผิด`, `⚠️ สินค้าชำรุด/มีตำหนิ`, or `⚠️ อื่น ๆ: [note]`.

3. **Stock Auto Pre-Check Behavior:**
   - When viewing a rejected session in `SEARCHING` state, items that were NOT flagged with a problem are automatically pre-checked as "พบแล้ว".
   - Only the problematic items remain unchecked, enabling Stock staff to quickly re-pick only the affected items and tick them off once found, without needing to re-verify the entire order.

## D77 — Cashier Remove Damaged Items (2026-10-14)

Owner instruction via `/grill-me`: "หากกรณี สินค้าชำรุด ให้ cashier สามารถเอาสินค้านั้นออกเพื่อดำเนินการต่อได้". Extends D64 and D74 (Cashier Reject).

1. **Cashier Remove Damaged Action:**
   - In `CashierWorkspace.tsx` (`CashierRejectForm.tsx`), when Cashier opens "ส่งสินค้ากลับ Stock" modal and selects items with reason `สินค้าชำรุด/มีตำหนิ`, a dedicated button **"ตัดชิ้นที่ชำรุดออกและดำเนินการต่อ"** is displayed alongside "ยืนยันส่งกลับ Stock".
   - **Restriction:** "ตัดชิ้นที่ชำรุดออกและดำเนินการต่อ" is permitted only when **ALL** selected items are flagged as `สินค้าชำรุด/มีตำหนิ` (`allSelectedAreDamaged`). If any selected item is flagged as `หยิบสินค้าผิด` or `อื่น ๆ`, the order must be sent back to Stock for replacement re-picking.
2. **Zero Remaining Items Handling:**
   - If removing damaged item(s) leaves 0 items in the order, the system automatically transitions the session outcome to `CUSTOMER_CANCELLED` with reason `สินค้าชำรุด/มีตำหนิ` and records a `CUSTOMER_CANCELLED` event with metadata `{ allRemoved: true }`.
   - The button text dynamically reflects this state ("ตัดชิ้นที่ชำรุดออก (ยกเลิกคิว)").
3. **Inventory & Event Tracking:**
   - When damaged main products are removed, deducted units are returned to `BranchInventory` shelf stock via `returnItemsToShelf`.
   - When remaining items exist, the removed items (`SessionItem` / `SessionAccessory`) are deleted from the session, and a `CASHIER_REJECTED` event with `metadata: { action: 'REMOVE_DAMAGED', reason: 'สินค้าชำรุด/มีตำหนิ', removedItems, removedItemIds }` is appended.
   - The session remains at the cashier stage (`CASHIER_RECEIVED` or `CASHIER_SCAN`), allowing the cashier to proceed immediately to billing with the intact items.
   - `cashierRejectNotice` ignores events where `action === 'REMOVE_DAMAGED'`, preventing ghost reject notifications in Stock.
4. **API Endpoint:**
   - `POST /api/sessions/:id/cashier/remove-damaged` accepting `CashierRemoveDamagedDto` `{ itemIds: string[], note?: string }`.

## D78 — Picker: icon tiles for the category; capacity is not part of the model; batteries are their own category; delete only non-ERP products (2026-10-14)

Owner, after seeing the dropdown picker (D74) with real warroom data: "ทำไมไม่แยกรุ่นกับความจุ ... มันทำให้เยอะเกินไป", "แบตน่าจะต้องแยกหมวด", "ตอนแรกผมอยากให้เลือกสินค้าเป็น UI แบบก่อนที่เป็น icon หมวดหมู่ ใช้ได้เฉพาะ icon ห้ามใช้ emoji", "ลบสินค้าเก่าที่ไม่ได้เอามาจาก ERP". Amends D74 and D72.

1. **Category = icon tiles, then dropdowns.** The first step of "เลือกสินค้าหลัก" is one tile per active, non-accessory category (icons from lucide-react, SVG, no emoji; Battery has its own icon). Model, capacity and colour stay dropdowns (D74). A category with no products is shown disabled.
2. **Capacity is not part of the model.** Warroom's sub-category names carried the capacity ("iPhone 18 Pro Max 1TB"), which made one model per capacity and a long model list. The sync now removes the part's own capacity token from the product and model names, so every capacity of a model is one model and the capacity dropdown does its job. Only the part's own capacity is removed (a Mac's "16GB" memory stays).
3. **Batteries are a category.** A part whose sub-category (or sub-sub-category) starts with "Battery" goes to the category `Battery`, not iPhone or Accessories (unless the warroom category is another brand's). The category is added switched off, like every new warroom category (D72): staff see it once ADMIN opens it.
4. **Existing ERP products are re-filed by the sync.** An ERP-made SKU filed under another category / product / model than today's rules give (the old per-capacity models, batteries under iPhone) is moved to the right ones on the next run (`moved` in the run summary; a dry run counts it); the ERP-made models and products left empty are removed. Hand-made records are never touched.
5. **"Delete only what is not from the ERP".** Admin → ซิงก์ ERP → "นับสินค้าที่ไม่ได้มาจาก ERP" (`POST /admin/warroom-sync/reset-catalog?scope=non-erp`): counts first, then the typed confirmation. It removes SKUs (with branch stock) that are not `erpManaged`, the hand-made models/products left empty by that, and every queue session that used any of them (a session cannot keep a product that is gone). ERP-made products, customers and the other queues stay. Irreversible: back up first.

## D79 — Staff and Cashier Item Change with Stock Notification (2026-10-14)

Owner instruction via `/grill-me`: "Cashier และ Staff สามารถ เปลี่ยนรุ่น สี ความจุ ได้ ระหว่างการทำงาน และมีการแจ้งเตือนไปที่ Stock".

1. **Scope and Permitted Stages:**
   - **Staff**: Can change main product items while waiting for Stock (`STOCK_REQUESTED`, `SEARCHING`, `FOUND`).
   - **Cashier**: Can change main product items while checking/scanning at cashier desk (`CASHIER_RECEIVED`, `CASHIER_SCAN` before bill is opened).
   - Only main products are swapped 1-to-1 (`SessionItem`). If the customer wants to modify accessories, they can still do so through Stock Review (`CHANGE_ITEMS`).
2. **UI & Replacement Selection:**
   - In both `StaffWorkspace.tsx` and `CashierWorkspace.tsx`, an action button "เปลี่ยนสินค้า (รุ่น/สี/ความจุ)" opens `ChangeItemModal`.
   - The modal lists current main products in the order; user selects which item to replace.
   - 4-level cascading dropdowns (Category -> Model -> Storage -> Color) allow picking the replacement SKU. Out-of-stock items are disabled/warned.
   - Reason dropdown: `ลูกค้าเปลี่ยนใจ`, `แนะนำรุ่นอื่น/โปรโมชั่น`, `อื่น ๆ` with optional detail note.
3. **Workflow & Stock Transition:**
   - Submitting the change resets the session to `SEARCHING` state.
   - Milestones `stockFoundAt`, `cashierReceivedAt`, and `cashierScanAt` are cleared.
   - If the previous item was already picked (`FOUND` or later), previously deducted shelf stock is returned to `BranchInventory` via `returnItemsToShelf`.
   - The replaced `SessionItem` has its `skuId` updated to the new SKU.
   - A `SessionEvent` is appended with `eventType: 'ITEM_CHANGED'`, `actorStaffId`, and metadata `{ oldItemId, oldSkuId, oldSku, oldName, newSkuId, newSku, newName, reason, note, changedByRole }`.
4. **Stock Notification & Visibility:**
   - In `StockWorkspace.tsx`, a prominent amber alert banner notifies Stock: "⚠️ มีการเปลี่ยนสินค้า: นำ [เครื่องเดิม] คืนคลัง และหยิบ [เครื่องใหม่] แทน (เปลี่ยนโดย [Staff/Cashier]) — เหตุผล: [reason] [note]".
   - The queue item card displays an amber badge `[เปลี่ยนสินค้า]`.
   - Audio beep (`playAlertBeep`) alerts Stock to the updated task.
   - In the search checklist, unaffected items are pre-checked, leaving the newly swapped item unchecked for picking.
   - Once Stock picks the new item and clicks "พบสินค้าครบแล้ว" (`found`) -> "ส่งต่อให้แคชเชียร์" (`send`), the order progresses back through the standard cashier receiving flow.
5. **API Endpoint:**
   - `POST /api/sessions/:id/change-item` accepting `ChangeSessionItemDto` `{ oldItemId: string, newSkuId: string, reason: string, note?: string }`.

## D79 — Macs: model = name + chip + screen; RAM and capacity are their own steps; product pictures on the category tiles (2026-10-15)

Owner, after seeing the Mac list (one entry per RAM/capacity/keyboard combination, "Macbook Air M5 13.6 Ram 16 512GB", "MACBOOK AIR … Eng"): "macbook ก็ไม่แยกความจุ ... ขนาดจอ + storage + ram แยกตามความเหมาะสม", and "icon มันดูไม่สวย สามารถหา icon จาก apple ได้ไหม" with Icons8 pictures for iPhone, MacBook, Watch, iPad and accessories. Amends D78.

1. **Model name keeps what a customer thinks of as the model**: product line, chip and screen size ("MacBook Air M5 13.6", "MacBook Pro M5 Pro 14.2", "Mac mini M4"). The sync removes the RAM ("Ram 16" / "Ram 16GB" / "16GB RAM"), the capacity (D78) and a trailing keyboard-layout marker ("Eng", which stays in the SKU name) from the model name, and treats names that differ only in case as one model (mixed case beats ALL CAPS).
2. **RAM is a SKU attribute.** `ProductSku.memory` (additive nullable column) is parsed from the names (`product_subsubcat`, then `product_subcat`, then the product name) by the sync; the staff catalog API returns it; the back office shows it next to capacity and colour.
3. **Picker order:** category tile → model → **RAM** (only when the model has more than one memory, or any) → capacity → colour. A step with a single choice is filled in and a step the model does not have is skipped. When two colours of a model would read the same (a keyboard layout only in the part), the part number is appended to the option.
4. **Existing Mac products are re-filed by the next sync** (D78 item 4): they move to the merged models, the emptied ones go.
5. **Pictures.** The category tiles show Icons8 pictures (iPhone, iPad, Mac, Watch, Battery, Accessories) bundled in `apps/web/src/assets/category-icons/` (downloaded once from the URLs the owner gave, no runtime hotlinking). Icons8's free licence needs a link back; the picker showed "ไอคอนสินค้าโดย Icons8" until 2026-10-15, when the owner had it removed (his call: the licence is his to hold; credit is kept here and in the code comment). Categories without a picture (other brands) get a plain line icon. The Accessories picture is a stand-in (fluency "airpods-pro"): the owner's wireless-charger link was cut off in the message; replace `accessories.png` with it.
6. **Not changed:** non-product rows warroom files under Mac (for example "Connectivity Cards - MacBook Air (13-inch, 2017)", "Other - AC+ Incident") are still created as models; see H-33.

## D80 — Mac storage and colour are read from the names, not from warroom's capacity/colour columns (2026-10-15)

Owner, after D79 went live: a Mac showed "ความจุ: 24GB", the model "MacBook Pro M5 14.2 1TB" and the colour "1TB SSD - Space Black". Warroom's `capacity` column is the first GB/TB figure of a name, which on a Mac is the RAM ("Ram 24 1TB" -> "24GB"), and its `color` column can carry the storage in front ("1TB SSD - Space Black"). Amends D79.

1. **Storage.** When a memory was read from the names (D79), the storage is the first GB/TB figure in the names that is not that memory ("Ram 24 1TB" -> `1TB`); with no storage in the names it is empty (never the RAM). Without a memory the `capacity` column is used as before (phones, iPads).
2. **Colour.** A leading capacity / RAM / SSD part and its dash are removed ("1TB SSD - Space Black" -> "Space Black"; "16GB/512GB - Silver" -> "Silver"); a value that would become empty is kept.
3. **Model name** is cleaned with the corrected storage, so "1TB" no longer stays in "MacBook Pro M5 14.2 1TB".
4. **Existing rows** are corrected by the next sync run (SKU attributes are refreshed, and the SKUs are re-filed, D78). The picker's selected-product card now shows the category picture.

## D81 — A change of the catalog rules re-runs the sync by itself after the deploy (2026-10-15)

Owner, after D80 was merged: the Mac still showed "ความจุ 24GB" and the model "MacBook Air M5 15.3 1TB". Nothing was missing from the data: the corrected rules only apply when a sync run happens, and the scheduled check runs once per (snapshot time, content fingerprint), so a deploy that changed the rules did not trigger any run until warroom's data changed or an ADMIN pressed "ซิงก์ตอนนี้".

1. `CATALOG_RULES_VERSION` (in `warroom-sync.service.ts`) is mixed into the run-slot fingerprint. After a deploy that raises it, the next scheduled check (every `WARROOM_SYNC_MINUTES`, default 10) processes the snapshot again and corrects, updates and re-files what the old rules made.
2. **Rule for contributors:** raise it whenever `mapCategory`, `buildCatalog` or the helpers they use (`modelNameOf`, `storageOf`, `colorOf`, `memoryOf`, `withoutCapacity`) change what a catalog item looks like.
3. Needs mode `on` (in `shadow` nothing is written to the catalog) and the usual guards still apply; an ADMIN can still run it by hand.

## D82 — Changing an item while in STOCK_REQUESTED keeps the session in STOCK_REQUESTED (2026-10-16)

Owner instruction via `/grill-me`: "หากลูกค้า เปลี่ยนสินค้า (รุ่น/สี/ความจุ) ในขณะที่ยังอยู่ใน status STOCK_REQUESTED เมื่อกดเปลี่ยนแล้ว ให้ยังคงอยู่ใน status เดิมไม่ใช่เปลี่ยนไปเป็น status SEARCHING". Amends D79 (Staff and Cashier Item Change).

1. **Preserve `STOCK_REQUESTED` when Stock has not started searching:**
   - When `POST /api/sessions/:id/change-item` is called while the session is in `STOCK_REQUESTED` (`stockStartedAt` is null), the session state remains `STOCK_REQUESTED` instead of moving to `SEARCHING`.
   - When called from `SEARCHING`, `FOUND`, `CASHIER_RECEIVED`, or `CASHIER_SCAN`, the session still transitions to `SEARCHING` and clears `stockFoundAt`, `cashierReceivedAt`, and `cashierScanAt` as before.
2. **Stock Notification & Checklist Pre-selection:**
   - Stock still sees the `เปลี่ยนสินค้า` badge and notification banner (`itemChangeNotice`) for changes made in `STOCK_REQUESTED`.
   - When an item is changed by **Staff** (`changedByRole === 'STAFF'`) in any state (`STOCK_REQUESTED`, `SEARCHING`, or `FOUND`), no items or accessories are pre-checked in Stock's checklist (`foundSelection` starts empty `[]`).
   - Pre-checking unchanged items in the checklist applies **only** when the order is sent back from **Cashier** (`itemChange.changedByRole === 'CASHIER'` or `cashierRejectNotice`).

## D83 — Queue numbers run sequentially per branch and Bangkok day across all customer types (2026-10-16)

Owner instruction via `/grill-me`: "ตัวเลขคิวที่รันให้รันไปเลยโดยใส่ A B เพื่อแบ่งประเภทลูกค้าเท่านั้น โดยที่ตัวเลขรันไปเรื่อยๆ". Amends D57 and D70.

1. **Shared Running Counter per Branch & Day:**
   - `QueueService.allocate` increments a single `DailyCounter` scope per branch and Bangkok day (`queue:<branchId>`), rather than a separate counter per customer type letter (`queue:<branchId>:<letter>`).
   - Customer type letters (`A`, `B`, …) act strictly as prefixes indicating the customer type while the numeric sequence continues across types within the same branch and day (e.g. `A001` → `B002` → `A003`).
2. **Daily Rollover:**
   - The counter still resets to `001` at midnight (`00:00` Asia/Bangkok) for each branch.

## D84 — API documentation pages generated from the code (2026-10-20)

Owner: "แล้วหน้าสำหรับ doc ละครับ list api". Until now the API contract lived in markdown (docs/agents/pos-integration.md) and the code.

1. **`/api/docs`** (+ `/api/docs-json`): every endpoint (Swagger UI / OpenAPI 3, `@nestjs/swagger`), grouped by controller, with the DTO schemas and the JSDoc of the handlers. **ADMIN session required** (401 without a cookie, 403 for other roles; the assets are behind the same gate). "Try it out" works for **GET only** (2026-10-26: reads real data with the session cookie the browser already sends; leave the Authorize boxes empty); POST/PUT/DELETE cannot be fired from this page. Admin → จัดการระบบ → "เอกสาร API" opens it in a new tab.
2. **`/api/pos-docs`** (+ `/api/pos-docs-json`): only the U POS integration (D60), **public** so the U POS team can read it without a login; the endpoints are useless without the bearer key. "Try it out" works once the key is entered. Examples and every status code (400/401/404/409) are documented.
3. Generated from the code (CLI plugin introspects `*dto.ts` and comments), so it follows the code. New endpoints appear by themselves; a response shape is only shown when a handler declares one (`@ApiOkResponse`), as for the POS routes.
4. Not documented there: `/health`, the docs themselves. The docs are served by the API process; no separate site to deploy.

Fix 2026-10-26: the first deploy of D84 showed a blank page at `/api/docs`. The web container's nginx had `location /api/` (plain prefix), and a regex location for static files (`.js`, `.css`, `.png` …) beats a plain prefix, so the Swagger UI's own files under `/api/docs/` were looked up in the SPA's web root and failed. The proxy is now `location ^~ /api/` (needs a redeploy of the **web** app) and a test guards it. Any future API route that serves files under `/api/` depends on this.

## D85 — Staff sign in with a 6-digit SMS code (ThaiBulkSMS), sessions last 12 hours (2026-10-28)

Owner: "จากปกติใช้ password จาก erp เป็น OTP SMS แทน … session อยู่ได้ 12 ชั่วโมง … ขอ Webhook URL สำหรับ otp เพราะ thaibulksms เขาขอมา".

1. **Where the phone comes from.** Neither SES nor warroom held staff phones (SES imported only the branch phone; warroom reads `staff_id` and the name and signs people in by e-mail OTP). The ERP `staff` table has `tel`: of the 92 active iStudio / U-Store staff, 84 have a Thai mobile number, 6 are empty, 2 are in another format, none is shared (probed 2026-10-28, aggregates only; the `sms` field is an on/off flag, not a number). The ERP import now also reads `tel` and stores it in `Staff.phone` (10 digits); a person without a usable number is imported but listed in the run's warnings (OTP cannot reach them until the ERP is fixed). A phone on an ERP account is read-only in SES (409), like the other ERP fields (D54); ADMIN sets it by hand on accounts SES created.
2. **The switch.** OTP login is on as soon as `THAIBULKSMS_API_KEY` and `THAIBULKSMS_API_SECRET` are set (until then the password login works exactly as before, so a deploy cannot lock anybody out). `GET /auth/config` tells the login page which form to show.
3. **Flow.** `POST /auth/otp/request {staffId}` always answers `{ok:true}` (an unknown, inactive or phoneless account just gets no SMS; the SMS is sent after the answer so timing does not tell either). `POST /auth/otp/verify {staffId, code}` starts the session. A code: 6 digits, kept as a hash, valid 5 minutes, single use, 5 wrong tries burn it; per staff member 1 code a minute, 5 an hour, 10 a day; system-wide `OTP_SMS_DAILY_LIMIT` (default 1000 per 24 h). The SMS text is "รหัส OTP เข้าระบบ SES: 123456 (ใช้ได้ 5 นาที) ห้ามบอกผู้อื่น".
4. **Password login in OTP mode.** Refused for accounts synced from the ERP; kept for hand-made accounts (the first ADMIN, test accounts), so there is always a way in. While OTP is on the import no longer reads the plaintext ERP `user password` at all and replaces the stored copy by a marker (`otp:only`) that nothing verifies against; people without an ERP password get an account too. Switching OTP off again makes the next import restore the password copies.
5. **Session.** A login session lasts **12 hours from the login** whatever the activity (no idle timeout any more; the old rule was 8 hours idle); the cookie carries `Max-Age` of 12 hours so closing the browser does not end the shift.
6. **Webhook for ThaiBulkSMS.** `POST|GET|PUT /api/webhooks/thaibulksms/<THAIBULKSMS_WEBHOOK_TOKEN>` (the token is the secret; wrong or unset = 404). ThaiBulkSMS's API v2 document says nothing about the payload, so it is read tolerantly (message id and status under the usual names, from the query or a JSON / form body), stored on the OTP row without anything that looks like a phone number, and shown in Admin → "เข้าสู่ระบบด้วย OTP". The login never depends on it.
7. **Admin view.** Admin → "เข้าสู่ระบบด้วย OTP": configuration status, the webhook URL pattern, a test SMS (one credit) and the latest 50 codes with their SMS status (never a code, never a full number). Staff list: masked phone and an "ไม่มีเบอร์" badge; ADMIN can set / clear the phone of a hand-made account.
8. **Not decided / open.** Which sender name ThaiBulkSMS has registered for SES (`THAIBULKSMS_SENDER`; empty = their default). Whether Cloudflare in front of ses.uficon.com lets ThaiBulkSMS's server reach the webhook (it answered 403 to a plain curl; a WAF skip rule for `/api/webhooks/thaibulksms/*` may be needed). Staff whose ERP `tel` is wrong or empty.

## D86 — Staff list as an Excel file: export everything we store, import to update or add accounts (2026-10-28)

Owner: "จัดการผู้ใช้ (Staff Members) หน้านี้ช่วยทำ export, import … เป็น xlsx ดึง data ที่เรามี และเอามาทุก field เช่นวันที่ update เบอร์โทร รายละเอียดต่างๆที่เราเก็บ".

1. **Where.** Admin → จัดการผู้ใช้: "Export Excel" and "Import Excel", **ADMIN only** (the file holds phone numbers). The browser builds and reads the .xlsx (`write-excel-file`, `read-excel-file`, loaded when a button is pressed); the API only speaks JSON: `GET /staff/export`, `POST /staff/import`.
2. **Export.** One row per account, 21 columns: staffId, name, branch (code and name), roles, active, **phone** (full number) and where it came from, source (ERP / hand-made), ERP staff_id, last ERP sync, **createdAt, updatedAt, lastLoginAt**, live sessions, last OTP request and its SMS status, mustChangePassword, failedAttempts, lockedUntil. Never the password hash. Times are Bangkok time. Sheet 2 "คำอธิบาย" explains every column and how to import. Header row = the English column key; the importable headers are green, the information-only grey.
3. **New columns.** `Staff.createdAt`, `updatedAt` (set by every update from now on) and `lastLoginAt` (set at each sign-in). Accounts that existed before the migration show the migration time in createdAt / updatedAt (their real history was never kept) and an empty lastLoginAt.
4. **Import.** Reads staffId, firstName, lastName, branchCode, roles, active, phone; every other column is ignored. A staffId that exists is **updated**, one that does not is **created** (no password: it signs in by SMS OTP once it has a phone, or after an ADMIN's Reset; `mustChangePassword` false). Empty cell = unchanged; phone `-` = clear; a phone typed as a number without its leading zero is put right. Every row goes through the same rules as the staff form (ERP accounts keep their ERP-owned fields including the phone, D54/D85; the last ADMIN stays; non-ADMIN roles need exactly one branch). The file is **all or nothing**: any error and every dry run roll everything back and return the report (row number, action, changed fields or the message). The page always does the dry run first and shows the preview; only "ยืนยันนำเข้า" writes. At most 2,000 rows (the JSON body limit of the API is now 2 MB for this); deactivating a row signs that person out.
5. **Not in the file.** Passwords (in either direction), branches, and anything about customers. No audit table for staff changes exists; the import writes one log line (who, how many).

Addendum to D85 (2026-10-28): the ERP panel now shows, per run, how many eligible people have a usable mobile number (`มีเบอร์ (OTP)` / `ไม่มีเบอร์`) and lists the people without one (the run's warnings, which the panel did not show before). The staff page shows a banner while ERP accounts have no phone: how many, and the last real ERP import with its result, so it is visible why the numbers are missing (they only arrive when the import runs).

## D87 — Pick extra people from the ERP by hand (2026-10-29)

Owner: "ทำให้เลือกคนเฉพาะได้ไหมครับ เช่นผมเป็น dev อยากเพิ่มเข้า list ของ erp account ด้วย". The daily import (D54) only brings in active staff of the iStudio / U-Store branches whose position has a role, so a developer or a head-office colleague never became an ERP account.

1. **Where.** Admin → ซิงก์ ERP → "เพิ่มพนักงานจาก ERP เป็นรายคน": search the ERP by name or staff_id (`GET /admin/erp-sync/staff-search?q=`, 2 characters at least), pick a person, give them roles (**STAFF / STOCK / CASHIER** only) and an active SES branch. Stored in `ErpExtraStaff` (`PUT|GET /admin/erp-sync/extras`, `DELETE /admin/erp-sync/extras/:erpStaffId`).
2. **What the import does with them.** They skip the branch-scope and position rules and get exactly the roles and branch picked; everything else is as for any ERP account: the ERP is the source of the name, the `tel` (OTP phone) and the active flag (a person who is not "active" in the ERP is not imported, and an existing account is deactivated like any leaver), and in password mode the ERP password is still needed. The account is created by the next import (press "ซิงก์ตอนนี้" or wait for 10:00; a dry run shows the effect). Changing roles or branch is picked up the same way.
3. **Taking someone away** deactivates the account at the next import (nothing is deleted), as for an ERP leaver.
4. **ADMIN and MANAGER cannot be picked** (D54): ADMIN access must not depend on data HR can edit in the ERP, and with SMS OTP (D85) the phone in the ERP `tel` is what opens the account. A developer who needs ADMIN keeps or makes a hand-made account (with a phone, it signs in by OTP too); MANAGER can be added by hand on the staff page after the account exists.
5. **The lookup** asks the ERP for one narrow set of fields (staff_id, status, branch_group, position, first and last name; no password, no phone, no id numbers), at most once a minute (kept in memory), and lists only active people who are not yet an SES account or already picked. A staff_id that appears twice in the ERP is shown but cannot be picked (the import skips duplicates). A hand-made SES account with the same id refuses the pick (409): the import never touches hand-made accounts.

Addendum to D85 (2026-10-29): the login page shows two tabs, "OTP ทาง SMS" and "รหัสผ่าน", instead of a small link; the last choice is remembered in the browser. The password tab is for accounts SES made itself (the first ADMIN, hand-made accounts); an ERP-synced account is refused there by the server. The owner, signing in as the hand-made ADMIN `0001`, was sent a code by the OTP-first page and did not find the link.

## D88 — SES sends each order that reaches the cashier to FileMaker (2026-10-29)

Owner, relaying the FileMaker team: connect SES to FMP so the order SES holds reaches FMP; "ข้อมูลที่ส่งให้ FMP ก็ควรจะข้อมูลเหมือนกับ SES จริงๆ"; the FMP side then writes scripts on what arrives. FMP gave a dedicated Data API account (`ses`), layout `ses` and field `ses_body` of the UFService database on pos.uficon.net, and asked for the token to be released after use.

1. **When.** The moment STOCK sends the goods to the cashier (`send`, state `SENT_TO_CASHIER`). A row of `FmpOutbox` is written **in the same transaction** as the state change (nothing is lost if FileMaker is down); a worker (every 10 s, `FMP_WORKER_INTERVAL_SECONDS`) sends it.
2. **What.** One new record per message in layout `ses`, the order as JSON text in `ses_body`: `source: "SES"`, `event`, `outboxId`, `queuedAt`, `branch {code, name}` and then **exactly the order view the U POS door serves** (`orderView`, one function for both doors): `reference`, `queue` (e.g. "A012"), `state`, `customerPhone`, `staffId`, `confirmedAt`, `items[] {partNo, name, quantity}`, `accessories[]`, `payments[]`, `paymentTypes[]` (D89), `ontop[]`, `points[]`, `burnPoints[]`, `posBillNo`. The test compares the two byte for byte. **Not in it because SES does not have them: prices.** (Serial numbers were not there either; STOCK scans them since D92. The 2 sample records created in FMP on 2026-10-29 invented an `sn` array to show a shape.)
3. **The reference and the queue.** SES already has both for every order: `reference` (SES-YYYYMMDD-NNNNNN, the key, used by `POST /integrations/pos/bills` to report the bill back) and `queue` (letter + number, D70). Nothing has to be created for FMP; the message carries both, and SES keeps FMP's `recordId` on the outbox row.
4. **Delivery.** At-least-once. Per round: one login (`POST /sessions`, Basic header = base64 of `user:password` **without** the trailing `=`, as FMP specified; the standard padded form is tried once if refused), the creates (`POST /layouts/ses/records`), one logout (`DELETE /sessions/<token>`, also after a failure). A failure retries after 1, 2, 5, 10, 20, 30, 60 minutes (8 attempts), then the message is `failed` until an ADMIN presses "ส่งซ้ำ". A token FileMaker dropped mid-round is replaced once. FileMaker should dedupe by `outboxId` (a timeout after a successful create would be sent again).
5. **Script.** `FMP_SCRIPT` (empty = create only): when set the create also carries `script` and `script.param` = `{"source":"SES","reference","event","outboxId"}`; the script result and error are stored; a script error does **not** make SES send the record again (it exists).
6. **Dormant until configured:** `FMP_HOST`, `FMP_DATABASE`, `FMP_USER`, `FMP_PASSWORD` (Sensitive, in Coolify only), optional `FMP_LAYOUT` (default `ses`), `FMP_FIELD` (default `ses_body`), `FMP_SCRIPT`. Without them nothing is queued or sent.
7. **Admin.** Admin → "ส่งไป FileMaker": status, counts, the latest 50 messages with recordId and error, "ส่งซ้ำ" for failed ones, and a box to send an existing order again by `reference` (event `RESEND`, e.g. for the FMP team to test with a real order). Never shows credentials (D90 adds the log, where bodies are kept with phones and the token masked).
8. **Not decided / open.** Only the first event (order at the cashier) is sent; an order cancelled or sent back to stock afterwards is **not** yet reported to FMP (event types `CANCELLED` / `RETURNED_TO_STOCK` would be the next ones). SNs (STOCK scanning them at pick time). Whether FMP wants the order again when the same session is sent twice (after a cashier reject): today each send is a new record with the same `reference`.

## D89 — Each payment method is filed under an FMP payment type; the push sends `paymentTypes` (2026-10-30)

The FileMaker team (Thai side) lists payment **types** — เงินสด, โอนเงิน, บัตรเครดิต, บัตรเงินผ่อน, ใช้มัดจำ, Trade In, U-Joy, Partner Mall — while SES stores the **method** staff picked (`Cash`, `Transfer`, `PayNext`, …, D66), which is finer and ADMIN-extendable. Owner, after seeing the FMP sample record: send the type as well, so FMP keeps no mapping table of its own.

1. **Data.** `PaymentMethod.fmpType` (nullable, additive migration `202610300001`): one of the nine types above plus `อื่นๆ` (`FMP_PAYMENT_TYPES` in `payments.service.ts`; the web list `fmpPaymentTypes` in `constants/options.ts` is the same, a test keeps them in step). The migration pre-fills four: `Cash`→เงินสด, `Transfer`→โอนเงิน, `Full Credit Card`→บัตรเครดิต, `0% Credit Card`→บัตรเงินผ่อน. **Those four are SES's reading of the FMP list, not yet confirmed by the FMP team**; every other method (SPayLater, TrueMoney, PayNext, UFund, Ulite, Thisshop, Kashjoy, and anything ADMIN added) stays unset until the business says which type it is.
2. **Admin.** Admin → ช่องทางชำระเงิน: a "ประเภทใน FileMaker" selector per method (`PUT /payment-methods/:id/fmp-type {fmpType}`, ADMIN; `null` clears) and an optional one when adding (`POST /payment-methods {name, fmpType?}`). The name still never changes; the type may.
3. **What is sent.** `orderView` (the one description of an order, so the U POS door and the FileMaker push both) gains `paymentTypes[]`: the types of the order's payments, **each once**, in the order picked; a method with no type, or a name SES no longer lists, is `อื่นๆ`. `payments[]` is unchanged (the method names as picked). Types are looked up by name without regard to case, once per door call (`loadPaymentTypes`).
4. **Not done.** "U-Joy" is both a payment type for FMP and, in SES, a points name (`UJOY` in `points[]` / `burnPoints[]`); SES does **not** turn points into a payment type. If the business wants it, ADMIN adds a payment method (e.g. `U-Joy`) and files it under "U-Joy". Same for ใช้มัดจำ / Trade In / Partner Mall: SES had no such methods; ADMIN adds them. SES still stores no amounts per method (D58), so FMP learns which types were used, not how much each.

## D90 — An admin log of everything between SES and FileMaker, and a callback door for FileMaker's reports (2026-10-30)

Owner: "ทำ logs ไว้สำหรับ admin … dev จะได้ดูว่าส่งไปเส้นไหน ทำอะไร fmp ส่งกลับมาว่าอะไร; ทำ webhook ให้ fmp ส่งกลับมาด้วย เช่น ส่งค่าว่าทำรายการสำเร็จ … แล้วเดี๋ยวรอดูเขาส่งเวลามาไหม". Until now the admin page showed one status per message and "never bodies" (D88); a developer could not tell what SES sent, to which URL, what FileMaker answered, or whether FileMaker did anything with the record.

1. **The log** (`FmpLog`, additive migration `202610300002`; Admin → ส่งไป FileMaker → "บันทึกการสื่อสาร"). One row for: every Data API call SES makes (`OUT`: login — including the first, refused, form of the Basic header —, create, logout) with method, path (no host; the token that ends a logout path is `[token]`), HTTP status, FileMaker's code and message, duration, what was sent and what came back; every report FileMaker sends (`IN`); and SES's own steps (`SES`: queued, retry / resend with the ADMIN's staff id, "will retry in N minutes", "gave up"). The calls of one worker round share a `batchId`. Filters: reference (part of it), direction, only problems; paging; a row opens to show the bodies (`GET /admin/fmp/logs`, `/logs/:id`, ADMIN only).
2. **What is never stored.** The password and the Authorization header (never logged), the Data API token (masked in responses and paths), and customer phone numbers: any value under a phone-like key (`phone`, `tel`, `mobile`, `msisdn`) is masked to its last four digits — in the order SES sent and in whatever FileMaker reports. Bodies are cut at 8,000 characters. Rows older than **90 days** are cleared by the worker (at most every 6 hours). A log row that cannot be written is only a warning: it never stops an order, a send or a report.
3. **The callback door.** `POST /api/integrations/fmp/callback`, server to server, `Authorization: Bearer <FMP_CALLBACK_KEY>` (same shape as the U POS door, D60: key of 32 characters at least, constant-time compare, **404 with the reason while the key is unset**, 401 for a wrong one; a refused caller leaves no log row, so nobody can fill the log). Body: `outboxId` (what SES put in the record; unique per message) **or** `reference` (its latest message); `status` ("success" / "error" — case does not matter; a boolean works; anything else is kept as `reported`; a number is **never** read as a result, FileMaker's 0 means "no error"); optional `message`; optional `time`. Everything else FileMaker adds is kept in the log. The answer echoes what SES understood (`status`, `time`, `timeReceived`) so the FileMaker developer can see their report was read as intended.
4. **The time.** Read when it is ISO 8601 with an offset or `Z`, the same without an offset or as `YYYY-MM-DD HH:mm:ss` (**read as Bangkok time**), or epoch seconds / milliseconds. FileMaker's own `MM/DD/YYYY` text is **not guessed** (day and month are ambiguous): the text stays visible, with "อ่านเวลาไม่ได้". The page says plainly whether FileMaker sent a time: "เวลาจาก FMP …", "FMP ส่งเวลา "…" (อ่านไม่ได้)" or "FMP ไม่ได้ส่งเวลา". The owner is waiting to see whether FileMaker sends one; nothing depends on it.
5. **What a report does.** It **only records**: `ackStatus`, `ackMessage`, `ackAt`, `ackTimeText`, `ackReceivedAt` on the `FmpOutbox` row (shown in the admin table) and a log row. It does **not** change the order, move it to another step or set a bill number (the bill still comes back through `POST /integrations/pos/bills`, D60). It may arrive before SES has marked the message `sent` (FileMaker's script can run on the create); it is accepted whatever the message's status. Repeating a report is fine: the latest is shown, every one is logged; sending the message again afterwards does not erase it.
6. **Not decided.** Whether a report of `error` should alert someone or put the order back for retry; whether FileMaker's bill number should be taken from a report instead of the U POS door; a public contract page for FileMaker (the contract is `docs/agents/fmp-outbound.md`; the route is also in the ADMIN API docs, `/api/docs`).

## D91 — The FileMaker script is called with the reference alone (2026-10-30)

KoB (FileMaker team), relayed by the owner: the script is named `ses`, "parameter เป็น ses id (reference ทางฝั่งเอ็ม)". D88 item 5 sent a JSON text (`{"source","reference","event","outboxId"}`) as `script.param`; a script that reads its parameter as the order's id would look up the whole JSON text.

1. **Changed.** When `FMP_SCRIPT` is set, the create carries `script` = its name and `script.param` = the order's **`reference`** (`SES-YYYYMMDD-NNNNNN`) as plain text, nothing else. `event` and `outboxId` are in the record itself (`ses_body`), as before. Replaces D88 item 5's parameter; the rest of item 5 stands (the script result and error are stored; a script error does not make SES send the record again).
2. **Owner to set** `FMP_SCRIPT=ses` in Coolify (api app) and restart. Not set yet = records are created and no script runs.
3. **Two records can share a reference** (the first send and a `RESEND`): a script that finds the record by reference should take the latest, or read `outboxId` from `ses_body` if it needs exactly one.
4. **(Resolved by D92: STOCK scans them.) Open, blocks the bill script: serial numbers.** KoB's script "opens the bill" and was written from the sample record that carried `sn` per item. SES has no SN (stock is by part number; D88 item 2): the records SES sends have no `sn`, so that script cannot open a bill from them. Options for the owner and FileMaker to choose between: (a) the FileMaker script opens the bill without SN and the cashier scans the SN in FileMaker (no SES change); (b) the cashier scans SN into SES at the scan step (step 2 only stamps `cashier_scan_at` today) and SES sends a second event with `items[].sn` then; (c) STOCK enters SN at pick time. Nothing is built; the choice changes when the bill can be opened (at once, after the scan, or when stock sends).

## D92 — STOCK scans the serial number of every unit when it sends the goods; the FileMaker message carries them (2026-11-02)

KoB (FileMaker team) finished the script `ses` (called by the Data API with the reference as its parameter; it creates a held bill in `pos_front_sale_tmp` with one line per serial number and fills the bill from FileMaker's own stock) and asked the owner which way SES sends: with `sn` as the script was written, or without (then the script is rewritten). Owner asked whether ERP / warroom can supply `sn`, `upc`, `sku`. Chosen among three (owner, 2026-11-02): **STOCK scans the serial numbers when it presses "send"** — over the cashier scanning at step 2 (bill opens later, script must accept another state) and over sending no SN (script rewritten, cashier scans in FileMaker).

1. **Capture.** Step `send` (STOCK) takes `serials: [{itemId, sn: [...]}]`: for **every main product exactly `quantity` serial numbers**, each printable ASCII without spaces (1–64), none twice in the order (any case). Trimmed (a scanner's line break), kept in the order scanned (`SessionItemSerial`, additive migration `202610310002`). Missing, wrong count, an unknown item, a bad character or a duplicate → 400 and the goods stay at stock; nothing is saved. An order with no main product (accessories only) has nothing to scan. The stock page shows one box per unit under the product, a scanner's Enter moves to the next box, the send button wakes up when all are valid; the cashier's order summary shows them.
2. **One unit, one order.** A serial that is in another order that is **still open** (not cancelled, not completed) is refused (409, names that order's queue). Once that order is cancelled or sold the serial is free again (returns and resales are real). Two scans at the very same moment can both pass; FileMaker's script refuses the second bill (`SN_ALREADY_SOLD_OR_HELD`). When the cashier **sends the order back to stock** (F13) the serials are cleared (the units went back to the shelf); STOCK scans again at the next send.
3. **Message.** `items[]` is now `{partNo, upc, name, quantity, sn[]}` for **both** doors (the U POS door and the FileMaker message share `orderView`; `upc` is the warroom barcode, null when unknown). The FileMaker message also carries what the script checks first: `version: 1` (it refuses any other), `test: false`, `createdAt` = the moment the message was made, **Thai local time with its offset** (`2026-11-02T14:40:12+07:00`; the script reads the digits as written). Orders sent before this change have no serials (a resend of one gives `sn: []`, which the script refuses).
4. **Why SES does not pick the serial itself from ERP / warroom.** Warroom keeps one row per serial (`mart.stock_current`: `product_sn`, status, branch, part number, UPC; documented in `erp-integration.md`, not checked against the live database for this decision) but is loaded 5 times a day (up to 12.5 h old), and SES cannot know _which_ unit is on the shelf in the customer's hands. A serial chosen by the system could be one already sold, or another physical unit than the one handed over: a bill with the wrong serial makes the stock wrong. The ERP _is_ FileMaker (warroom copies it), and the script already checks every serial live against it: in stock, `ready`, this branch, the same part number, has a price, not sold or held. So the people scan, FileMaker verifies. Not built, possible later: SES warns (not blocks) when a scanned serial is not `ready` for that branch in warroom.
5. **Notes for the FileMaker team** (from reading the script; they are theirs to settle, written in `fmp-outbound.md`): the script refuses any order with accessories (`ACCESSORIES_NOT_SUPPORTED`; most SES orders have some); it maps `payments` by English words (Cash, Credit Card, Installment…), while SES sends its own method names — `paymentTypes` (D89) is the field meant for this; the customer must already exist in FileMaker by phone (`WRONG_PHONE`); `state` must be `SENT_TO_CASHIER` (a resend after the cashier moved on is refused); it finds its record by `ses_id` and needs exactly one (a "send again" makes a second record with the same reference → `NOT_FOUND`); `staffId` is read as a number.
6. **Not decided.** If the barcode on an Apple box adds a prefix to the serial (Apple's serial barcode often starts with `S`), the stock team must scan so that FileMaker's serial is what SES holds; SES stores what it is given. A damaged unit the cashier removes afterwards (D75) is not told to FileMaker.

## D93 — ADMIN can look at what warroom holds per serial number (2026-11-02)

Owner, asking whether warroom could supply the serial numbers the FileMaker script needs (D92): "ลองดูเองก่อนเลย" — look at a sample and compare it with FileMaker. Warroom's Postgres is reachable only from inside the Coolify network (its host name is internal), so a person's machine cannot query it; SES's API already can (`WARROOM_DATABASE_URL`, read-only role).

1. **What.** `GET /api/admin/warroom-sync/serials?branch=<branch code>&part=<part number>[&take=10]` (ADMIN only; also in `/api/docs`, a GET can be tried there or typed in the address bar while signed in). It reads `mart.stock_current` (the per-serial view, documented in `erp-integration.md`) in the same way as the sync: `BEGIN READ ONLY`, 20 s timeout, parameterised; at most **20 rows** (default 10), a **fixed list of columns** (`product_sn, status, status_sub, stock_type, branch_code, branch_name, product_model, product_upc, product_name, qty, transfer_date, age_in_branch`; never a price, cost or supplier), the part compared without regard to case. The answer has the view's **column list** (so a different name shows up as such), the columns that are missing, `snapshotAt` and `ageMinutes` (from `mart.stock_mv`), the count by status and the first rows ordered by status then serial. No free SQL; nothing in a workflow uses it.
2. **Why only a lookup.** D92 item 4 stands: SES does not pick serials from warroom (up to 12.5 h old, cannot know which unit is handed over). This is to compare formats (case, an `S` prefix on Apple's serial barcode), statuses and age with FileMaker before deciding on a _warning_ when a scanned serial is not `ready` for that branch in warroom.
3. **First answer from the live view (owner, 2026-11-02).** `mart.stock_current` has 25 columns: `stock_type, snapshot_at, no_inv, product_sn, product_upc, product_name, product_model, product_cat, product_subcat, product_subsubcat, qty, cost_before_vat, price_sell, age_in_stock, age_in_branch, status, status_sub, branch_code, branch_name, po_id, supplier_name, zone, transfer_id, transfer_date, branch_from_id`; `snapshotAt` 08:17Z (15:17 Bangkok, the 15:15 slot) was 167 minutes old at the time; branch `IS-TM` with part `MK2H4ZP/A` matched **no** serial (total 0). The first version guessed `date_transfer` (the real name is `transfer_date`). Since then an empty answer also returns `hints`: how many serials the branch code holds at all, the branches that hold that part, and the branches whose code or name looks like the one typed.
4. **Second answer (owner, 2026-11-02):** `hints` came back empty: the branch code `IS-TM` holds **no** serial in `mart.stock_current`, no branch code or name there looks like it, and the part `MK2H4ZP/A` is in no branch. So either those two (the branch SES and FileMaker call `IS-TM`, and the part of the test order) are not in the per-serial view, or it spells them differently. To see which, `?list=branches` (every branch code with its count in `stock_current` **and** its quantity in `stock_mv`, the view the SES stock sync reads) and `?list=parts&branch=<code>` (the same for the parts of one branch) were added: counts only, ≤ 60 rows. The owner also considered reading FileMaker's OData instead; **not recommended per scan or per order** (the ERP is the shops' own server and fragile, `erp-integration.md`; SES must not call it per user action), and unnecessary because the `ses` script already checks every serial live inside FileMaker. A one-off narrow OData read for a comparison needs the owner's say-so and a health check first.
5. **Not decided.** That warning (not built); keeping or removing this route afterwards.

## D94 — Only ERP branch codes: the hand-made branches were removed, and the branch form warns about a non-ERP code (2026-11-03)

While testing the FileMaker script (D91/D92) the order B001 was in a hand-made branch `IS-TM`. A read of the ERP (`branch`, 45 rows, 2026-11-03 00:05) showed **no** `IS-TM`: Terminal 21 Asok is `ISTA` (branch_id 9). The script finds the branch by `branch_code`, warroom keys stock and serials by it (D93 found nothing under `IS-TM`), and the SES warroom sync matches `Branch.code` to it, so every hand-made code (`IS-FI`, `IS-TM`, `US-PSU` …, made before the ERP's format was known) silently broke all three. Owner (grilling session, 2026-11-03): remove every branch that is not from the ERP, keep `HO`; the data on them is test data; move their staff to the ERP branch first.

1. **Done on production, 2026-11-03 00:48 Bangkok,** in one transaction run by the agent at the owner's request, against `service_efficiency` on the Coolify MySQL (`mysql-uat`) with the API's own credential over Tailscale (read from Coolify's API, never printed or stored). Every count was checked against a read-only dry run first and again inside the transaction; any mismatch rolled everything back (two runs were rolled back by over-strict checks of the script itself, verified unchanged before the third). **No backup was taken, by the owner's explicit choice** (all affected data was test data). Result: 12 branches deleted (`IS-FI IS-KBI IS-KKC IS-TM IS-TMK US-PSU US-SRU US-SWU US-SWUOK US-UBRU US-WU US-WUH`, with their 11,040 zero-stock inventory rows), staff moved without other change (`1101–1104` → `ISFI`, `1000` → `ISTA`, `1105` → `USPSU`; they stay hand-made accounts), the 6 orders of those branches deleted (all the orders SES had, all tests, B001 included) and their 3 queue counters. Kept: the 16 ERP branches and `HO`; the 2 FileMaker outbox rows of B001 (they now name an order that no longer exists; they age out); FileMaker's own test records (theirs to delete).
2. **Branch form.** Admin → จัดการผู้ใช้ → Branch: for a branch that is not from the ERP, a code the ERP does not know shows a warning (FileMaker will answer `WRONG_BRANCH`, no stock or serials from warroom, with real codes as examples), and a code that repeats an ERP branch's code says to use that branch. A warning only: a hand-made branch can still be made (owner: future hand-made branches are not part of this). `branchCodeWarning` in `apps/web/src/utils/branchCode.ts`.
3. **Not done.** No branch delete in the product (this was a one-off); hand-made staff whose id equals an ERP staff id (for example `1000`) still keep the ERP import from creating that person (D87, unchanged).

## D95 — Serial numbers reach FileMaker complete: one record per order, the script's answer shown, capitals (2026-11-03)

Owner: "ตรวจสอบ แล้วทำให้ product_sn ส่งให้ fmp แบบสมบูรณ์". A read of FileMaker's `ses` inbox (OData, 2026-11-03 01:10) showed 4 records: the FMP team's 2 samples and SES's 2 (B001 and one more), both from before D92 (no `sn`, branch `IS-TM`), and `ses_status` empty on all: **the script never ran**, because `FMP_SCRIPT` is not set on the SES api in Coolify. Reading the script against what SES does left four gaps.

1. **One record per order.** The script finds its record by `ses_id` (= reference) and refuses anything but exactly one (`NOT_FOUND`). SES created a new record for every message, so a second send of an order (after a cashier reject and a new scan, D92, or an ADMIN's "ส่งซ้ำ") could never be processed. Now the first message of an order creates the record and every later one **updates** it (Data API `PATCH …/records/<recordId>`, the id kept on the outbox row) with the new body and runs the script again; if FileMaker no longer has the record (code 101) it is created anew (logged as `record-gone`). This replaces D88 item 4's "each send is a new record"; `outboxId` in the body still names the message.
2. **The script's answer is read.** Its result is JSON `{ok, code, sesID, saleID, lines, message}`; SES stores it as the order's FMP report (`ackStatus` success / error, `ackMessage` e.g. `CREATED saleID S-77 (3 รายการ)` or `SN_NOT_FOUND: SN … not found in stock`) and logs it (`IN`, kind `script`), so the admin page shows whether FileMaker took the serial numbers. The message stays `sent` either way (the record exists; sending again would change nothing). `ALREADY_DONE` on an **update** is shown as an error: the bill was opened from an earlier send, so the serials just sent were not used and the held bill must be dealt with in FileMaker first.
3. **Capitals.** Serial numbers are stored and sent in capitals (FileMaker's are: Apple serials and IMEIs; every one of ~30 seen on 2026-11-03), so a typed lower-case one cannot miss.
4. **What to scan.** The stock page says to scan the serial barcode on the box (Mac/iPad: starts with `S`, as FileMaker keeps it; iPhone: the IMEI).
5. **Switched on.** At the owner's go, `FMP_SCRIPT=ses` was set on the SES api in Coolify and the api restarted (2026-11-03 01:55 Bangkok; boot log: "FileMaker push on"): from now on every send runs the script, which opens a held bill in the shops' live FileMaker. To switch it off: remove the variable and restart. **Still the owner's / FileMaker's:** what FileMaker does with a held bill when an order comes back after a cashier reject (`ALREADY_DONE`); the script's other refusals (accessories, payment words, unknown customer phone, state on a resend: `fmp-outbound.md`).

## D96 — A retry never makes a second FileMaker record; script runs may take 60 s; a Thai guide for the FMP team (2026-11-03)

1. **Why.** The `ses` script looks every serial number up in `ProductStore_detail` (about 1.85 million rows); SES waited 15 s for any Data API call. A create whose script ran longer would time out in SES, be retried, and (no record id known) create a **second** record of the same order, which the script then refuses (`NOT_FOUND`).
2. **What.** A create or update that runs the script waits up to **60 s** (login, logout and finds keep 15 s). A message that is being tried again (attempt > 1) and whose order has no known FileMaker record first **looks the order up** (`_find` on `ses_id` = reference, the newest record if several) and updates it instead of creating; logged as `find`.
3. **Guide.** `docs/agents/fmp-team-th.md`, in Thai, for the FileMaker team: why SES sends orders, the connection, every field, a step-by-step check of their `ses` / `ses_fail` scripts against what SES sends (usable as is for orders without accessories, with a payment, for a known customer), what they should change and in which order (accessories, `paymentTypes` mapping, new customers, no payment, the held bill after a cashier reject, picking the newest record, `staffId`, an index on `product_sn`), and how FileMaker reports the bill back (`POST /api/integrations/pos/bills` with the POS key moves the order to BILL_OPENED; the D90 callback only records).

## D97 — Accessories are added by the shop in FileMaker; the FileMaker message carries them as a note only (2026-11-03)

Owner: "อุปกรณ์เสริมไม่ต้องห่วง ให้หน้าร้านเพิ่มกันเอาเอง … ข้ามฝั่ง SES ไป". The FileMaker `ses` script refuses any order whose `accessories` is not empty (`ACCESSORIES_NOT_SUPPORTED`), and most orders have some; SES accessories are free names without SKU or serial, so they cannot become bill lines anyway.

1. **What.** In the FileMaker message `accessories` is always `[]`; the accessories the customer picked are listed under `accessoriesForCashier` (`[{name, quantity}]`), for information only. The cashier adds them to the bill in FileMaker. The script needs no change.
2. **Unchanged.** Picking accessories in SES (staff), finding them (stock), the receipt, the summary, and the U POS door (`GET /integrations/pos/orders` still lists `accessories`). This is the one place where the FileMaker message and the U POS view differ on purpose (D88 had them identical).

## D98 — SES edits the FileMaker `ses` script to match what SES sends; a ready-made `ses_report_bill` (2026-11-03)

Owner: "เขาให้ไฟล์ ses.rtf มาให้เราแก้ไขได้ … แก้ไขให้ตรงกับที่เราเป็นทั้งหมดล่าสุดไปเลย". The FMP team's export (`ses.rtf`, `ses_fail.rtf`) is kept in `docs/agents/fmp-scripts/` with v2 next to it; every change is marked `[SES v2]` and listed (in Thai) in `fmp-scripts/README.md`. The export cannot be pasted back into FileMaker: the FMP team applies the steps by hand; the three lines FileMaker truncated in the export (`$createdAt`, the `$snRow` SQL, the old `Substitute`) are either untouched or replaced whole.

1. **`ses` v2:** reads `paymentTypes` (Thai types → the PayBy labels the script already used), a missing customer (`ALLOW_UNKNOWN_CUSTOMER`) or payment (`ALLOW_NO_PAYMENT`) no longer refuses the order but opens the held bill and warns (both switches default 1; 0 = the old refusal), the accessories check is gone (D97), several records of one `ses_id` use the newest, a `staffId` FileMaker does not know is left empty, and the result adds `message` (the warnings in Thai, shown by SES) and `warnings`. **`ses_fail` v2:** acts on the current record when there is at least one.
2. **`ses_report_bill` (new):** called by FileMaker when it issues the bill of a held bill that came from SES; posts `{reference, billNo, openedAt}` to `/api/integrations/pos/bills` with the POS key (kept in a restricted FileMaker field, never in the script) and a non-curl User-Agent: Cloudflare in front of ses.uficon.com answered 403 to curl's default user-agent and 401 (reached the API) to any other, tested 2026-11-03.
3. **Still FileMaker's:** the PayBy labels of Trade In / U-Joy / Partner Mall / อื่นๆ, the two switches, what to do with a held bill when the cashier sends the order back (`ALREADY_DONE`), an index on `product_sn`, where to call `ses_report_bill`. Nothing here is verified inside FileMaker.

## D99 — A double click or a retry applies a session action once; the loser gets 409 (2026-11-03)

H-01 (S1): every session action read the session, checked its state, then wrote in a transaction without checking again, so two quick clicks (or a retry) on "found" took the units off the shelf twice, a double cancel or cashier "send back" gave them back twice, and events and timestamps were doubled. Answers OQ-06 (the HTTP contract of a duplicate).

1. **What.** Each state-changing action (step `advanceStep`, `confirmPurchase`, `recordOutOfStock`, `cancelSession`, `cashierReject`, `cashierRemoveDamaged`, `acknowledgeStockCancel`, `reportStockMissing`, `resolveStockReview`) first claims the session row in its transaction: `SELECT id … WHERE id = ? AND <the method's own precondition> FOR UPDATE`. The second request waits for the lock, reads the committed row, finds the precondition false and gets **409** "รายการนี้ถูกดำเนินการไปแล้ว (อาจกดซ้ำ) กรุณารีเฟรชหน้า". A click that arrives after the first has finished still gets the old 400 from the plain read. Removing damaged items also re-counts the items inside the lock.
2. **Proof.** `tests/double-click.test.mjs` fires each action twice at once: before the fix "found", "cancel" and "cashier reject" double-applied on every run (3/3); after it, stock moves once and there is one event.

## D100 — Every order shows its FileMaker side to the shop (2026-11-03)

Until now what FileMaker did with an order (delivered or not, the `ses` script's answer, D95) was visible only on the ADMIN page; a cashier could not tell that FileMaker had refused a serial number, and stock found out only when the bill did not appear.

1. **What.** `GET /sessions` and `GET /sessions/:id` carry `fmp`: the order's latest message to FileMaker (`status` pending / sending / sent / failed, `attempts`, the delivery `error`) and FileMaker's answer (`ackStatus` success / error / reported, `ackMessage`), or `null` when nothing was sent. Never the message body (it carries the customer's phone).
2. **Where.** One line "FileMaker:" in the order summary (staff, stock, cashier) and, on the cashier's order, a banner above the steps; red when FileMaker refused or the delivery failed. A serial-number refusal (`SN_…`) says what to do: send the order back to stock to scan again (the next send updates the same FileMaker record and runs the script again, D95).

## D101 — Every step's time is the real one: STOCK scans at the shelf, FOUND records itself, the POS closes the sale (2026-11-04)

Owner, on the readiness review (fewest taps and fewest mistakes for staff, stock and cashier): "stock_found_at จะเท่ากับเวลาที่ส่ง เอาตามความจริงที่ควรเก็บ ไม่ใช่แล้วทำให้เวลาคลาดเคลื่อน". Removing the "found" tap by recording FOUND when STOCK presses "send" would have made `stock_found_at` the hand-over time. Instead every time comes from the moment the thing really happened, and no time is ever made up.

1. **Start.** STOCK_REQUESTED cards in the stock queue carry a **"เริ่มหา"** button (renamed "รับงาน" by D102): one tap when STOCK walks to the shelf (`stock_started_at`). Opening a card to look still starts nothing (the reason it is a button and not "open = start").
2. **Scan at the shelf.** While SEARCHING (and still while FOUND, until the goods leave stock) STOCK scans the serial of each unit as it picks it: `POST /sessions/:id/serials {itemId, sn}` saves one at once with the server time (STOCK/ADMIN only; trimmed, capitals, printable ASCII 1–64; refused: a repeat in the order or more than the quantity 400, a unit in another open order 409). A wrong scan is taken back: `DELETE /sessions/:id/serials/:serialId`. The screen shows one box per product while units are left; a fast scanner never types into a box still waiting for the server (the box clears at Enter and the scans are saved in order behind it).
3. **FOUND records itself.** The moment the last unit is scanned (or the last accessory ticked) the stock screen records FOUND, so `stock_found_at` is the time the last thing was found. The "found" button stays for a retry and for an order that comes back complete (the customer accepted what was found, an item change).
4. **Send.** "ส่งสินค้าไปที่แคชเชียร์" is pressed at the hand-over, separately (`SENT_TO_CASHIER`, and the FileMaker message, D88/D92). `send` without `serials` uses the saved ones and needs them complete (400 "สแกน Serial Number แล้ว n จาก q เครื่อง"); a full list is still accepted (it replaces the saved ones, D92).
5. **Missing.** A main product counts as found only when all its units are scanned; "แจ้งสินค้าไม่ครบ/หมด" reports the others (unchanged flow, D73).
6. **Swapped product.** Changing a product (staff or cashier) drops the serials scanned for the old one (they belong to another SKU); the other products keep theirs. Before, they stayed on the item and a send would have used them.
7. **Cashier.** The bill time comes from FileMaker (`ses_report_bill`, D98). New: `POST /integrations/pos/bills` takes an optional `completedAt` = the moment the customer paid, and moves a `BILL_OPENED` order to `COMPLETED` at that time (event by `U-POS`); plausibility as `openedAt`, and not before the bill. `ses_report_bill` v2 sends it with `"paid": 1`; one call with both times when FileMaker opens and pays in one go. The cashier's "รับสินค้า", "สแกน" (`cashier_scan_at`), "เปิดบิล" and "ปิดการขาย" buttons stay: FileMaker has not applied the scripts yet, and a button press is a real time too.
8. **Not changed.** ACCEPT_PARTIAL (the customer takes what stock found, D73) still stamps `stock_found_at` at the staff's decision, not at stock's report; whether to move it to the report time is the owner's call.

## D102 — STOCK can record "found" without scanning; the serials are still complete before "send"; the start button is "รับงาน" (2026-11-05)

Owner, after trying D101 on the stock screen: "สามารถกดรับได้โดยที่ไม่ต้องแสกนด้วย … ปุ่มที่เขียนว่า เริ่มหา เปลี่ยนเป็น รับงาน". With D101 a main product counted as found only once all its units were scanned, so a shop without a scanner at the shelf could not record FOUND.

1. **Found without scanning.** While SEARCHING each main product has a **"พบแล้ว"** tick next to its scan box. A product counts as found when all its units are scanned **or** it is ticked; FOUND is still recorded by itself the moment everything (products and accessories) is found (D101), so `stock_found_at` stays the real moment. "แจ้งสินค้าไม่ครบ/หมด" reports the products neither scanned nor ticked. When the cashier sends an order back or swaps a product, the products that were not at fault come back ticked (the D78/D82 pre-selection).
2. **Serials before send (unchanged).** "ส่งสินค้าไปที่แคชเชียร์" stays disabled, and the server refuses `send`, until every unit has a serial (FileMaker opens the bill from them, D92); the FOUND panel says so and keeps the scan boxes. Read as: scanning may move from the shelf to the hand-over, not disappear. Making serials optional at send would leave FileMaker's `ses` script refusing those orders, so it is not done without the owner saying so.
3. **"รับงาน".** The start button (queue card and order) is renamed "รับงาน"; it still records `stock_started_at`.

## D103 — A unit in the shop that FileMaker does not have here yet is sold anyway: "send with serials missing", the cashier scans it in (2026-11-05)

B001 (ISTA): FileMaker answered `SN_WRONG_BRANCH: SN … is in branch 16, not ISTA (9)`. The unit had come from The Mall Ngamwongwan (ISTM) and was on the shelf, but the transfer was not received in FileMaker yet, so the `ses` script refused the whole order and the shop could not sell. SES keeps no stock by serial (FileMaker is the only truth). Owner chose option A of two (B, a live serial check against FileMaker at the shelf, may follow): "หากไม่มี SN จริงๆ ก็สามารถส่งไป FMP ได้ เป็นเหมือนให้กดหรือแสกนเข้าทีหลัง".

1. **SES: send with serials missing.** In the FOUND panel, when serials are missing, STOCK has a second button "ส่งโดย SN ยังไม่ครบ (n เครื่อง)" with an inline confirm that says when to use it (the unit is here; the scan fails or FileMaker is behind) and what happens. The step is `{action:'send', serialsLater:true}` (only with the saved serials; 400 with a list or on another step); the event keeps `{serialsMissing: n}`. "send" without it still refuses an incomplete set (D101).
2. **The message.** `items[].snMissing` (both doors, `orderView`) = units without a serial. `version` stays 1: the old scripts refuse such an order with `SN_COUNT_MISMATCH` (shown as now), complete orders are unchanged.
3. **FileMaker script `ses` v3** (`docs/agents/fmp-scripts/ses_v3.txt`, written by SES for the FMP team, as D98): `$ALLOW_SN_LATER = 1` opens a line **without a serial** (price and names from the model in `ProductStore`) for every missing unit and for every serial FileMaker does not have here yet (`SN_NOT_FOUND`, `SN_WRONG_BRANCH`, `SN_NOT_READY_FOR_SALE`), instead of refusing the order; a wrong model, a sold / held serial or a repeat is still refused (a wrong pick). Its answer is `CREATED_SN_LATER` with `snPending` and the reasons.
4. **Shown.** The order summary (staff, stock, cashier) says "รอสแกน SN ใน FileMaker n เครื่อง" per product; `CREATED_SN_LATER` is a yellow FileMaker line ("scan the serial in FileMaker at the till; a transferred unit: receive the transfer first"). A refusal for a serial FileMaker does not have here yet now hints both ways out: receive the transfer in FileMaker then ADMIN "ส่งซ้ำ" (the script runs again after an error), or send back to stock if it was a wrong pick.
5. **Not decided / not verified.** Whether FileMaker's till lets the cashier scan a serial into a held line that has none (asked in the Thai guide §5.1); the `ProductStore` column names in the v3 SQL (taken from the visible part of `$snRow`, whose export is truncated); nothing runs inside FileMaker until the FMP team applies v3. FileMaker's own stock still needs the transfer received before the sale is closed.
6. **Update, same day (FMP team's answer).** The serial on a bill line is a back-office field the cashier cannot fill, so a line without one would be stuck. Script v3.1: such a unit is **left out of the held bill** (no line is written; the `$partRow` lookup is gone) and the cashier scans it in at the till as an ordinary sale; when every unit is left out the held bill is still opened (customer, payments, queue) with no product line. The answer is still `CREATED_SN_LATER` with `snPending` (now "units left out"). SES says "ไม่อยู่ในบิลพัก: แคชเชียร์สแกนขายเพิ่มใน FileMaker n เครื่อง" and the yellow line tells the cashier to scan the missing units in. The FMP team confirmed the `ProductStore` field names (no longer used).

## D104 — The stock screen checks each scanned serial against the stock data, without loading FileMaker (2026-11-05)

Owner, after B001 (D103): "ต่อตรงกับ FMP ได้ไหม"; on the warroom lookup: "ทำเส้นเพื่อเชื่อมกับ odata เองได้เลยไหม … ทำไว้เผื่อก็ดี เพื่อทำงานแบบ seamless"; then: "ผมต้องการแค่ดึง sn ตัวเดียวจากที่เขาแสกน … ไม่กระทบกับ FMP, WarRoom มากนัก". FileMaker's `ses` script checks the serial only when the order reaches the cashier, so STOCK learnt about a wrong or not-yet-received unit too late.

1. **What.** `GET /api/stock/serial-check?sn=…[&part=…]` (STOCK, CASHIER, ADMIN): one serial, and the verdict `here` (ready in this branch), `not-ready` (with the status, e.g. transfer), `other-branch` (with the branch: e.g. a transfer not received), `other-model` (a wrong pick) or `not-in-stock`, with the source and how old its picture is.
2. **Source.** `SERIAL_CHECK=warroom` (default): warroom's `mart.stock_current`, current stock only (~88k rows), one read-only query of at most 2 s; nothing reaches FileMaker; up to ~3 h behind (12.5 h overnight), so the screen says so. `SERIAL_CHECK=fmp`: FileMaker live over the ERP OData, one serial and four columns, **only after the FMP team indexes `ProductStore_detail::product_sn`** (measured 2026-11-05: without the index a single-serial query did not answer in 30 s and a UPC + ready query in 15 s, so a per-model list was dropped). Guards for `fmp`: one request at a time, 5 s, no retry, a 10-minute pause after a failure, a one-minute cache, nothing around warroom's pulls (H-40). `off` switches it off.
3. **On the stock screen.** Every saved serial gets a mark: "✓ สต็อก" or a yellow "อยู่ ISTM" / "สถานะ transfer" / "รุ่นไม่ตรง (…)" / "ไม่พบในสต็อก", with what to do (a wrong pick: remove and scan another; a transfer not received: have it received in FileMaker) and, for warroom, that the data can be hours old. It only informs: nothing waits for it, and "off"/"unavailable" shows no mark.
4. **Next.** When the index exists: one off-peak measurement of the single-serial query, then `SERIAL_CHECK=fmp` in Coolify (api app) and restart.

## D105 — The cashier leaves SES: U POS is the till; staff send a wrong pick back; a deposit-slip payment; Trade In and Partner Mall are not payments (2026-11-05)

The shops' team, on the cashier screen: "Cashier เอาออกทั้งหมดเลยค่ะ เราจะไปจับกับ UPOS แทน"; on the payment types table (D89): "เพิ่มใบมัดจำใน SES", "Trade IN: ใน SES อยู่ในส่วน On top", "Partner mall ไม่ต้องใส่ใน SES". Owner's answers (2026-11-05): remove all of it and wait for U POS with an ADMIN fallback; cashier accounts do not use SES; staff send a wrong pick back to stock.

1. **No cashier in SES.** The cashier workspace and the steps `receive`, `scan`, `bill` are gone (400). After STOCK sends, the order waits for U POS, which opens the bill and reports the payment (`POST /integrations/pos/bills`, D60/D101). `complete` is ADMIN's fallback from any till state (`SENT_TO_CASHIER`, the old `CASHIER_*`, `BILL_OPENED`): "ปิดการขาย (แทน U POS)" on the history page, recorded at the click. The damaged-item removal at the till (D75) and the cashier's product change are gone; a product is changed by STAFF while the order is with stock.
2. **Cashier accounts.** CASHIER is a retired role: never shown (`publicAccount`), never given (staff form, ERP extras, spreadsheet import: 400 / row error; an old account read back keeps it), and not enough to sign in: password and OTP sign-in refuse a cashier-only account ("บัญชีนี้ไม่ได้ใช้ SES แล้ว (แคชเชียร์ทำงานใน U POS)", after a correct password only), no OTP SMS is sent to one, and a signed-in session of one ends at its next request. The ERP import maps a cashier position to no role (listed as unmapped; existing accounts are kept, never deactivated for it, D54). An account with CASHIER and another role keeps the other.
3. **Wrong pick.** STAFF sends the order back to stock (`POST /sessions/:id/cashier/reject`, path kept) with the wrong items and reasons, from the staff screen while the order waits for the till; same effects as F13 (units back to the shelf, serials cleared, SEARCHING).
4. **Payments.** A migration adds the method "ใบมัดจำ" (FileMaker type "ใช้มัดจำ"), or switches on and types an existing "ใบมัดจำ" / "ใช้มัดจำ"; the FileMaker types list loses "Trade In" (an On top item) and "Partner Mall"; methods typed with them become untyped and methods named after them are switched off (ADMIN can switch them back on).
   _Fix, same day:_ on prod "ใช้มัดจำ" already existed (made 2026-10-30), yet the migration also inserted "ใบมัดจำ" at the top of the list (an `INSERT … SELECT MAX()` always yields one row, so its NOT EXISTS guard did nothing). Migration `202611050003_one_deposit_method` keeps one: "ใบมัดจำ" takes the older method's place and "ใช้มัดจำ" is switched off (ADMIN can switch it back on).
5. **Also (owner's OK):** when the customer accepts what stock found (ACCEPT_PARTIAL, D73), `stock_found_at` is the time stock reported the rest missing, not the staff's decision (real times, D101); the rebuy test now expects the old session's letter and type (the type is matched again at confirm, D69).

## D106 — Every shop-floor account from the ERP is STAFF + STOCK (2026-11-05)

Owner: "user ใน ses erp ที่ login ses ต้องเปลี่ยนให้ทุกคนเป็น stock + cashier + staff … ปรับ role ที่มาจาก erp ทุก account". CASHIER has no screen since D105, so the owner chose STAFF + STOCK for everyone, for the shop-floor positions only.

1. **Rule.** The ERP import maps `sale`, `store manager`, `cashier` and `stock` positions to **STAFF + STOCK** (`POSITION_ROLE_RULES`). Other positions (technician, housekeeper, …) still get no account. (Superseded by D114: they get STAFF + STOCK too.) CASHIER is never given; an old CASHIER role on an ERP account is dropped at the next run. ADMIN / MANAGER stay hand-managed (D54).
2. **Now, without waiting for the import.** Migration `202611050002_erp_accounts_staff_stock`: every account with an ERP id gets STAFF and STOCK and loses CASHIER; the extra people picked by hand (D87) are reset to STAFF + STOCK once (ADMIN can change them again). Hand-made accounts are untouched.
3. **Effect.** Cashier-position staff can sign in to SES again (as STAFF + STOCK; the till stays in U POS); everyone on the floor sees both the staff and the stock screens.

## D107 — Pickers made for a phone: models as a list, choices as chips, payments with an FMP type first (2026-11-06)

Owner, with three phone screenshots: "สามารถทำให้ง่ายขึ้นหรือดีขึ้นได้ไหม" (the model dropdown, the Ontop / Points / Burn Point / Payment
tick boxes, the STOCK send button). Agreed plan, all three.

1. **Model, RAM, capacity, colour.** No native dropdowns (tiny on a phone, ~19 iPad models to scroll). `SkuPicker`
   (`features/session/SkuPicker.tsx`, catalog helpers in `catalog.ts`) shows the models of the chosen device line as full-width buttons in
   name order (a series stays together), only the model name (the product name underneath only where the model name does not say it, or two
   models share a name), with a search box above more than 8 models (every word must match; `wi-fi` = `wifi`). A picked model folds into one
   row with "เปลี่ยน". RAM, capacity and colour are chips; a colour chip shows the stock and is struck through when out of stock. A step
   with one choice is still taken for the user (`settleChoice`). The change-item modal uses the same picker (it now asks for the RAM of a Mac
   too, which it skipped before) and chips for the device line.
2. **Add-ons.** No "None / ล้างรายการ" buttons (tapping a ticked box again takes it off). Points and Burn Point share the same cards, so
   they are one table: a row per card, "สะสม" and "ใช้แต้ม (Burn)". Payment is marked optional; the methods with an FMP type other than
   `อื่นๆ` come first under "ช่องทางหลัก", the rest under "ช่องทางอื่น", **all always shown** (ADMIN moves one up by giving it a type,
   D89). The first build folded the others under a "ช่องทางอื่น (N)" toggle; the owner could not find them ("ตัวเลือกอื่นๆหายไปไหน") and
   the installment methods (UFund, Ulite, Kashjoy, S Leasing, PayNext) are used often, so nothing is folded. If no method has a type yet
   (or the list cannot be loaded), all are shown in one group. On a phone the tick boxes are two to a row, 44 px.
3. **STOCK send button.** "ส่งสินค้าไปที่แคชเชียร์ (SENT_TO_CASHIER)" named a SES cashier that no longer exists (D105) and showed a state
   code. It is now "ส่งให้แคชเชียร์ (U POS)"; while serials are missing it reads "สแกน SN อีก N เครื่อง" (still disabled) instead of only
   greying out. Nothing changes in the API or the data.

## D108 — Scan with the phone camera, or with a scanner without tapping the box; "พบแล้ว" next to the box (2026-11-06)

Owner, with two screenshots: "พบแล้ว" was small and far from the box ("ทำไมมันตัวเล็กและอยู่ไกล"), ticking it still asked for the serial
("พอกดแล้วต้องแสกนใหม่อีกหรอ"), and "เราสามารถกดเปิดกล้องเพื่อ scan ได้หรือไม่ … รองรับการ scan โดยไม่ focus input ได้ด้วยไหม".

1. **"พบแล้ว" (D102) is a big toggle button beside the box** (with "กล้อง"), not a small tick box at the far end of the product row. Once
   pressed the row says "พบแล้ว: สแกน SN ตอนยื่นของ (ต้องครบก่อนกดส่ง)": it records when the unit was found, the serial is still needed
   before "send" (FileMaker opens the bill by serial) or "ส่งโดย SN ยังไม่ครบ" (D103). Nothing changes in that rule.
2. **Camera.** "กล้อง" on each product opens the back camera full screen (`CameraScan`). The browser's own barcode reader is used where it
   reads Code 128 (Chrome on Android); elsewhere (Safari on iPhone) `barcode-detector` / `zxing-wasm`, loaded only when the camera opens
   (a 43 kB chunk + a 0.9 MB `.wasm`, served from our own `/assets`, never from a CDN). Only a serial or an IMEI is taken
   (`serialFromBarcode`: 15 digits = IMEI; 12/13/32 digits = UPC/EAN/EID and anything with "/" = part number are skipped; else 8 to 20
   letters and digits), kept exactly as read so it equals what a scanner types. A serial the order already has is passed over. Several
   candidates at once: STOCK taps the right one, the others are set aside. After each serial the camera holds until "สแกนเครื่องถัดไป"
   and sets aside whatever else it reads meanwhile (an iPhone's IMEI2 must never become the next unit); it closes when the product has
   all its serials. A refusal from the server (e.g. the unit is in another open order) shows in the overlay.
3. **Scanner without focus.** While an order's scan panel is on screen, keys typed with nothing editable focused are read as a scan
   when they come as a burst (≥ 6 characters, ≤ 100 ms between keys, ≤ 60 ms on average; Shift does not break it) ending with Enter
   (`createWedgeReader`). The scan goes to the first product with units left; that Enter is swallowed so it never presses a focused
   button (e.g. "ลูกค้ายกเลิก"). Slow typing is left alone; a focused box (the serial box, the note) takes the typing itself.
4. nginx gzips `application/wasm` too. No API or data change.

## D109 — Not-for-sale ERP parts are left out; models are listed new to old, ADMIN pins a launch (2026-11-06)

Owner, with a screenshot of the iPhone model list (D107): "ทำไม Apple Care + มาอยู่ในนี้ แล้วก็ อยากให้เรียงสินค้าใหม่ไปเก่าได้ไหม เช่นตอนนี้
iphone duo ให้ขึ้นก่อน". Chosen: UPC order + ADMIN pin; demo units hidden too.

1. **Why they were there.** The warroom sync files every part the ERP puts under a device category, including AppleCare+ incident
   fees (`ACSH0164` "INCIDENT SERVICE FEE FOR IPHONE DISPLAY", model "AC+ Incident"), service parts (sub-categories Whole Unit, Display,
   Back Glass, Connectivity Cards: `TA661-…`, `661-…`, `PA661-…`) and demo units (APPLE DEMO UNITS, `3P877ZP/A` "(Demo)"). They were in
   the old dropdown too; the D107 list put them on top (name order).
2. **Rule.** `notForSale(product_subcat, product_subsubcat)` in `buildCatalog`: those five sub-categories, or a model containing "AC+
   Incident", are never created (`skippedNotForSale`; catalog rules version 5). Migration `202611060001_model_pin_and_not_for_sale`
   switches off the ERP-made ones already created, the way ADMIN does (product or model, SKUs, branch rows); reversible. A rule by part
   number was rejected: sellable CTO Macs (`Z1L000024`) do not look like `xxxxxZP/A` either.
3. **Order.** Pinned models first (`ProductModel.pinnedAt`, set by "ปักหมุด" in จัดการสินค้า → แก้ไขสินค้า; the last pinned on top), then
   the newest numeric UPC among the model's SKUs (Apple numbers UPCs in launch order; on prod this gives iPhone 18 Pro, 18 Pro Max, Duo,
   17e, 17 …, iPad Air M4, Pro M5, A16, Air M3, mini, Pro M4), then the name; no UPC (a CTO-only model) goes last. The date a model
   first appeared in SES was tried and rejected: an old model first stocked late jumped to the top. Apple assigns UPCs before a launch,
   so the exact launch order ("Duo first") is ADMIN's pin. Same order in the change-item modal.

## D110 — Queue numbers run sequentially as three digits without A/B prefix; customer type kept for reporting & export (2026-11-09)

Owner instruction via `/grill-me`: "แก้ไขการแสดงคิวให้เป็นการรันคิวเลย ไม่ต้องมี A B เก็บข้อมูลเป็นประเภทลูกค้าเลย", "เก็บไว้ให้สามารถ export data ออกมาแล้วมีข้อมูล ประเภทลูกค้า". Amends D57, D70, and D83.

1. **Queue Number Formatting (`formatQueue`):**
   - The queue display is formatted as a 3-digit zero-padded running number (`001`, `002`, `003`...; 4 digits after 999) without any letter prefix (`A`, `B`, etc.).
   - The shared running counter per branch and Bangkok day (`DailyCounter` scope `queue:<branchId>`, D83) continues unchanged.
   - Applies across all operational screens (Staff Workspace, Stock, Cashier, Receipt, logs, order views) and applies to both new and historical sessions.
2. **Customer Type Data & Classification:**
   - Sessions continue to store `customerTypeId` and auto-classify (e.g. Type A "ลูกค้าทั่วไป", Type B "ลูกค้าใช้เวลานาน") based on payment methods, Ontop, and burn points criteria (D69, D70).
   - `CustomerType` retains its letter (`A`, `B`) and name in the database and back-office admin.
   - **Operational screens (Staff, Stock, Cashier):** Do not display customer type tags; only the queue number and customer phone number are shown.
   - **CSV / Excel Export & Session Logs:** The "ประเภทลูกค้า" column outputs the full format `{letter} - {name}` (e.g. `A - ลูกค้าทั่วไป`, `B - ลูกค้าใช้เวลานาน`) for reporting.
3. **Queue Lookup & Search:**
   - Session lookup / POS filter accepts both padded (e.g. `001`) and unpadded digits (e.g. `1`), matching against `order.queue`.

## D111 — Scan every unit, then send: no "found" stage, no send without serials; FileMaker is the one serial check (2026-11-09)

Owner, WorkTrack SES-7 "ระบบส่ง SN บังคับกรอก + ส่งเช็ค FMP": "แก้หน้า stock เวลาส่งให้ส่ง SN ไปเลยแล้วเช็ค FMP ขาเดียว"; asked to choose, he took
"SN required + FileMaker checks once" over a live FileMaker check per scan (blocked on FileMaker's missing index, D104) and over keeping D103's button.
Amends D101 (FOUND by itself), D102 (the "found" tick), D103 and D104.

1. **SN required.** "ส่งโดย SN ยังไม่ครบ" (D103) is gone from the stock screen. `send` needs every main-product unit scanned (400
   "สแกน Serial Number แล้ว n จาก q เครื่อง" as D101). `{action:'send', serialsLater:true}` is refused with a Thai 400 asking to scan all
   and refresh (the field stays in the DTO only for a screen left open from before). Ticking "พบแล้ว" without scanning (D102) is unchanged:
   the serials are still due before "send".
2. **One check, at FileMaker.** The per-scan serial check no longer reads warroom (hours behind, so its yellow marks misled). `SERIAL_CHECK`
   is off by default; `fmp` (live FileMaker, D104) stays possible once the FMP team indexes `ProductStore_detail::product_sn`; any other value
   is off. FileMaker's `ses` script checks every serial when STOCK sends and its answer shows on the order (D100).
3. **Unchanged.** SES's own guards stay: a serial repeated in the order (400) or in another open order (409). The `ses` v3.1 script still leaves
   out a unit FileMaker does not have in the branch yet (`SN_NOT_FOUND`, `SN_WRONG_BRANCH`, `SN_NOT_READY_FOR_SALE`, e.g. a transfer not
   received): `CREATED_SN_LATER`, the cashier scans it in. `items[].snMissing` stays in the message and is 0 on new orders.
4. **No "found" stage (owner, same day: "เราจะไม่มีการ พบแล้ว จะเป็นการส่งไปแล้วรัน script ของ fmp แล้วก็บังคับกรอก").** The stock flow is
   "รับงาน" → scan every main-product unit → "ส่งให้แคชเชียร์ (U POS)". The "พบแล้ว" tick (D102), the automatic FOUND on the last scan and the
   "พบสินค้าครบ → บันทึก FOUND" button (D101) are gone, and the "พบแล้ว" queue tab with them. `send` now also runs from SEARCHING and does in
   one transaction what `found` did: the shelf deduction (D61) and `stockFoundAt` = the time the last unit was scanned (D101's real time, kept
   between `stockStartedAt` and now; a STOCK_FOUND event at that time), then SENT_TO_CASHIER and the FileMaker message (its `ses` script checks
   the serials and opens the held bill). An order at FOUND (the customer accepted what stock had, D73, or one from before) is listed under
   "กำลังหา" as "รอส่ง" and is sent the same way; the `found` step stays in the API for a screen open from before.
5. **Accessories skip the serial (owner: "อุปกรณ์เสริม บางครั้งอยู่หน้าร้าน in store stock อาจจะยิงไม่ได้ … Part นี้ข้าม SN").** They are listed
   for STOCK to pick and never hold up "send". STOCK ticks one "ขาด/หมด" only to report it ("แจ้งสินค้าไม่ครบ/หมด"); a main product not fully
   scanned counts as missing in that report, as before.

## D112 — AirPods, Apple TV, HomePod and AirTag are main products, a category each (2026-11-09)

Owner (WorkTrack SES-9, from SES-7's list): "แก้หน้าเลือกสินค้าหลักที่หายไปเช่น Apple TV, AirPod, อื่นๆ"; asked to choose, he took four categories
(AirPods, Apple TV, HomePod, AirTag) over two ("AirPods" + "Apple TV & Home") or a catch-all "อื่นๆ". The warroom sync had filed them under
Accessories (D72's accessory words include airpods / apple tv / homepod / airtag), and the main-product tiles leave accessory-like
categories out, so staff could only name them as a free accessory (no SKU, no serial, not on the FileMaker bill, D97).

1. **Categories.** A migration adds AirPods, Apple TV, HomePod, AirTag: switched on, not accessory-like, right after Watch (the later ones
   move down four places). Like iPhone they are SES's own (`erpManaged` false).
2. **Which parts.** `deviceLineOf` (warroom sync) takes an "Apple Accy" part out of Accessories when: AirPods = its sub-category starts
   with "AirPods" ("Airpods 4", "Airpods 5", "Airpods Max", "Airpods Max 2", "Airpods Pro 3"); Apple TV = its model group is "Apple TV";
   HomePod = its name starts with "HomePod" (the ERP files it under "Headphones and Speakers" → "Speakers"); AirTag = its model group is
   "AirTag". What stays an accessory: the "Earbud" spare buds and ear tips, "TV Remote", EarPods, AppleCare+ for AirPods, "AirTag Case"
   key rings and loops, and every other brand's part (read from prod on 2026-11-09).
3. **Names.** AirPods: product = the group, model = the model group, with "Airpods"/"airpods" spelt "AirPods". Apple TV: product and model
   "Apple TV" (capacity stays a choice). HomePod: product "HomePod", model "HomePod" / "HomePod mini" (colour stays a choice). AirTag:
   product and model "AirTag" (the packs are told apart by the SKU name). Two SKUs of one model with the same colour show their part
   number (already so, D107).
4. **Moving what exists.** Catalog rules version 6: on its next scheduled check after the deploy, the sync re-files the SKUs it made earlier
   (with their branch stock) into the new categories and drops the emptied ERP products/models (D78). ADMIN pins on the old AirPods models
   do not follow (D109).
5. **What it changes for the shop.** These are now picked like an iPhone (model, then capacity/colour), STOCK scans their serial (D111) and
   FileMaker gets them as bill lines. Not verified: whether FileMaker keeps a serial for every AirTag pack (if not, its `ses` script
   leaves the unit out of the held bill and the cashier scans it in, D103/D111).
6. **Icons.** One `CategoryIcon` for every screen (was three copies): AirPods headphones, Apple TV a TV, HomePod a speaker, AirTag a pin;
   Accessories now a cable. No product pictures for the four yet.

## D113 — Login codes go to the staff member's LINE (UFiconStaff OA) first, SMS second (2026-11-09; SMS removed by D117)

Owner (WorkTrack SES-8, SES-7's list): "แก้ขอ OTP ผ่าน LineOA Staff", the OA "UFicon Staff" the FMP team uses. On 2026-11-09 every SMS
code failed (`ERROR_SENDER_NOT_FOUND`, D85), so the 72 ERP accounts could not sign in. Checked that day: the OA is **UFiconStaff
(@926vbvae)**, Messaging API quota 35,000 messages a month (3,134 used in November); a test push to the owner arrived. The same OA already
runs the staff's clock-in menu (UFHR) and sends UFPOS's own login code.

1. **Order.** A code goes to the person's LINE on that OA; when LINE is not set up, has no userId for them, or refuses (quota, blocked),
   it goes by SMS to the phone on the account as before (D85). Push only: SES never takes the OA's webhook (UFHR owns it; repointing it
   would break clock-in). OTP login is on when either LINE (`LINE_CHANNEL_ACCESS_TOKEN`) or ThaiBulkSMS is set up.
2. **Who is who on LINE.** UFHR keeps it (`staff::line_uid`; a person links their LINE from the OA's clock-in menu with staff id + ID card).
   FileMaker gets a copy in `staff.line_user_id` from UFHR's `staff_send_to_ufservice` script, but the copy is incomplete: 45 rows on
   2026-11-09 (11 of SES's 72 accounts; the owner, who links through UFHR, had none). So:
   - with `UFHR_API_BASE` + `UFHR_API_KEY`, UFHR's `GET /staff-contacts?ids=<ERP staff id>` (active staff only, ~3 s) decides, the
     way UFPOS does it, and **its answer is final**: when HR answers and has no LINE for the person (never linked, unlinked, or no
     longer active) the code goes by SMS, not to an older copy (an unlinked LINE account must stop receiving codes);
   - only when UFHR is not set up, or does not answer (error, 10 s without a complete answer), is the ERP import's copy used: the import
     reads `line_user_id` into `Staff.lineUserId` (only a real userId, `U` + 32 lower-case hex; a new valid value replaces it, an empty
     ERP field clears it). All 45 copies answered LINE's profile check.
     UFHR only lets in callers it holds a key for (`ufservice`, `tradein`), so SES needs its own key added there (UFHR's team).
3. **Who can ask.** Reachable = an SMS phone (SMS on), or a stored LINE userId, or (UFHR on) an ERP staff id. The answer is still always
   `{ ok: true }`; limits, 5 minutes, 5 tries, the daily cap and the 12-hour session are D85's and count LINE codes too.
4. **Recorded.** `LoginOtp.channel` = `line` / `sms`; `smsStatus` / `smsError` hold the result of either. A LINE miss followed by a
   working SMS stays as a note on the row ("LINE: UFHR ไม่มี LINE ของคนนี้ …"), so ADMIN sees who still has to link. The ERP import warns
   only when a person has neither a mobile number nor a LINE userId.
5. **ADMIN.** The OTP page shows the LINE set-up (token, UFHR, how many ERP accounts have a LINE userId from the ERP), a "ส่ง LINE ทดสอบ"
   to a Staff ID (says whether the userId came from UFHR or the ERP), and the channel of every code.
6. **Login page.** The tab and button say "OTP ทาง LINE / SMS"; the hint after sending points to LINE UFiconStaff and, for anyone who never
   linked, to the clock-in menu.
7. **Open.** UFHR to add a `ses` caller key for `/staff-contacts` (ideally answering only `staffId` + `lineUid` for it). Until then only
   the 11 with an ERP copy get LINE; the rest still depend on SMS. The OA's long-lived token was pasted in chat on 2026-11-09: reissuing it
   also cuts off UFHR/UFPOS, so it is a joint decision.
8. **Review (2026-11-10, Codex, then checked against the code).** Fixed: UFHR's "no LINE" is final (above); the 10-second limit on LINE and UFHR
   calls now covers reading the answer body too (a server that sent headers and stalled used to hold the code back for good; `LINE_TIMEOUT_MS`
   exists for tests); the ERP "cannot get a code" warning counts a contact only when its channel is on (SMS only: a LINE userId alone is
   warned; LINE only: a phone alone is warned); the login toast no longer promises SMS when only LINE is set up. Known and kept:
   (a) setting only the LINE token turns OTP mode on for everybody, as setting the SMS key always did (D85): before running LINE alone
   (no SMS, no UFHR) check the ADMIN page's "บัญชี ERP ที่มี LINE" count, because ERP accounts without a LINE userId then have no way in
   but an ADMIN's Reset; production has SMS set, so adding LINE removes nobody's route; (b) the response time of `auth/otp/request` differs a
   little between an account that can get a code and one that cannot (D85 already did this for phones; LINE adds enrolment to it); the answer
   body is identical and the staff ids are not secret, a fully uniform boundary is left for later.

## D114 — Everyone in an imported branch gets an account (STAFF + STOCK), and each branch's registration page comes from the ERP (2026-11-10)

Owner (WorkTrack SES-7 follow-up, 2026-11-10): the ERP users in SES are incomplete ("user ใน erp ยังขาดหลายท่าน", the test team's k.mild was missing), so "ดึงทั้งหมดมาเลย … ยศค่อยแก้ทีหลัง แต่หลักๆ เป็น staff + stock"; and the per-branch QR address should come from the ERP if it has it.

1. **Positions no longer filter people (reverses D106 item 1's "other positions get no account").** A person in an imported branch whose `position`
   matches none of the rules (technician, housekeeper, trainer, no position at all) is now imported as **STAFF + STOCK** (`DEFAULT_ERP_ROLES`),
   like the shop-floor positions. On 2026-11-10 that was 14 of the 15 people the import had skipped. ADMIN / MANAGER / CASHIER are still never given by the import.
   *(Corrected 2026-12-05, D204: the original text said "ADMIN narrows anybody afterwards". The code never allowed that for an ERP account: STAFF/STOCK/CASHIER
   follow the ERP only, the web form locks them and the server answers 409 (D54, `accounts.service.ts`); an ADMIN can add MANAGER but not ADMIN to an ERP account
   (D87 item 4); and the next ERP run would give a removed STAFF/STOCK back anyway. Today no position maps to fewer than STAFF + STOCK, so narrowing one person needs a change
   to the ERP-to-SES role mapping (`POSITION_ROLE_RULES` / `DEFAULT_ERP_ROLES`, a code change and a business decision), not a change in the ERP.)*
2. **Registration page per branch from the ERP.** The ERP `branch` table keeps it in `Branch_regist` (`http://www.uficon.com/register/index.php?branch_id=<id>`,
   which answers 301 → https; `Branch_URL` is FileMaker's own WebDirect `scan_qr` page, not used). The import reads it and **fills an empty
   `Branch.registrationUrl`; an address an ADMIN typed (F10) is never overwritten.** Only a clean http(s) address that fits the column is taken, as written.
   A branch whose ERP field is empty keeps what it has.
3. **Not changed here.** The branch-group scope (`iStudio`, `U-Store`) is as before, so people of the other groups (HO, Huawei Store, iMedic, no
   group: 134 of the 220 active ERP people on 2026-11-10) still get no account until the owner says which SES branch they belong to.
4. **Effect (computed from the real ERP, 2026-11-10 01:32, nothing written):** accounts from the import 72 → **85**, all STAFF + STOCK; 4 of them
   have neither a mobile number nor a LINE userId (warned); 1 skipped (a branch closed in the ERP). It lands with the next scheduled import
   (10:00) or "ซิงก์ตอนนี้".

## D115 — The head-office group joins the import, on the SES HO branch (2026-11-10)

Owner (2026-11-10), after D114: pull more of the ERP people into SES, "เอาเฉพาะ iStudio, U-Store, HO" (not Huawei Store). On 2026-11-10 the ERP had
220 active people: iStudio 72, U-Store 18, HO 77, Huawei Store 14, iMedic 14, no group 25.

1. **Scope.** The import now covers three ERP `branch_group`s: iStudio and U-Store (their branches are SES branches, D53) and **HO**. Huawei Store,
   iMedic and people with no group stay out, as before.
2. **Where HO people go.** SES keeps one hand-made branch with code `HO` (สำนักงานใหญ่). Every active ERP person whose `staff.branch_group` is `HO`
   (their ERP branch is not an imported one) gets an account on that branch, STAFF + STOCK like everybody (D106/D114), no matter the position.
   Nothing else about them is special: OTP sign-in (D85/D113), name, phone and LINE from the ERP, deactivated when the ERP says they left.
   No new SES branches are made. They see HO's own (empty) queue, never a shop's.
3. **Safety.** There must be exactly one active SES branch coded `HO`; with none or several the run adds a branch note ("ไม่พบสาขา HO …") and the
   HO people are neither created nor deactivated (accounts that already exist are kept as they are). A hand-made account whose id is also an ERP id
   (for example 576, the k.mild ADMIN account) is left alone with the existing "สร้างเองใน SES จึงไม่แตะ" note: its roles and branch do not change.
4. **Picked-by-hand people (D87)** are unchanged; a picked HO person who is taken off the list now stays as an ordinary HO person instead of being
   deactivated.
5. **Effect (computed from the real ERP, 2026-11-10 01:41, nothing written):** accounts from the import 85 (after D114) → **162** (85 shop + 77 HO);
   57 active people stay out (Huawei Store 14, iMedic 14, no group 25, others 4); 12 of the 162 have neither a mobile number nor a LINE userId
   (warned); 26 have a LINE userId. Takes effect at the next scheduled import (10:00) or "ซิงก์ตอนนี้".

## D116 — "ออเดอร์ที่ต้องดู": orders stuck at the cashier or failing towards FileMaker, in the ADMIN FileMaker page (SES-10, 2026-11-10)

Owner (WorkTrack SES-10, "เชื่อมเวลาทำงานจาก FMP … + แจ้งเตือนออเดอร์ค้าง"): on 2026-11-09 no order had ever got a bill number back from FileMaker, so every order sat at "sent to cashier" with nothing telling anyone. The FileMaker side (`ses_report_bill` v2) is FMP's work; this is the SES side. Asked how to be told, the owner chose the ADMIN page only (no message to anybody).

1. **Where.** Admin → ส่งไป FileMaker: a new panel "ออเดอร์ที่ต้องดู (n)" above the existing one; `GET /api/admin/fmp/attention` (ADMIN only). It reloads itself every minute.
2. **Waiting for a bill.** Orders sent to the cashier (`SENT_TO_CASHIER` and the retired cashier states) with **no bill after 30 minutes** (counted from the real
   STOCK_SENT_TO_CASHIER event), and orders with a bill open but **not paid after 4 hours** (counted from the bill's real open time). Each row shows branch, queue,
   how long, and the FileMaker side of the order (not sent / failed / FMP error / received). Longest wait first.
3. **Trouble towards FileMaker.** For each order the LATEST message to FileMaker decides: `failed` (gave up after the attempts), `stuck` (still pending or sending
   after 10 minutes), `ack-error` (sent, but the `ses` script answered with an error, e.g. SN_WRONG_BRANCH: the held bill was not opened). A later good message for
   the same order clears it. The row has "ส่งซ้ำ" (the existing retry) or, for an error answer, "ส่งออเดอร์ซ้ำ" (the existing resend).
4. **Limits.** Last 14 days, at most 100 rows of each kind. The three limits are query parameters (`openMinutes` 30, `payMinutes` 240, `stuckMinutes` 10, kept
   within 5 min–24 h, 30 min–7 days, 2 min–24 h) so they can be tuned without a release; the panel shows the ones in force.
5. **What it does not do.** No LINE or e-mail. If FileMaker never reports a bill the ADMIN can still close an order by hand (D105, "ปิดการขาย (แทน U POS)").
   When LINE is on (D113) a push to ADMIN is a small step if the owner wants it, with the question of how often.

## D117 — SMS removed: login codes go by LINE only (2026-11-10)

Owner, 2026-11-10 09:26, after staff 1138 asked for a code and got nothing: "ทำไมทั้ง sms และ line ไม่ได้รับ … เอาระบบ sms ออกไปด้วย เพราะถ้าใช้ line ได้ก็จะได้ไม่ต้องเสียตัง".
What the logs showed (`LoginOtp`, 09:23): LINE had **no userId for 1138** (the ERP `line_user_id` is empty and UFHR is not connected), and SMS was
refused by ThaiBulkSMS with `400 ERROR_SENDER` (the default sender is not accepted since `THAIBULKSMS_SENDER` was removed on 11-09). The LINE token itself was fine.
At that moment 26 of 168 active accounts had a LINE userId and 149 had a phone; the owner chose to remove SMS anyway (asked, with these numbers).

1. **What was removed.** `src/sms/*` (ThaiBulkSMS sender, delivery webhook `/api/webhooks/thaibulksms/:token`), the "ส่ง SMS ทดสอบ" endpoint and button, the
   SMS panel of Admin → เข้าสู่ระบบด้วย OTP, the SMS fallback in `OtpService.deliver`, and `channels` in `GET /auth/config` (now `{ otp }`).
   `THAIBULKSMS_*` env vars are no longer read (delete them in Coolify; the key and secret stay valid at ThaiBulkSMS if it is ever wanted back: it is in git history).
2. **OTP mode** is on exactly when `LINE_CHANNEL_ACCESS_TOKEN` is set. A person can get a code only with a LINE userId (the ERP copy, or UFHR when connected, D113).
   `request` still answers `{ ok: true }` for everybody (D85), so a person with no LINE sees "sent" and nothing arrives: the login page tells them what to do.
3. **Who is locked out is visible.** The staff list shows a "ไม่มี LINE" tag per ERP account (`hasLine` on the account), the OTP panel says how many ERP accounts have no
   LINE userId, and the ERP import warns for every person without one (the warning text says the phone does not help).
4. **Kept on purpose.** `Staff.phone` and the ERP `tel` import (a contact number, shown masked, in the staff sheet) and the `LoginOtp` columns `smsStatus`, `smsError`,
   `smsMessageId`, `smsReport`, `phoneLast4` (names are from the SMS days: `smsStatus` is the delivery status, `smsError` the note; no migration). Old rows keep
   `channel = 'sms'` and show as "SMS (เดิม)". The system-wide daily cap env is renamed `OTP_SMS_DAILY_LIMIT` -> `OTP_GLOBAL_DAILY_LIMIT` (it was never set in production).
5. **Consequence the owner accepted.** Until the ERP `line_user_id` (FMP team) or UFHR (`UFHR_API_BASE` + `UFHR_API_KEY`) gives a userId, that person cannot sign in by OTP.
   They were already locked out by the SMS error; ADMIN can still give a hand-made account or press Reset (password) for someone urgent.
   Supersedes D85's SMS parts and D113 item 1's SMS fallback (the rest of D85: 12-hour session, limits, hash-only codes, stands).

## D118 — LINE userIds come from UFHR's FileMaker layout `api_staff` (2026-11-10)

After D117 only 26 of 159 ERP accounts had a LINE userId (the ERP's `line_user_id` is a copy UFHR's `staff_send_to_ufservice` keeps
incomplete; the owner, staff 1138, had none). The FileMaker team (KoB) made a read-only account for SES in UFHR's own file: database
`UFHR`, layout `api_staff`, user `staff_api`, fields `staff_id`, `line_uid`, `status`, `name_full_th`, `name_full_en` (715 rows; 200 with a
LINE). Read on 2026-11-10: UFHR has a LINE for **122 of SES's 159** ERP accounts (all 26 ERP copies equal UFHR's), 1138 included.
(The SES ERP OData account cannot open UFHR: 401, as it should.)

1. **Env.** `UFHR_FM_HOST` (`https://pos.uficon.net`), `UFHR_FM_USER`, `UFHR_FM_PASSWORD` (Sensitive); `UFHR_FM_DATABASE` / `UFHR_FM_LAYOUT`
   default to `UFHR` / `api_staff`. Set = UFHR counts as "set up" (D113) and is asked through FileMaker's Data API, preferred over the
   HTTP API (`UFHR_API_BASE`) when both exist.
2. **At each OTP request** SES logs in, finds the person by ERP staff id, logs out (about 1 s); the answer is final as in D113: a person
   counts as linked only with `status` Active and a real userId in `line_uid`. Not there, not Active, or no LINE = no code. FileMaker down
   (or no answer in 10 s) = the stored copy.
3. **At each ERP sync** SES reads the whole layout once (one login, one read, one logout) and stores UFHR's LINE on every imported
   person (`Staff.lineUserId`), replacing the ERP copy, so the staff list ("ไม่มี LINE"), the OTP panel counts and the import warnings
   show the real state. UFHR unreadable, or answering with nobody at all: the ERP copy stays and a branch note `UFHR` says why.
4. **Always log out**: FileMaker counts sessions. The password is never logged. The account can read only those five fields.
5. The password was first pasted into a chat (2026-11-10); it was entered into SES through a secret form, and the FileMaker team was
   asked to change it (then update the Coolify env).

## D119 — The serial check comes back from FileMaker (`snCheck`), and a held bill counts as opened (2026-11-10)

The FileMaker team asked how to report which serials they found, and said a bill number exists only at payment.

1. **`snCheck`.** The `ses` script v3.3 (and `ses_fail` v3 on a failure) adds `snCheck` to its answer: per serial `{sn, partNo, found,
written, code, model, upc, status, branch, name, price}`, from the row it already reads (no extra query). SES keeps it, cleaned
   (`parseSnCheck`: serial required, texts cut, a skipped serial always has a code, at most 100), in `FmpOutbox.snCheck` (JSON). Admin →
   ส่งไป FileMaker shows a tag per serial (✓ on the bill / ✗ with the reason, branch or model); `price` is stored but not shown (D58).
2. **"SN ไม่ได้ลงบิล".** When the latest message got a success answer but some serials were not put on the held bill, "ออเดอร์ที่ต้องดู"
   lists it (kind `sn-skipped`, the serials and reasons; no resend button: the cashier scans those units in FileMaker).
3. **Held bill = opened.** FileMaker opens the held bill when its script answers CREATED and sends a bill number only at payment
   (`ses_report_bill` v3: one call at payment, `paid: 1`, `openedAt` = when the held bill was opened). So an order whose latest message
   got a success answer waits "for payment" (stage `held-bill`, the 4-hour limit, counted from that answer), not "for a bill" (30 min).
4. Not yet: sending only the wrong serials back to STOCK automatically, and a check at scan time (needs a FileMaker layout + index on
   `product_sn`).

## D120 — International phone support, 9-digit Thai company numbers, leading 0 strip, and E.164 storage (2026-11-10)

Customer phone numbers at walk-in and confirmation previously required exactly 10 ASCII digits (`/^[0-9]{10}$/`). To serve international customers and business accounts:

1. **Format & Input (UI).** Walk-in and order confirmation provide a country selector (default: Thailand `+66`) with search (by country name or dial code) and popular countries prioritized at the top.
   - For Thai numbers (`+66`): entering a leading `0` automatically strips the `0`.
   - Supports Thai mobile (9 digits after removing `0`) and Thai company / landline (8 digits after removing `0`, e.g. `02-xxx-xxxx` -> `2xxxxxxx`).
   - For foreign numbers: full international validation using `libphonenumber-js`.
2. **Storage.** Customer phone numbers are normalized and stored in the database in international E.164 format (e.g. `+66812345678`, `+6621234567`, `+819012345678`). `Customer.phone` and `CustomerSession.phone` columns are expanded from `VARCHAR(10)` to `VARCHAR(32)`.
   - Prisma migration `202611100002_international_phone_e164` migrates existing 10-digit/9-digit numbers in the database to E.164.
3. **Display.** Friendly formatting throughout the UI (queue lists, staff workspace, logs): Thai numbers display in standard local format (`081-234-5678` or `02-123-4567`); foreign numbers display with country code (`+81 90 1234 5678`).
4. **Outbound Compatibility (POS & FileMaker).** In `orderView` / outbound payloads (`customerPhone`), Thai numbers starting with `+66` are converted back to standard local format with a leading `0` (`0812345678` or `021234567`) so legacy POS and FileMaker `cust_tel` queries continue matching customer records without modification. Foreign numbers are sent as E.164 strings.

## D121 — A held bill cancelled in FileMaker is reported through the callback; an SES cancel is cleared by hand (2026-11-10)

The FileMaker team asked what to send when a bill from SES is cancelled on their side.

1. **Cancelled in FileMaker.** FileMaker already frees the serials for a new scan, so the same order (same reference, same serials) can
   be sent again. Their new script `ses_report_cancel` v1 (`docs/agents/fmp-scripts/`) clears `ses::ses_status` and `ses::sale_id`
   (otherwise the `ses` script answers `ALREADY_DONE` and opens nothing) and calls the callback door (D90) with the reference,
   `status: "error"` and a message starting `CANCELLED` (reason; "ชำระแล้ว" and the bill number for a paid bill). A held bill has no bill number
   yet (it comes at payment), so the order is named by its reference only; the script sends the held bill's internal key (`ses::sale_id`)
   as `holdKey` for the log. No SES change: an error answer
   already puts the order in "ออเดอร์ที่ต้องดู" (`ack-error`, with the resend button) and stops counting it as a held bill. Key: the
   `FMP_CALLBACK_KEY` FileMaker already used for its test callbacks on 2026-10-31.
2. **Cancelled after payment** (paid = 1): the record is not cleared and the order in SES stays sold; the warning tells staff to sort it
   out by hand. Undoing a sale in SES is not built.
3. **Cancelled in SES** (superseded by D123: SES now sends `CANCELLED` and the script takes the held bill away) after the order went to the cashier: SES sends nothing to FileMaker (it pushes only `SENT_TO_CASHIER`). For now the
   cashier cancels the held bill in FileMaker by hand; a push of the cancel (and a FileMaker script to clear it) waits until it is
   needed.

## D122 — Customer tax document requests: VAT refund and full tax invoice (2026-11-10)

Cashiers previously had to ask every customer at the till whether they needed a VAT refund or a full tax invoice. To streamline the cashier handoff and bill opening:

1. **Input (UI).** In product selection (`SelectionEditor`), immediately following the payment methods, an optional section "เอกสารภาษี / Tax Documents" allows staff to toggle two independent flags:
   - **ต้องการใบกำกับภาษี (Tax Invoice):** for Thai residents / registered companies requiring a full tax invoice.
   - **ต้องการ VAT Refund:** for foreign tourists requesting the PP10 VAT refund form.
     Both default to `false` (neither required).
2. **Persistence.** `vatRefund` and `taxInvoice` boolean columns on `CustomerSession` (migration `202611100003_vat_refund_tax_invoice`). A re-bought session copies both flags from the previous session.
3. **Outbound (`orderView`).** `orderView` includes `vatRefund: boolean` and `taxInvoice: boolean`. Both the U POS door and the FileMaker outbound message carry these flags so the cashier / POS can prepare the document before or at billing.
4. **Visibility.** Prominently displayed on the order summary (`Summary.tsx`) with badges (`ใบกำกับภาษี`, `VAT Refund`) and in the staff queue cards and logs.

## D123 — A send-back or a cancel takes the held bill away in FileMaker; the next send is revision N (2026-11-10)

The owner asked that an order sent back to stock should not leave a held bill behind, and that the corrected bill should say which
SES order and queue it comes from and that it was corrected. A held bill has no number yet (D119), so nothing is lost by opening a
new one.

1. **SES tells FileMaker when an order leaves the cashier.** "ส่งกลับ STOCK" queues `RETURNED_TO_STOCK`, a cancel (also the stock-review
   cancel) queues `CANCELLED`, in the same transaction, only for an order SES already sent to FileMaker (`FmpService.release`). The
   `ses` script v3.4 deletes the held bill's lines (the serials are free again: its own check looks at those lines), removes the
   header (or sets a status, `$RELEASE_MODE`) and marks its `ses` record `RETURNED` / `CANCELLED`. A cancelled order is never billed
   again (`ORDER_CANCELLED`).
2. **Revision.** Every message carries `revision` (how many times STOCK sent the order; 1 the first time; a release names the one it
   takes away) and `revisionNote` (the send-back reason on a release and on every later send; the cancel reason on a cancel).
   FileMaker writes `ses_note` on the held bill, e.g. `SES-20261110-000002 · คิว A002 · แก้ไขครั้งที่ 2: หยิบผิดรุ่น`. A send with a
   higher revision replaces a held bill still there (the release may not have arrived); an older one (a late retry) does nothing
   (`STALE`, kept in `ses::ses_rev`).
3. **An ended order says so.** The payload's `state` is `CANCELLED` for any order with an outcome, so a late retry or an ADMIN resend
   of a cancelled order can never open a bill. "ส่งซ้ำ" sends `CANCELLED` for an ended order, `RETURNED_TO_STOCK` for one back with
   stock, `RESEND` otherwise.
4. **Safe before FileMaker updates.** Script v3.3 refuses a state other than `SENT_TO_CASHIER` (`WRONG_STATE`) or answers
   `ALREADY_DONE`, so the new messages open nothing; the cashier cancels by hand as before. A held bill already opened or paid in
   FileMaker is not touched (`BILL_IN_USE`, shown in "ออเดอร์ที่ต้องดู").
5. FileMaker adds two fields: `ses::ses_rev` (number), `pos_front_sale_tmp::ses_note` (text), and shows `ses_id`, `ses_queue`,
   `ses_note` on the held-bill screen. Open: whether FileMaker deletes or re-statuses a cancelled held bill (`$RELEASE_MODE`).

## D124 — A serial made only of digits must be a real IMEI: 15 digits with a valid check digit (2026-11-10)

On 2026-11-10 order SES-20261110-000002 reached FileMaker with the iPhone's serial `35571369420008` (14 digits); FileMaker did not
find it, skipped the unit and the held bill showed only the MacBook. The camera already took only 15-digit numbers (D108), but a
serial typed or fired by a scanner into the box was checked only for printable characters.

1. SES (server, `serialProblem`, for a scan and for a `send` with a list) and the stock screen refuse a digits-only serial that is
   not 15 digits with a valid Luhn check digit: 14 digits is the MEID on the label (the IMEI without its check digit), 12 / 13 the
   UPC / EAN, one wrong digit fails the check. The message says which. Serials with letters (Mac, iPad) are not affected.
2. The camera also ignores a 15-digit read whose check digit is wrong.

## D125 — The kind of number follows the product: IMEI for iPhone / iPad Cellular / Watch Cellular, a serial for Mac / iPad Wi-Fi / Watch GPS (2026-11-10)

The shops' rule for what STOCK scans (it is what FileMaker keeps for the unit):

1. `serialKindOf(category, names...)` (server and stock screen): category `iPhone` → `imei`; `iPad` / `Watch` → `imei` when the
   product, model or SKU name says "Cellular" / "Cell" (warroom writes "Wi-Fi + Cellular", "GPS + Cell"), else `serial`; `Mac` →
   `serial`; anything else (AirPods, HomePod, accessories...) → no rule beyond D124.
2. `imei`: digits only, then D124 (15 digits, valid check digit; 14 = MEID). `serial`: starts with a letter A-Z, 8-20 letters and
   digits (a Mac label's "S" + serial passes). The wrong kind is refused with a message naming the product group and the barcode to
   scan, on a per-unit scan and on a `send` with a list; the camera only takes the kind the product carries (an iPhone box's serial
   barcode is passed over).
3. The test catalog (iPhones) now uses made-up IMEIs; tests about letter serials move their products to `Mac`.
4. Not done yet: pushing the scanned serials to the shops' per-branch Google Sheets (needs the sheets, their layout and an access
   method from the owner).

## D126 — FileMaker script set v4: one bundle, and PayBy follows the SES payment method name (2026-11-10)

The owner asked for one latest version of the FileMaker scripts instead of v3.x pieces.

1. `docs/agents/fmp-scripts/` v4 = `ses_v4` (v3.4: release and revision, D123) + `ses_fail_v4`, `ses_report_bill_v4`,
   `ses_report_cancel_v4` (unchanged from v3 / v3 / v1.1, renamed so the set has one number) + `README-v4-TH.txt` (one install guide:
   fields, scripts, config, where to call, screen, answers, test steps).
2. **PayBy by method name.** v2-v3.4 filled `PayBy` from `paymentTypes` (seven broad types), so SPayLater, UFund, Kashjoy... all became
   "อื่นๆ", while the FileMaker team maps by the SES method name. `ses_v4` reads `payments` and looks each name up in `$PAYBY_MAP`
   (config, one "SES name=FMP PayBy" per line; five filled from the old types, the rest for the FileMaker team). A name with no entry
   goes into PayBy as it is and the answer warns `UNMAPPED_PAYMENT` ("ยังไม่ได้จับคู่ PayBy: ..."), shown in SES. SES still sends
   `paymentTypes`; nothing changes in SES.
3. **v4.1 (the FileMaker team, 2026-11-10):** `pos_front_sale_tmp` is only a draft (customer and payments); the real bill is created in
   `pos_front_sale` when the cashier confirms. So a release always deletes the draft and its lines (`$RELEASE_MODE` is gone); a draft
   that is no longer there while `ses::sale_id` still points to it means the bill was confirmed (or deleted by hand): nothing is
   touched, no new draft is opened, the answer is `BILL_CONFIRMED` (error, shown in "ออเดอร์ที่ต้องดู"). The SES note goes to the
   field named in `$NOTE_FIELD` (`Set Field By Name`; default `pos_front_sale_tmp::ses_note`, the screen's Comment field suggested so
   the note follows the confirmed bill).

## D127 — Credit card options: card type selection for Full Credit Card and installment months for 0% Credit Card (2026-11-10)

Owner instruction via `/grill-me`: when staff pick "Full Credit Card" or "0% Credit Card", an option to choose 1 card type is displayed. For "0% Credit Card", the supported installment months are displayed underneath for selection. Both card types and their installment months are managed by ADMIN in Admin → ช่องทางชำระเงิน (Payment Methods).

1. **Card Options Model & Admin Management:**
   - `PaymentCardOption`: `id`, `paymentMethodId` (FK to `PaymentMethod`), `name` (unique per method), `active` (boolean), `position` (int), `installmentMonths` (JSON array of integers, e.g. `[3, 6, 10]`, or `null` for full payment).
   - In Admin → ช่องทางชำระเงิน (`PaymentMethodsPanel`), a "ตั้งค่าบัตร" button opens a modal to manage card types for `Full Credit Card` and `0% Credit Card`: add new cards, rename (applies to future selections; historical `SessionPayment.cardType` snapshots stay unchanged), toggle active/inactive, reorder (via drag-and-drop handle or up/down arrows), delete, and configure supported installment months per card.
   - Migration `202611100004_payment_card_options` seeds popular Thai bank cards (KBank, SCB, KTC, BBL, Krungsri, TTB, UOB, CardX, First Choice) with default 0% installment months `[3, 6, 10]`.

2. **Session Selection & Validation:**
   - In `SelectionEditor`, selecting `Full Credit Card` renders choice chips for active card types (1 choice required).
   - Selecting `0% Credit Card` renders choice chips for active card types, and when a card is selected, renders choice chips for its supported installment months (1 choice required).
   - `paymentsAreValid(payments, paymentDetails)` enforces that if `Full Credit Card` is picked, a card type is required; if `0% Credit Card` is picked, both card type and installment months are required before proceeding to review/confirm.

3. **Storage & Integration Safety:**
   - `SessionPayment` gains optional `cardType` (string) and `installmentMonths` (integer).
   - `orderView` continues to send base method names in `payments` (e.g. `'Full Credit Card'`, `'0% Credit Card'`) and standard types in `paymentTypes` (e.g. `'บัตรเครดิต'`, `'บัตรเงินผ่อน'`), maintaining 100% compatibility with FileMaker script set v4 (`$PAYBY_MAP`, D126) and POS bills.
   - In Summary, Receipt, and Session Logs, payments are formatted with details, e.g. `Full Credit Card (KBank)` and `0% Credit Card (SCB 10 เดือน)`.

## D128 — Required 3-way receipt type replacing single Tax Invoice toggle (2026-11-11)

Supersedes the `taxInvoice` checkbox part of D122 via `/grill-me`: instead of a boolean "ต้องการใบกำกับภาษี" toggle, staff must explicitly pick one receipt type (no default) before reviewing or confirming a purchase:

1. **Receipt Type Options (`ReceiptType` enum):**
   - `TAX_CORPORATE` — **ใบกำกับภาษีในนามนิติบุคคล**
   - `TAX_INDIVIDUAL` — **ใบกำกับภาษีในนามบุคคล**
   - `SIMPLIFIED` — **ใบเสร็จอย่างย่อ**
   - **No default & required:** Staff must select one of the 3 options before advancing from `SelectionEditor` to Summary or calling `POST /sessions/:id/confirm` (both UI `workflow` validation and `confirmPurchase` API enforce this).
   - **Type-only handoff:** No extra customer tax ID, company name, or address fields are collected in SES; cashier/POS handles details at billing.
2. **VAT Refund stays independent:** `ต้องการ VAT Refund` (`vatRefund`) remains an optional, independent checkbox that can be combined freely with any receipt type.
3. **Persistence & Outbound (`orderView`):**
   - Added nullable `receiptType` (`ReceiptType?`) on `CustomerSession` (migration `202611110001_receipt_type`); historical pre-D128 rows retain `null`. `rebuy` copies `receiptType`, `vatRefund`, and `taxInvoice`.
   - `orderView` carries `receiptType` (`'TAX_CORPORATE' | 'TAX_INDIVIDUAL' | 'SIMPLIFIED' | null`) while continuing to send `taxInvoice: boolean` (true when `TAX_CORPORATE` or `TAX_INDIVIDUAL`, with boolean fallback for pre-D128 sessions) for compatibility with existing POS / FileMaker consumers.
4. **Display:**
   - **Queue cards & session header (`StaffWorkspace`):** Right-aligned badge appears only when a Tax Invoice type is chosen (`🧾 นิติบุคคล` / `🧾 บุคคล`), keeping `ใบเสร็จอย่างย่อ` clean on compact cards (`✈️ VAT` remains when `vatRefund` is enabled).
   - **Summary & Session Logs:** Always show the full receipt type label for all 3 options (`ใบกำกับภาษีในนามนิติบุคคล`, `ใบกำกับภาษีในนามบุคคล`, `ใบเสร็จอย่างย่อ`), plus `VAT Refund` when selected.

## D129 — FileMaker script set v4.2 and the SES side of a code review of v4.1 / D127 (2026-11-11)

A Codex review of the v4.1 script set and the FileMaker integration (owner asked for it before sending v4.1 to the FMP team) found:

1. **`BILL_CONFIRMED` never recovered.** When the draft (`pos_front_sale_tmp`) is gone because the cashier confirmed it into a real bill
   (`pos_front_sale`), v4.1 answered `BILL_CONFIRMED` without touching the `ses` record (still `DONE`, `sale_id` kept), so every later
   send took the release path again and answered the same, never opening a new draft. v4.2 looks the real bill up by `ses_id`
   (`$REAL_BILL_SQL` = all, `$REAL_BILL_ACTIVE_SQL` = not voided, which the FMP team fills in): **ACTIVE** = no new draft (no double
   bill), the order's round is remembered and the next send checks again; **VOIDED** = carry on (release answers
   `NOTHING_TO_RELEASE`, a new round opens a new draft); **UNKNOWN** (active query not set, no `ses_id` on the real bill, SQL error) =
   answer `BILL_CONFIRMED` (`realBill` in the result) and, with `$UNKNOWN_REOPEN = 1` (default), free the record (`RETURNED`, no
   `sale_id`) so the next send opens a draft (`0` = keep blocking until the real bill can be checked). A configured active query that
   fails (`"?"`) is **ERROR**: `RELEASE_FAILED`, nothing touched.
   A cancelled order closes the record (`CANCELLED`) in every case. A new STOCK round does not raise `ses_rev` on this path, so an
   ADMIN's "ส่งซ้ำ" of the same round after the real bill is voided is not answered `STALE`.
2. **`PROCESSING` had no expiry**: a run that stopped after marking the record answered `IN_PROGRESS` forever. v4.2 treats a
   `PROCESSING` older than `$PROCESSING_TIMEOUT_MIN` (5) minutes as stopped and carries on (warning `STALE_RUN_RECOVERED`); the bill and
   the `DONE` mark are one transaction, so a stopped run leaves no draft.
3. **A send-back during an unfinished send** could be overtaken by the older run re-creating the draft. v4.2: a release while another run
   is fresh in `PROCESSING` answers `IN_PROGRESS`. The run's start time (`$runAt`, written to `status_at` with `PROCESSING`) is its
   ownership token: inside the bill transaction the script opens (locks and refreshes) the `ses` record first and reverts with 5009 if it
   is no longer `PROCESSING` with that `status_at` (answered `STALE`, no `ses_fail`, so a newer run's state is not overwritten); a record
   locked by another run reverts with 5008 (answered `IN_PROGRESS`). **SES** now sends a message again on its normal back-off when the script answers
   `{ok:false, code:"IN_PROGRESS"}` (`scriptIsBusy`), instead of filing it as a final error.
4. **ExecuteSQL errors were guessed**: a failed customer lookup (`"?"`) became "new customer" (an unlinked draft), a failed branch lookup
   `WRONG_BRANCH`, and the sold/held count compared `"?"` as text. v4.2 answers `QUERY_FAILED` / `SN_CHECK_ERROR`.
5. **A wrong `$NOTE_FIELD`** was hidden (later steps reset `LastError` before the transaction's check). v4.2 checks right after the write
   and reverts the bill with the field's name (custom errors 5004-5007 for the note and the optional fields below).
6. **Card, months and receipt type did not reach FileMaker.** `orderView` adds `paymentDetails` (`method`, `type`, `cardType`,
   `installmentMonths`, `label`) and `receiptTypeLabel` (D128's Thai label); `payments` / `paymentTypes` are unchanged. v4.2 appends the
   card labels, the receipt label and "VAT Refund" to the draft's note, and writes mapped values (`$RECEIPT_MAP`, `$CARD_MAP`) into
   `$RECEIPT_FIELD` / `$CARD_FIELD` / `$INSTALLMENT_FIELD` when the FMP team names them (empty = note only). The owner's call: send
   everything with labels and maps, the FMP team decides where it goes.
7. **D127 was enforced only in the browser.** `confirmPurchase` now refuses a `Full Credit Card` payment without a card, a `0% Credit Card`
   without card and months, a card ADMIN does not offer (or switched off) for that method, or months the card does not support.
8. **D125 web/API mismatch**: the web classified IMEI vs serial from the SKU name in place of the model name; when only the model name says
   "Cellular" the two disagreed. The web now passes the model name too (`Product.modelName`), the same inputs as the server.
9. **Order page wording** for the release answers (`RELEASED`, `NOTHING_TO_RELEASE`, `BILL_CONFIRMED`, `BILL_IN_USE`, `RELEASE_FAILED`) and
   `QUERY_FAILED` tells the cashier what to do instead of "FileMaker ไม่รับ … แจ้ง ADMIN".

**v4.3 (same day, after the FMP team's answers).** The FMP team confirmed: the real bill in `pos_front_sale` carries `ses_id`; both
`pos_front_sale` and `pos_front_sale_tmp` have `status`, which is `cancel` when cancelled; the sales screen's Comment box is the `comment`
field on both tables; receipt type, card and installment months already exist in FileMaker (field names not given yet). So v4.3:
`$NOTE_FIELD = "pos_front_sale_tmp::comment"` (no `ses_note` field needed); `$REAL_BILL_ACTIVE_SQL` counts real bills of the `ses_id`
whose `status` is empty or not `cancel` (case-insensitive); a draft the cashier cancelled (`status = cancel`) is released like a `hold`
draft (lines and draft deleted, SNs free) in place of `BILL_IN_USE`; and an ADMIN resend of the same round after the cashier cancelled the
draft opens a new draft in place of `ALREADY_DONE`. `$UNKNOWN_REOPEN` stays 1: with the query set, `UNKNOWN` only means no real bill
carries this `ses_id` (the draft was deleted in FileMaker), where opening a new draft is safe. `$RECEIPT_FIELD` / `$CARD_FIELD` /
`$INSTALLMENT_FIELD` and the maps wait for the field names and values.

## D130 — A switch for what reaches U POS (FileMaker): production / off / UAT (2026-11-12)

Owner: "ทำระบบเปิด ปิด ที่ยิงเข้า upos จริงให้หน่อย เพราะตอนนี้เข้า FMP จริงเลย หรือสามารถเข้าเซิฟ UAT ได้ไหม". Until now the only way
to stop SES from opening held bills in the real FileMaker was to remove `FMP_*` in Coolify and restart; every test order opened a real
draft. Answers chosen by the owner the same day:

1. **ADMIN switch, three modes** (Admin → ส่งไป FileMaker; `Setting` row `fmpPushMode`, `PUT /api/admin/fmp/mode`, ADMIN only, logged
   in the FileMaker log as `mode`): `production` = as before (the default, also when no row), `off` = nothing leaves SES, `uat` = the test
   FileMaker set by `FMP_UAT_HOST` / `FMP_UAT_DATABASE` / `FMP_UAT_USER` / `FMP_UAT_PASSWORD` (layout, field and script default to
   production's, `FMP_UAT_LAYOUT` / `_FIELD` / `_SCRIPT` override). A mode whose server is not set is refused (400). Everybody reads the
   mode (`GET /settings` → `fmpPushMode`) and the stock screen shows a red notice while it is not `production`.
2. **While off, an order sent to the cashier is not sent, ever**: its message is kept as `status = skipped`, `target = NONE`, with the
   reason in `lastError` and a `skipped` row in the log, and it does not go when the switch comes back on (so a test order never reaches
   production later). The order shows "ไม่ได้ส่งเข้า U POS" and appears in "ออเดอร์ที่ต้องดู" after 30 min like any order with no
   bill; the cashier keys the bill in U POS, or ADMIN uses "ส่งซ้ำ" (a fresh message in the current mode) or closes the sale. Messages
   queued **before** the switch went off wait (the worker sends nothing while off) and go when it is back on: they were real orders.
3. **Each message keeps its target** (`FmpOutbox.target`, migration `202611120001_fmp_outbox_target`, default `PRODUCTION`): a FileMaker
   record id belongs to one server, so a later send of the same order only updates a record of the same target (never a production
   record id on the UAT server). A message whose server is no longer set fails and retries; it never falls over to the other server.
4. **A release goes where the held bill is**: a send-back or a cancel (D123) goes to the target of the order's last message that was not
   held back, whatever the switch says now, so a test never leaves a real draft behind. An order only ever held back queues nothing on a
   send-back or cancel (it has no draft anywhere). While off, a release is held back too (logged); ADMIN resends it when back on.
5. **UAT messages carry `test: true`** (the production ones `false`, as before). The `ses` script has `$ALLOW_TEST`; the FMP team is asked
   to set it to 0 on production (a stray test message is then refused with `TEST_NOT_ALLOWED`) and 1 on the UAT copy.
6. **The test FileMaker does not exist yet.** SES is ready for it; the FMP team (KoB) is asked for a copy of UFService (for example on
   fms4) with the `ses` layout and the v4 scripts, a Data API account for SES, and, if FileMaker should report back to SES, the same
   callback / POS keys (its reports then change the test orders on the one SES, which has no UAT of its own).


## D140 — A queue card shows when the order's FileMaker side needs a person (2026-11-17)

(D131–D139 are taken by the walk-in work on `develop`, not on `main` yet.)

Owner, after cancelling the held bill of queue 008 in FileMaker (UAT): the Staff list still showed the card with the green
`SENT_TO_CASHIER` tag, so nothing told it apart from the orders going fine ("น่าจะต้องให้มีอะไรบ่งบอกบ้างไหม เช่น กรอบสีแดง หรือ
พื้นหลังสีแดงอ่อน"). Chosen the same day (option B of three mock-ups):

1. **Which orders**: exactly the problems in Admin's "ออเดอร์ที่ต้องดู" (SES-10 / D116), by one rule in the API
   (`fmpAttentionKind`, `apps/api/src/fmp/fmp.service.ts`; each order's `fmp.attention`): the order's latest FileMaker message failed,
   is still waiting to go after 10 minutes, FileMaker answered with an error (refused a serial, cancelled the held bill, could not take
   the draft out), or the bill opened without some serials (the cashier scans them in). A failed delivery wins over any answer on the
   row. A later good message clears it. (First cut read the tone of `fmpStatusText` in the browser and missed the stuck and
   missing-serial orders, and a failed delivery that had a callback report; found in review the same day.)
2. **How**: the card gets a light red background and red border, and a short red tag with a warning icon replaces the state tag
   (`FMP ยกเลิกบิลพัก`, `FMP ยกเลิกบิลที่ชำระแล้ว`, `FMP เอาร่างบิลออกไม่ได้`, `FMP ไม่รับ`, `ส่ง FMP ไม่สำเร็จ`, `ส่ง FMP ค้าง`,
   `บิล FMP ขาด SN`); hovering the tag shows the
   full line. A selected card keeps the red background and takes the selection's border. The full message and what to do stay in the
   order's summary.
3. **Wording**: a held bill cancelled in FileMaker is not an SES cancel (D121): the order is still open and can be sent again, so the tag
   says "FMP ยกเลิกบิลพัก", never just "ยกเลิก". Staff then resends (ADMIN) or cancels the order in SES.
4. **Where**: the Staff session list, and the Stock queue where the tag only takes the place of the plain state tag (an item change, a
   cashier send-back or a missing item keeps its own tag, and then the card is not tinted). The list's `fmp` gains `attention`.
5. **Not decided**: the "ปิดการขาย (แทน U POS)" button still shows on an order whose held bill FileMaker cancelled. Whether to hide it or
   warn first is open (`docs/open-questions.md`).

## D141 — A FileMaker message stays with its round and its FileMaker; a release is never lost (2026-11-17)

Owner asked for a second review (Codex) of the FileMaker work (D123 send-back / cancel, D129, D130 the switch) and then "fix it all".
None of this is the everyday path: each needs a time-out or two things happening at once. What changed:

1. **`off` is asked before every message.** The worker read ADMIN's switch once per round (up to 20 messages); switched off mid-round,
   the rest still went. Now nothing more leaves SES after the switch.
2. **An old "open a bill" is not sent once the order left the cashier.** A message that waited (a retry, or the switch was off) while the
   order was sent back to stock or cancelled is kept as `superseded` and never sent; before, it opened a held bill for an order that was
   no longer at the cashier, and nothing took that bill away.
3. **A release (send-back / cancel) goes to every FileMaker that may hold the order's bill, and is never dropped.** It used to follow
   the order's latest message only: an order sent to the test FileMaker and then to the real one (or the other way round) left a held
   bill behind. And it was skipped for good while the switch was off or the target's settings were missing. Now: the FileMaker used
   last is always told; an earlier one while the last thing it got was a bill to open. While the switch is off the release waits in
   the queue and goes when ADMIN switches back on (this narrows D130 "off = held back, never sent later" to new orders: a bill that
   already exists must still be taken away); with the target's settings missing it fails in the open, where ADMIN can send it again.
4. **One record per order, also after a lost answer.** If FileMaker opened the bill but the answer was lost (time-out), the next
   message of the order (the release) made a second, empty record and the script answered "nothing to release". SES now looks the
   order up by its reference before creating whenever an earlier try of any of its messages may have reached FileMaker (also after
   ADMIN's "ส่งซ้ำ" of a failed message, which reset the count D96 relied on).
5. **"Already done" on the retry of the same message is its success**, not an error telling the cashier to cancel the held bill. It
   stays an error when a later message (ADMIN's resend with other serials) finds the bill of an earlier one.
6. **ADMIN's resend cannot "take the bill away" of an order no FileMaker ever got** (409). Before, FileMaker noted round 1 as
   returned and then refused STOCK's first real send of round 1 as stale.
7. **A report that names only the order never hides the script's own error.** On the callback door, a report with `reference` and
   no `outboxId` that is not itself an error is logged but does not replace the error the `ses` script answered for the order's
   latest message (an old "done" arriving late used to clear "the held bill could not be taken away" from the order and from
   "ออเดอร์ที่ต้องดู"). Reports on the callback door still replace each other, the latest wins (D90).
8. **The test FileMaker can have its own keys**: `POS_UAT_API_KEY` and `FMP_UAT_CALLBACK_KEY` (optional, 32 characters at least).
   When set, SES knows which FileMaker calls: a bill reported by the test FileMaker is refused (409) for an order that is in the real
   one and the other way round, and a callback only lands on a message that went to the calling FileMaker. Unset = both share the one
   key and SES cannot tell them apart, as before. **Not set on production yet** (owner's step: the keys go into Coolify and into the
   UAT file's `ses_report_bill` / `ses_report_cancel`).
9. **An edit and a confirm of the same order go one after the other.** `updateSelection` takes the row lock `confirmPurchase` takes,
   and the confirm checks the order again under it, so D129's card check cannot be passed with a selection saved a moment later.
10. **The stock screen's banner follows the switch**: asked again every minute (it was read once when the screen opened).

Known and left open: a bill report (`/integrations/pos/bills`) carries the order's reference but not the round, so a report of an
earlier round's bill that arrives after a new round was sent is taken for the current round. SES cannot tell from what FileMaker
sends today (a bill confirmed in round 1 may rightly be the one paid in round 2), see `docs/agents/hazards.md` H-41.
## D131 — Staff Walk-in Step 1 "Customer Interest" Pre-filling Product Selection (2026-11-13)

Owner instruction via `/grill-me`: "เพิ่มในขั้นตอนแรกของ staff เป็นหน้า ลูกค้าสนใจอะไร โดยเลือกสินค้าแบบตอนเลือกสินค้าหลัก และเมื่อเข้าสู่หน้า เลือกสินค้าข้อมูลนั่นจะต้องใส่ในหน้านี้ให้แล้วไม่ต้องกดเลือกใหม่"

1. **Two-Step Walk-in Flow:**
   - **Step 1: ลูกค้าสนใจอะไร (Customer Interest):** Staff selects the category (iPhone, iPad, Mac, Watch, etc.) and specific SKU (Model, RAM, Storage, Colour) using the standard product catalog picker. Only in-stock items (`stock > 0`) can be selected. Selecting 1 main product is required before proceeding to Step 2.
   - **Step 2: กรอกเบอร์โทรศัพท์ (Customer Phone):** Shows a summary card of the chosen product with an option to go back ("ย้อนกลับ" / "เปลี่ยนสินค้า") to adjust the selection. Staff enters the customer's phone number and clicks "เริ่มบริการ".
2. **Automatic Pre-fill in Product Selection:**
   - The session is created directly with the chosen product in `items` (`SessionItem`).
   - When entering the Product Selection screen, the product is already populated in the order items without requiring re-selection.
   - Staff retains full flexibility to modify, delete, or add additional products/accessories as normal.
3. **Progress Stepper Updated to 6 Steps:**
   - 1. ลูกค้าสนใจอะไร (Done upon walk-in)
   - 2. กรอกเบอร์โทร (Done upon walk-in)
   - 3. เลือกสินค้า (Active during product selection)
   - 4. ตรวจสอบยืนยัน (Active during review)
   - 5. ฝ่ายคลัง (Active while in stock)
   - 6. แคชเชียร์ (Active while at cashier)
4. **Data Recording & Export:**
   - Initial interested product is recorded in `SESSION_CREATED` event metadata (`interestedSkuId`, `interestedProduct`) for audit and conversion analytics.
   - A new column "สินค้าที่สนใจในขั้นตอนแรก" is added to the CSV export under category 2 (ข้อมูลสินค้าและอุปกรณ์).

## D132 — Walk-in Multi-Product Interest Selection (Up to 3 Items) and Redesign (2026-11-13)

Owner instruction via `/grill-me`: "ปรับ design ส่วน เลือกสินค้าที่ลูกค้าสนใจ ลูกค้าสนใจอะไร ให้เรียบร้อย สวยงาม พร้อมเลือกได้สูงสุด 3 สินค้า"

1. **Selection Capacity & Rules:**
   - Staff can select 1 to 3 distinct main products (`skuIds`, maximum 3 items).
   - Duplicate SKUs are disallowed to prevent redundant entries; multiple items are intended for model/color comparison or multi-device interests (e.g. iPhone + Apple Watch).
2. **Two-Section Redesigned Layout:**
   - **Top Section (Selected Interested Products):** Shows a clean counter badge ("สินค้าที่สนใจ (X/3 รายการ)") and cards displaying each chosen item's category thumbnail, model name, spec chips, SKU code, stock badge, and a remove (trash) button. An empty state prompt guides staff when 0 items are added.
   - **Bottom Section (Product Picker):** Shows category tiles and `SkuPicker`. Selecting a spec previews the candidate item with a "+ เพิ่มในรายการที่สนใจ (X/3)" button. Duplicate SKUs and out-of-stock items are flagged and blocked from being added. When 3 items are reached, adding is paused with a clear notice until an item is removed.
3. **Session Creation & Pre-fill:**
   - `POST /sessions` accepts `skuIds?: string[]` (and `skuId?: string` backward compatible).
   - All selected products (1–3 items, quantity 1 each) are created as `SessionItem`s on the session and pre-fill into the Product Selection screen upon entry.
   - In `SESSION_CREATED` event metadata, `interestedSkuIds`, `interestedProducts`, and `interestedProduct` (joined by `; `) are recorded.
   - In CSV export, the "สินค้าที่สนใจในขั้นตอนแรก" column lists all selected products separated by `; `.

## D133 — Explicit Colour Selection, Out-of-Stock Interest Tracking, Session Creation at Step 1, and Stepper Pill Layout (2026-11-13)

Owner instruction via `/grill-me`:

1. "ขึ้นสีให้กดก่อน ถึงจะเหลือ ต่อให้จะเหลือสีเดียวก็ตาม ต่อให้สินค้าหมดก็ต้องกดได้ แต่มีแจ้งว่าสินค้าหมด เพื่อเก็บไว้เป็นประวัติว่ามีลูกค้าสนใจ"
2. "ด้านบนแสดงส่วน stap แบบในภาพทุก step"
3. "Session เริ่มตั้งแต่กด ถัดไป จาก step 1 โดยใช้เลข SES-YYYYMMDD-00001 เรียงไปเรื่อยๆ ก่อนมีเบอร์โทร หรือ เลขคิว"
4. "หน้า เลือกสินค้า ตอน เลือกสินค้าหลัก ให้กดเลือกสีก่อน ถึงเพิ่มอัตโนมัติ ถึงจะมีสีเดียวก็ขึ้นให้กดก่อน เพื่อจะได้รู้ว่าสินค้าเหลือสีเดียว"
5. "เลือกสินค้า เมื่อเลือกครบแล้ว ให้เพิ่มลงใน สินค้าที่สนใจ อัตโนมัติ ไม่ต้องมากด เพิ่มในรายการที่สนใจ อีกครั้ง"
6. "สินค้าที่แสดงทั้ง 8 หมวดมหู่ให้แสดงแถวละ 4 ถ้าเป็น mobile แสดงเป็น 3 กรอบมนมีระยะหว่างระหว่างแต่ละอัน เท่ากันและขนาดกรอบเท่ากัน ข้อความ ไม่มีสินค้า เป็นอีกบรรทัด"

Decisions:

1. **Explicit Colour Selection Required (No Auto-Pick for Single Colour):**
   - In both Step 1 ("ลูกค้าสนใจอะไร") and Step 3 ("เลือกสินค้า"), choosing a model or storage never auto-settles the colour chip even if only one colour exists (`settleChoice(..., false)`).
   - Staff must explicitly click the colour chip so they are clearly aware of the remaining colour and its stock status.
2. **Auto-Add Upon Colour Click:**
   - Once the colour is explicitly clicked by staff, the SKU is auto-added immediately:
     - In Step 1: Added to the interested items list (up to 3 items) without requiring a second click on "+ เพิ่มในรายการที่สนใจ".
     - In Step 3: Added directly to `selection.items` without requiring "+ เพิ่มลงในรายการ".
3. **Out-of-Stock Interest Tracking & Guardrails:**
   - In Step 1, out-of-stock colours are clickable (`allowOutOfStock=true`) and show a "สินค้าหมด" badge. This allows staff to capture customer interest for inventory/conversion tracking in `SESSION_CREATED` events and CSV reports.
   - In Step 3, out-of-stock colours cannot be clicked to add (`allowOutOfStock=false`).
   - If an out-of-stock item chosen in Step 1 is pre-filled into Step 3, it displays a "สินค้าหมด" badge and a warning notice. Advancing to review and confirming to stock is blocked until the item is replaced or deleted.
4. **Session Creation at Step 1 "ถัดไป":**
   - Clicking "ถัดไป" from Step 1 immediately generates the session with daily running reference `SES-YYYYMMDD-00001` before customer phone or queue number exists (`POST /sessions` with optional `phone`).
   - The session enters Step 2 ("กรอกเบอร์โทร").
   - Clicking "เริ่มบริการ" saves the validated phone via `updateSelectionApi` and transitions to Step 3.
5. **Universal Stepper Pill Layout Across All Steps:**
   - The 6-stage progress stepper (`stages`) is rendered at the top of the main panel on every step (Step 1, Step 2, and Steps 3–6).
   - Styled matching the pill design:
     - Done step: Mint background (`#f0fdf4`), green border (`#86efac`), dark green text (`#166534`), white circle with green checkmark `(✓)`.
     - Current step: Teal background (`#f0fdfa`), teal border (`#5eead4`), dark teal text (`#0f766e`), solid teal circle (`#0abab5`) with white step number.
     - Upcoming step: White background, light grey border (`#e2e8f0`), slate text (`#64748b`), outline circle with grey number.
6. **8 Category Cards Grid:**
   - 4 per row on desktop/tablet, 3 per row on mobile (<=640px).
   - Equal dimensions, equal gap, rounded corners (12px desktop / 10px mobile), and "ไม่มีสินค้า" on its own separate line.

## D134 — Customer Currently Used Apple Devices Survey Step (7-Step Workflow) (2026-11-13)

Owner instruction via `/grill-me`: "เพิ่ม step 2 เป็น 'ลูกค้าใช้สินค้า Apple อะไรอยู่บ้าง' แล้วขยับ กรอกเบอร์ลูกค้าเป็นต้นไป ไปที่ step 3 ไปเรื่อยๆ เลือกเป็นหมวดหมู่ก็พอไม่บังคับให้กรอกรายละเอียด"

Decisions:

1. **7-Stage Workflow Order (`stages`):**
   - 1. ลูกค้าสนใจอะไร
   - 2. สินค้า Apple ที่ใช้ (Stepper pill label: "สินค้า Apple ที่ใช้", page title: "ลูกค้าใช้สินค้า Apple อะไรอยู่บ้าง")
   - 3. กรอกเบอร์โทร
   - 4. เลือกสินค้า
   - 5. ตรวจสอบยืนยัน
   - 6. ฝ่ายคลัง
   - 7. แคชเชียร์
2. **Step 2 "ลูกค้าใช้สินค้า Apple อะไรอยู่บ้าง" (Survey Screen):**
   - Shows active session reference (e.g. `SES-20261113-000001`) and interested products summary cards from Step 1.
   - Multi-select category options (`customerAppleCategories`): `iPhone`, `iPad`, `Mac`, `Apple Watch`, `AirPods`, `Apple TV / HomePod`, `อุปกรณ์เสริมอื่น ๆ`, and `ยังไม่เคยใช้สินค้า Apple`.
   - Selecting "ยังไม่เคยใช้สินค้า Apple" clears specific device selections; selecting any device clears "ยังไม่เคยใช้สินค้า Apple".
   - Navigation:
     - Right button: "ถัดไป (กรอกเบอร์โทร)" (records devices and transitions to Step 3).
3. **Step 3 "กรอกเบอร์โทร" (Customer Phone Input Screen):**
   - Shows reference, interested products summary, and Apple devices surveyed in Step 2.
   - Validates customer phone before moving to Step 4 ("เลือกสินค้า").
4. **Data Storage & Reports:**
   - Saved in session event metadata under `SESSION_CREATED` (`metadata.currentAppleDevices: string[]`).
   - Supported in `CreateSessionDto` and `UpdateSelectionDto` as `currentAppleDevices?: string[]`.
   - Exported in Session Logs CSV under Category 2 ("ข้อมูลสินค้าและอุปกรณ์") as "สินค้า Apple ที่ลูกค้าใช้อยู่" (joined by `; `).
   - Displayed in Order & Payment Summary card under "ข้อมูลลูกค้า & ผู้ให้บริการ".

## D135 — Swapped Steps (Phone First, Apple Devices Second), Customer History Pre-fill, Not-Sure Option, and Mobile Stepper Bar (2026-11-16)

Owner instruction via `/grill-me`:

1. ส่วนของ step หากเป็นการแสดงใน mobile ให้แสดงรูปแบบ แบบในภาพ (ชื่อขั้นตอน + "ขั้นตอน X/7" + segmented bars)
2. step ลูกค้าใช้สินค้า Apple อะไรอยู่บ้าง? เพิ่มปุ่ม ไม่แน่ใจ / ไม่ได้ถาม ข้างๆ ยังไม่เคยใช้สินค้า Apple
3. สลับ step 2 กับ 3 ให้กรอกเบอร์ก่อน ค่อยถามถึง สินค้า Apple ที่ใช้ เพื่อให้สามารถดึงข้อมูลในระบบมาได้ ถ้ามีเบอร์นั่นมีในระบบ ให้ดึงข้อมูล สินค้า Apple ที่ใช้ มา แสดงเลย และสามารถแก้ไขเลือกเพิ่มหรือเอาออกได้

Decisions:

1. **7-Stage Workflow Order (`stages`):**
   - 1. ลูกค้าสนใจอะไร
   - 2. กรอกเบอร์โทร (Phone input)
   - 3. สินค้า Apple ที่ใช้ (Survey Apple devices)
   - 4. เลือกสินค้า (Product selection)
   - 5. ตรวจสอบยืนยัน (Confirmation / Review)
   - 6. ฝ่ายคลัง (Stock)
   - 7. แคชเชียร์ (Cashier)
2. **Customer Previous History Pre-fill:**
   - Added endpoint `GET /sessions/customer-history?phone=...` to find previous `currentAppleDevices` for the customer.
   - On submitting Step 2 ("กรอกเบอร์โทร"), if the customer's phone has existing device history, it is automatically pre-selected in Step 3 ("สินค้า Apple ที่ใช้").
   - Staff can see and freely add, edit, or remove categories before continuing.
3. **Survey Bottom Options in Step 3:**
   - Added `'ไม่แน่ใจ / ไม่ได้ถาม'` to `customerAppleCategories`.
   - Displayed side-by-side with `'ยังไม่เคยใช้สินค้า Apple'` below the 8 category cards. Both act as mutually exclusive single options that clear specific category cards.
4. **Mobile Stepper Design:**
   - On mobile screens (<=640px), `.progress` pills are hidden and replaced with `.mobile-stepper`:
     - Header: Current step name (bold) on left, "ขั้นตอน X/7" on right.
     - Bottom: 7 segmented progress bar lines with active steps in `#0f766e` and upcoming steps in `#e2e8f0`.
   - On desktop/tablet, the full pill stepper is preserved.

## D136 — Restored Step Order (Step 2 Apple Devices, Step 3 Phone) & Isolated Phone Draft Typing (2026-11-16)

Owner instruction via `/grill-me`:

1. สลับให้ สินค้า Apple ที่ใช้ เป็น step 2 และ กรอกเบอร์ เป็น step 3 เหมือนเดิม
2. ทำไมกรอกเบอร์พิมพ์ได้แค่เลขเดียวและไป step ต่อไปเลย

Decisions:

1. **7-Stage Workflow Order (`stages`):**
   - 1. ลูกค้าสนใจอะไร
   - 2. สินค้า Apple ที่ใช้ (Survey Apple devices)
   - 3. กรอกเบอร์โทร (Customer Phone input)
   - 4. เลือกสินค้า (Product selection)
   - 5. ตรวจสอบยืนยัน (Confirmation / Review)
   - 6. ฝ่ายคลัง (Stock)
   - 7. แคชเชียร์ (Cashier)
2. **Step Progression Guardrails:**
   - Step 2 is active while `!hasCompletedAppleDeviceSurvey`. Staff chooses devices and clicks "ถัดไป", saving `currentAppleDevices`.
   - Step 3 is active while `hasCompletedAppleDeviceSurvey && (!session.phone || session.phone.trim() === '')`.
3. **Fix Premature Step Advance on Phone Typing:**
   - Previously `handleUpdatePhone` called `onUpdateSession({ ...activeSession, phone: cleanPhone })` on every single keystroke. When typing 1 digit, `activeSession.phone` became truthy, causing the `!session.phone` check to immediately evaluate false and advance out of Step 3.
   - Fixed by keeping phone draft strictly in `phoneDrafts` state while typing. `session.phone` is now only committed to the session/backend when staff clicks "เริ่มบริการ" (`handleConfirmPhoneStep`).

## D137 — Mobile Chosen Product Name 2-Line Truncation & Out-of-Stock Badge (2026-11-16)

Owner instruction via `/grill-me`:

- หน้า สินค้าหลักที่เลือก ใน mobile ชื่อสินค้าหลักถ้าเกิน 2 บรรทัด จะเป็น ...

Decisions:

1. **Product Title 2-Line Clamp with Ellipsis (`-webkit-line-clamp: 2`):**
   - In `SelectionEditor.tsx`, the inline `display: inline-flex` on `<strong>` previously overrode CSS `-webkit-line-clamp: 2`, causing long product names to wrap into 4+ lines without truncation.
   - Fixed by isolating product title into `.chosen-item-title` with `display: -webkit-box`, `-webkit-line-clamp: 2`, `-webkit-box-orient: vertical`, `overflow: hidden`, `text-overflow: ellipsis`, and `title={itemName(item)}` for full name tooltip.
   - Wrapped text info inside `.chosen-item-info` with `min-width: 0; flex: 1; display: flex; flex-direction: column;` to guarantee proper flexbox text shrinking/truncation.
2. **Out-of-Stock Badge Placement on Mobile:**
   - Moved the "สินค้าหมด" badge from inline with the title into `.chosen-item-sub` alongside the SKU (`<small>{item.product.sku}</small>`).
   - This ensures the product title has the full card width across its 2 lines without getting crowded out by the badge.

## D138 — Mobile Chosen Product Card: Top-Right 'X' & Compact Stepper (2026-11-16)

Owner instruction via `/grill-me`:

- ในจอ mobile ย้ายปุ่ม X ไว้มุมบนขวา ได้ไหม เพื่อให้ชื่อสินค้ามีพื้นที่แสดงมากขุ้น พร้อมลดขนาด .qty-stepper ลงหน้า

Decisions:

1. **Move Delete Button (`✕`) to Top-Right Corner on Mobile:**
   - Changed `.chosen-item` to `position: relative`.
   - On screens `<=640px`, `.chosen-item-remove` is positioned absolute at `top: 2px; right: 6px;` with `width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; font-size: 13px;`.
   - This moves the delete button higher to the top-right corner of the card and frees up horizontal space in the card for the product name.
2. **Compact Quantity Stepper on Mobile:**
   - Reduced stepper button size from `36x36px` to `28x28px`.
   - Reduced quantity value min-width from `36px` to `22px`.
   - Combined with removing `✕` from the flow, product title width on mobile increases by over 60px.

## D139 — Mobile Full-Width Buttons for "+ เพิ่มสินค้าหลัก" and "None / ล้างรายการ" (2026-11-16)

Owner instruction via `/grill-me`:

- หากเป็น mobile ให้ปุ่ม เพิ่มสินค้าหลัก None / ล้างรายการ ยาวเต็มจอ

Decisions:

1. **Full-Width Buttons on Mobile (`.mobile-full-btn`):**
   - Applied `.mobile-full-btn` to the "+ เพิ่มสินค้าหลัก" button under chosen products and "None / ล้างรายการ" button under accessories in `SelectionEditor.tsx`.
   - Under `@media (max-width: 640px)`, `.mobile-full-btn` expands to `width: 100% !important; display: flex !important; align-items: center !important; justify-content: center !important; text-align: center !important;`.
   - Desktop layout (>640px) remains unchanged with natural content width.


## D142 — Category Specification Templates and Dynamic SKU Attributes (2026-11-18)

Owner instruction via `/grill-me`: "เพิ่มการจัดการรายละเอียดสินค้าแต่ละประเภท ตอนนี้รายละเอียดดูจาก iPhone เป็นหลักทำให้พอเป็นกับสินค้าประเภทอื่นไมค่อยเหมาะสมเกิดเป็นรุ่นสินค้าที่เยอะเกินไป เช่น iPad จริงๆต้องมีแยกเป็น Wi-Fi และ Wi-Fi + Cellular แต่พอไม่มีทำให้ไป hardcode ที่สินค้าแต่ละตัว". Amends D72, D78, D79, and D125.

1. **Category Specification Templates.** Each Category can define an ordered list of specification templates (`Category.attributes` JSON), e.g. key, label, options, and required flag. Default templates are provided for standard Apple device lines:
   - `iPad`: การเชื่อมต่อ (connectivity: `Wi-Fi`, `Wi-Fi + Cellular`) → ความจุ (storage) → สี (color)
   - `iPhone`: ความจุ (storage) → สี (color)
   - `Mac`: RAM (memory) → ความจุ (storage) → สี (color)
   - `Watch`: ขนาดตัวเรือน (caseSize) → การเชื่อมต่อ (connectivity: `GPS`, `GPS + Cellular`) → สี (color)
   - `Accessories`: สี (color)
2. **SKU Attributes.** Each SKU stores its specifications in `ProductSku.attributes` (JSON), with legacy columns `color`, `storage`, and `memory` kept in sync for full backward compatibility.
3. **ERP Warroom Sync (Catalog Rules Version 7).** `CATALOG_RULES_VERSION` is raised to 7. `warroom-sync.service.ts` parses connectivity (`connectivityOf`: Wi-Fi, Wi-Fi + Cellular, GPS, GPS + Cellular) and case size (`caseSizeOf`), and strips them from iPad and Watch model names (`modelNameOf`). Redundant model rows from ERP (e.g. "iPad Air 11 M3 Wi-Fi" vs "iPad Air 11 M3 Wi-Fi + Cellular") merge into a single clean model (e.g. "iPad Air 11 M3"), re-filing existing SKUs and pruning orphaned empty models.
4. **Staff SkuPicker.** In `SkuPicker.tsx`, selection steps are rendered dynamically as Chips matching the Category's specification template. Any step with a single available choice is automatically taken. Final step shows available SKU options (colors) with stock status.
5. **Back Office Management.** `CategoriesPanel.tsx` includes a "สเปก" (Specs) modal where ADMIN can customize or reorder specifications per category, add new attributes, or restore default Apple templates. `ProductWorkspace.tsx` dynamically renders input and select fields matching the Category template when creating or editing SKUs.
6. **Serial and IMEI Validation (D125).** `serialKindOf` inspects `sku.attributes` (including `connectivity`) alongside model and SKU names, ensuring Cellular iPads and Watches are verified as IMEIs and Wi-Fi models as Serials even when the model name does not state Cellular.

## D143 — Central Color Palette Management & Free-Form SKU Attribute Values (2026-11-18)

Owner instruction via `/grill-me`:
1. "ส่วนของสเปกที่เป็นสี เมื่อดึงค่าจาก ERP มาแล้ว ให้สามารถกำหนด code สีของค่านั้นได้ เพื่อให้เมื่อนำไปใช้งานในการแสดงผลจะได้สีตามที่ต้องการ และเมื่อมการซิ้งก์ ERP ใหม่ ต้องไม่ทับหายไป"
2. "ค่าของตัวเลือกในสเปก ของรายการคุณลักษณะภายในแต่ละอันไม่เหมือนกัน ไม่ต้องมีการกำหนดในส่วนนี้ ให้ไปจัดการในสินค้าแต่ละตัว"

1. **Central Color Palette (`ProductColor`).**
   - Central table `ProductColor` (`id`, `name` UNIQUE, `hexCode`, `createdAt`, `updatedAt`) stores hex color codes mapped to color names.
   - Distinct color names synced from ERP or present on manual SKUs (`ProductSku.color`) are gathered dynamically.
   - ADMIN configures hex codes centrally in Admin Hub ("จัดการสีสินค้า (Color Palette)").
   - Because color codes reside in `ProductColor`, subsequent ERP sync runs (which touch only `Product`, `ProductModel`, and `ProductSku`) never overwrite or clear the color configurations.
2. **Category Specification Templates: Attributes without Hardcoded Options.**
   - Specification templates at Category level (`Category.attributes`) define attribute keys, labels, and required flags, without rigid `options` restrictions (as each product or model variant may offer different combinations).
   - In `CategoriesPanel.tsx`, the spec editor manages key, label, and required state.
3. **SKU Free-Form Text Entry with Auto-Suggest Datalist.**
   - In `ProductWorkspace.tsx`, SKU specification fields are rendered as free-form text inputs paired with HTML5 `<datalist>` populated dynamically with existing values from that product's SKUs.
   - Allows flexibility across different models while providing fast auto-complete to prevent typos.
4. **API and Admin UI.**
   - `ColorsModule` provides `GET /colors` (list with SKU counts and assigned hex codes), `GET /colors/map`, `POST /colors` (upsert with hex code validation), and `DELETE /colors/:id`.
   - Admin navigation sidebar includes a dedicated "จัดการสีสินค้า" sub-view (`ColorsPanel.tsx`) with search, filter tabs (All, Configured, Unassigned), visual color preview swatches, color picker, and quick inline saving.
5. **Elimination of Hardcoded Category Specification Constants.**
   - `DEFAULT_CATEGORY_SPECS` in NestJS `categories.service.ts` and `DEFAULT_SPECS` in React `catalog.ts` are completely removed.
   - Category specification templates are read 100% from the database column `Category.attributes`.
   - Initial templates are seeded into MySQL via migration `202611180001_category_and_sku_attributes`.
   - Categories without attributes configured simply show all SKUs directly in `SkuPicker` without forcing intermediate attribute steps.
   - The "คืนค่ามาตรฐาน" (Reset to default) button in `CategoriesPanel.tsx` is removed; all changes are managed directly by ADMIN.

## D144 — Apple Store-Style Product Configurator Layout in Web Tone (2026-11-18)

Owner instruction via `/grill-me`: "ต้องการการแสดงผลตอนเลือกรายละเอียดต่างๆแบบในภาพ แต่ให้ยังคงเป็นโทนสีของ web". Amends D74, D78, D142, and D143.

1. **Configurator Container Card (`.spec-config-box`).**
   - In `SkuPicker.tsx`, choosing a product model transitions the picker into a clean configurator card styled with rounded corners (`16px`), brand teal border (`1.5px solid #0abab5`), and card shadow.
   - Container header displays the chosen model name with a "เปลี่ยนรุ่น" button to allow staff to return to the model list at any time.
2. **Specification Step Headers.**
   - Each specification section displays `[Label]` alongside the selected value (e.g. `ตัวเรือน - อะลูมิเนียม`, `สี - Jet Black`, `ขนาดตัวเรือน - 42mm`, `การเชื่อมต่อ - GPS`).
3. **Adaptive Option Cards with Real-Time Stock Subtitle.**
   - Text specification attributes render as interactive cards (`.spec-option-card`).
   - Cards display the attribute value prominently, paired with real-time stock availability subtitle ("พร้อมขาย", "เหลือ X ชิ้น", "สินค้าหมด", "มีจำหน่าย").
   - Layout automatically adapts: 2 columns for <= 2 short choices (e.g. sizes, connectivity), and 1 column full-width for >= 3 choices or longer descriptive text (e.g. case materials).
   - Selected card is highlighted with `2px solid #0abab5` and light teal tint (`var(--primary-subtle)`).
4. **Circular Color Swatches with Active Ring.**
   - Color steps render as circular swatches (`.spec-swatch-circle`) using hex codes mapped from `ProductColor` (`/colors/map`).
   - Active selection displays a double ring outline in web brand teal (`.spec-swatch-ring`).
   - Hover and touch tooltips display color name and stock availability.
5. **Resolved SKU Footer.**
   - When all specification steps are completed and resolve to a single SKU, a summary footer inside the card shows the resolved SKU code and a stock status tag.

## D145 — Robust Warroom ERP Color Parsing & Attribute Separation (2026-11-18)

Owner instruction via `/grill-me`: "ทำไมสีบางอันติด - มาด้วย บางอันติดความจุมาด้วย 1TB บางอันติด with nano-texture glass". Amends D78, D80, D142, and D143.

1. **Root Cause Analysis.**
   - In Warroom ERP (`mart.stock_mv`), product colors frequently contain raw unnormalized strings:
     - Leading punctuation (e.g. `"- Space Black"`, `"- "`, `": Silver"`).
     - Storage capacities embedded in the color string without delimiters (e.g. `"1TB Space Black"`).
     - Display glass variations appended to color strings (e.g. `"Space Black with nano-texture glass"`).
   - The previous regex in `colorOf` only matched capacity followed by explicit separators (`/^(?:\d+GB|TB ... )+[-–·:]\s*/i`), failing on leading dashes alone, capacity without dashes, and display glass options.
2. **Nano-texture Glass Specification Separation (`display`).**
   - The `nano-texture glass` / `with nano-texture glass` designation represents a physical glass finish, not a color.
   - `parseColorField` extracts nano-texture and returns `display: 'Nano-texture Glass'`, leaving the `color` attribute clean (e.g. `'Space Black'`).
   - In `buildCatalog`, when any SKU in a product model has `display: 'Nano-texture Glass'`, peer SKUs without explicit glass specifications are automatically assigned `display: 'Standard Glass'` so staff can pick between standard and nano-texture glass in the configurator.
3. **Punctuation and Storage Stripping.**
   - Leading/trailing punctuation (`-`, `–`, `·`, `:`, `/`, spaces) is completely stripped.
   - Any embedded storage tokens (`1TB`, `512GB`, `16GB/512GB`) are removed from the color string.
   - If the SKU does not already have a storage attribute, the extracted capacity is used as a fallback for `attrs.storage`.
   - If the cleaned string is empty or contains only punctuation (e.g. `"-"`), the color becomes `null`.
4. **Database Cleanup and Catalog Rules Version 8.**
   - `CATALOG_RULES_VERSION` is incremented to 8 to trigger re-sync and catalog re-indexing.
   - Prisma SQL migration `202611180003_clean_product_colors/migration.sql` immediately cleans existing rows in `ProductSku` (`color`, `attributes`) and purges dirty/invalid color names from `ProductColor`.

## D146 — Discount Types and Customer Lead Source Acquisition Channels (2026-11-19)

Owner instruction via `/grill-me`:
1. "เพิ่มหลังประเภทใบเสร็จ ประเภทส่วนลด: ลูกค้าทั่วไป, enterprise, EDU, UNIDAYS, MED"
2. "เพิ่มหลัง Vat refund ลูกค้ามาจากช่องทางใด: Walk-in, Website UFicon, Facebook, Instagram, TikTok, LINE / LINE OA, ค้นหาใน Google, Influencer / KOL, เพื่อนหรือคนรู้จักแนะนำ, งานอีเวนต์ / บูธ / ออกร้าน, ใบปลิว / สื่อสิ่งพิมพ์, เป็นลูกค้าเก่า / เคยใช้บริการแล้ว"

1. **Mandatory Selection Without Initial Default.**
   - Both `discountType` and `customerSource` are mandatory (required) selections before staff can confirm an order.
   - Initial selection has no default value; staff must explicitly tap/select both options before the order review can be initiated (`reviewDisabled` on Web and `assertConfirmable` on NestJS API).
   - Rebuy sessions (`sessions.service.ts:rebuy`) automatically copy the previous session's `discountType` and `customerSource` as initial values for cashier/staff speed, while remaining editable.
2. **Options and Enums.**
   - **Discount Type (`DiscountType`):**
     - `GENERAL`: ลูกค้าทั่วไป
     - `ENTERPRISE`: enterprise
     - `EDU`: EDU
     - `UNIDAYS`: UNIDAYS
     - `MED`: MED
   - **Customer Source Channel (`CustomerSource`):**
     - `WALK_IN`: Walk-in
     - `WEBSITE`: Website UFicon
     - `FACEBOOK`: Facebook
     - `INSTAGRAM`: Instagram
     - `TIKTOK`: TikTok
     - `LINE_OA`: LINE / LINE OA
     - `GOOGLE_SEARCH`: ค้นหาใน Google
     - `INFLUENCER`: Influencer / KOL
     - `FRIEND_REFERRAL`: เพื่อนหรือคนรู้จักแนะนำ
     - `EVENT_BOOTH`: งานอีเวนต์ / บูธ / ออกร้าน
     - `FLYER_PRINT`: ใบปลิว / สื่อสิ่งพิมพ์
     - `RETURNING_CUSTOMER`: เป็นลูกค้าเก่า / เคยใช้บริการแล้ว
3. **Internal SES Scope.**
   - Stored in MySQL `CustomerSession` via Prisma migration `202611190001_discount_type_and_customer_source`.
   - Strictly retained within SES for analytics, tracking, and logs; **not sent to FileMaker POS** in `orderView` payloads.
4. **UI Presentation.**
   - In `SelectionEditor.tsx`, «ประเภทส่วนลด» is placed immediately following «ประเภทใบเสร็จ» as interactive single-select button cards.
   - «ลูกค้ามาจากช่องทางใด» is placed immediately following «VAT Refund» as single-select option chips in web tone.
   - Displayed in `Summary.tsx` (Review modal) before confirmation, in `StaffWorkspace.tsx` (Queue cards and active strip), and in `SessionLogsWorkspace.tsx` (Excel export columns).

## D147 — Strictly Manual Specification Step Selection in SkuPicker (2026-11-19)

Owner instruction via `/grill-me`: "ตอนเลือกสเปกสินค้า ต่อให้มีตัวเลือกเดียวก็ต้องให้กดเองก่อนไม่ auto เลือกเอง". Amends D79, D142, and D144.

1. **No Auto-Select on Specs.**
   - In `SkuPicker.tsx`, `resolveAutoChoices` is completely removed.
   - When staff select a model (`pickModel`), all specification steps start in an unselected state (`selectedValues: {}`), and `skuId` is reset to `''`.
   - Even if a specification step has only 1 option available (or a model has only 1 SKU with specs), staff must explicitly tap/click each specification step.
2. **Cascade Reset on Prior Step Changes.**
   - When staff change or re-select an earlier specification step (`handleStepChange`), all subsequent steps are reset to empty and hidden until the previous step is chosen.
   - Subsequent steps do not auto-select even if only 1 choice remains after filtering.
3. **Auto-Complete on Final Pick.**
   - Only when all applicable specification steps have been explicitly clicked and chosen down to a single resolved SKU, the item is automatically added to the order (`onComplete`) and the picker modal closes.

## D148 — Apple Watch Model Normalization and 5-Attribute Specification Parsing (2026-11-19)

Owner instruction via `/grill-me`: "ทำไม watch ที่ถึง sku มาถึงแยกละเอียดเลย แก้ไขให้รวมกันเช่น S12 S11 แล้วเลือกรายละเอียดข้างใน โดยมีรูปแบบ sku Watch Series 12 GPS 42mm Space Grey Aluminium Case Navy Blue SB - S/M) · 42mm · GPS". Amends D72, D78, D79, D142, and D145.

1. **Root Cause of Granular Watch Models:**
   - In Warroom ERP, `subsubcat` often contains the complete descriptive SKU string (e.g., `Watch Series 12 GPS 42mm Space Grey Aluminium Case Navy Blue SB - S/M`).
   - Previously, only `GPS` and `GPS + Cellular` were stripped in `modelNameOf`, leaving case, band, and size in `modelName`, causing every individual band/case variant to be imported as an isolated `ProductModel`.
2. **Canonical Series Normalization (`watchModelOf` / `normalizeWatchModelName`):**
   - Both `finalProductName` and `finalModelName` in `warroom-sync.service.ts` are mapped to the canonical series name:
     - `Apple Watch Series X` (e.g. Series 12, Series 11, Series 10, S12, S11, etc.)
     - `Apple Watch Ultra` / `Apple Watch Ultra 2`
     - `Apple Watch SE` (including SE, SE2, SE3, SE (2026))
     - `Apple Watch Hermès`
   - In `apps/web/src/features/session/catalog.ts`: `modelChoices` for `Watch` normalizes series names and unifies duplicate models sharing the same series into a single model card, pooling all variant SKUs together and eliminating confusing subtitles (e.g. `S12 Alu GPS`, `S12 Alu Ti`).
3. **Five Standard Watch Specification Attributes:**
   - Watch category attributes are standardized into 5 sequential steps (`Category.attributes` updated via migration `202611190002_merge_watch_models`):
     1. `caseMaterial` (ตัวเรือน): Aluminium, Titanium, Stainless Steel, Ceramic
     2. `color` (สี): Space Grey, Silver, Jet Black, Rose Gold, Natural Titanium, Black, etc. (preferring text before `Case` to avoid band color collisions)
     3. `caseSize` (ขนาดตัวเรือน): 40mm, 41mm, 42mm, 44mm, 45mm, 46mm, 49mm
     4. `connectivity` (การเชื่อมต่อ): GPS, GPS + Cellular
     5. `band` (สาย): Navy Blue SB - S/M, Sport Band, Alpine Loop, Ocean Band, etc.
4. **Sync Version Bump:**
   - `CATALOG_RULES_VERSION` bumped from 8 to 9 in `apps/api/src/warroom/warroom-sync.service.ts` so the sync recalculates all Watch catalog models and attributes automatically.

## D149 — Mac Family Classification (iMac, Mac Studio, Mac mini, MacBook) (2026-11-19)

Owner instruction via `/grill-me`: "ส่วนของ Mac กดให้ให้เลือกประเภทก่อน เป็น iMac, Mac Studio, Mac mini, MacBook".

1. **Mac Classification into 4 Families:**
   - When Category "Mac" is chosen, staff must first pick one of the four Mac family types:
     - `iMac`: matches `/\bimac\b/i`
     - `Mac Studio`: matches `/\bmac\s*studio\b/i`
     - `Mac mini`: matches `/\bmac\s*mini\b/i`
     - `MacBook`: matches `/\bmacbook\b/i` (includes both MacBook Air and MacBook Pro models)
2. **Strictly Manual Initial Selection:**
   - Following D147, when staff click Category "Mac", no Mac family type is pre-selected by default.
   - The UI presents 4 horizontal filter chips (`.mac-type-chips`) showing each family type and its available model count (or disabled if 0 models in stock).
   - Staff must explicitly click one of the four family types before the model list is displayed.
3. **Responsive UI & Re-selection:**
   - Renders 4 columns on desktop/tablet, wrapping to 2x2 grid on mobile screens (`max-width: 640px`).
   - Staff can freely click any of the 4 chips to switch families.
   - When staff click "เปลี่ยนรุ่น" (Change Model) from within the configurator, the selected family type is preserved for seamless navigation between models of the same family, with the option to click another family chip.

## D150 — Mac Canonical Model Grouping & Specification Attributes (2026-11-19)

Owner instruction via `/grill-me`: "ทำไมแยกละเอียดแบบนี้ ทำให้ต้องเลือกรายละเอียดเหมือน iPhone iPad Watch".

1. **Context & Problem:**
   - Raw ERP product catalog split Mac computers by storage, RAM, and chip in product and model names (e.g. `IMAC 24 M6 512TB`, `IMAC 24 M6 256TB`, `iMac 24 M4 (CTO)`), creating cluttered, fragmented model choices.
2. **Canonical Model Grouping (Family + Display Size):**
   - In `apps/web/src/features/session/catalog.ts` and `apps/api/src/warroom/warroom-sync.service.ts`:
     - Raw Mac models are mapped to canonical series: `iMac 24"`, `Mac mini`, `Mac Studio`, `MacBook Air 13"`, `MacBook Air 15"`, `MacBook Pro 14"`, `MacBook Pro 16"`, `MacBook Neo`.
     - Duplicate models sharing the same canonical name are merged in `modelChoices`, pooling all variant SKUs together without model subtitles.
3. **Four Standard Mac Specification Attributes:**
   - Standardized into 4 sequential attributes (`Category.attributes` updated via migration `202611190003_mac_category_attributes`):
     1. `memory` (RAM): e.g. 8GB, 16GB, 24GB, 32GB, 36GB, 48GB
     2. `storage` (ความจุ): e.g. 256GB, 512GB, 1TB, 2TB
     3. `color` (สี): e.g. Silver, Midnight, Space Black, Blue, etc.
     4. `display` (จอภาพ): Standard Glass, Nano-texture Glass (automatically omitted when no nano-texture SKU exists).
4. **Sync Version Bump:**
   - `CATALOG_RULES_VERSION` bumped from 9 to 10 in `apps/api/src/warroom/warroom-sync.service.ts`.

## D151 — Mobile Sticky Action Bar Cart Summary Modal (2026-11-19)

Owner instruction via `/grill-me`: "step เลือกสินค้า ตรงสินค้าด้านล่าง ข้างปุ่ม ถัดไป ให้กดแล้วแสดง modal ขึ้นมาแสดงรายการสินค้าที่ศื้อและรายละเอียดต่างๆ".

1. **Interaction & Trigger:**
   - On mobile/small-screen view where `.mobile-sticky-bar` is visible, clicking anywhere on the left text area (which shows the main item name and accessories count) opens a bottom-sheet modal showing the chosen items.
   - The area acts as an interactive button (`role="button"`, `cursor: pointer`, touch feedback via `.mobile-sticky-summary.interactive:active`) only when at least one main product is selected (`value.items.length > 0`). When no items are selected, clicking is disabled with default cursor.
2. **Modal Content (View-Only):**
   - **Header:** "รายการสินค้าที่เลือก" with close button.
   - **Summary Banner:** Total main product items and unit count + total accessories count (e.g. `รวมสินค้าหลัก X รายการ (Y เครื่อง) · อุปกรณ์เสริม Z ชิ้น`).
   - **Main Items:** List showing category icon, product name (`itemName`), SKU chip, category label, and quantity chip (`× Qty`).
   - **Accessories:** Pill chips showing accessory name and quantity (`× Qty`), or "ไม่มีอุปกรณ์เสริม" when empty.
   - **Footer:** Close button ("ปิด").
## D160 — Configurable Customer Surveys (BUY & NOT_BUY) and Survey Management (2026-11-16)

Owner instruction via `/grill-me`:

- เมื่อกด ไม่ซื้อ จะเข้าสู่การทำ survey โดยตั้งค่าคำถามในหน้า จัดการแบบสำรวจ ภายใต้ จัดการระบบ แยกเป็นกรณี ซื้อ ไม่ซื้อ

Decisions:

1. **Survey Trigger Points:**
   - **NOT_BUY case:** When staff clicks "ยกเลิกคำขอบริการ", selects the cancel reason, and confirms cancellation, the session presents the NOT_BUY survey modal. Staff asks the customer and records all answers before concluding the session.
   - **BUY case:** After confirming purchase in Step 5 ("ตรวจสอบยืนยัน") and dispatching to Stock, the BUY survey modal is presented. Staff completes the survey while Stock is picking goods.
   - **Mandatory Answering:** All active required questions must be answered to proceed. If Admin has no active questions configured for the target, the modal displays a notice ("ยังไม่มีคำถามแบบสำรวจ") with a button to continue immediately.
2. **Survey Management in Admin Hub (`surveys` sub-view):**
   - Added "จัดการแบบสำรวจ" under Admin Hub with tabs for `BUY` and `NOT_BUY`.
   - Starts with clean empty questions. Admin can create, edit, delete, reorder (`UP`/`DOWN`), and toggle active/inactive status.
   - Supports 3 question types: `SINGLE_CHOICE`, `MULTIPLE_CHOICE`, and `TEXT`.
   - Admin/Manager can export all survey responses as CSV (`/api/surveys/export`).
3. **Data Model & Audit Event:**
   - `SurveyQuestion`: `id`, `target` (`BUY`|`NOT_BUY`), `title`, `description`, `questionType`, `options` (JSON string array), `required`, `active`, `sortOrder`, `createdAt`, `updatedAt`.
   - `SurveyResponse`: `id`, `sessionId`, `target`, `actorStaffId`, `answers` (JSON array of `{ questionId, questionTitle, questionType, answer }`), `createdAt`.
   - Added `SURVEY_SUBMITTED` to `EventType`.
   - Survey responses are visible in Session Logs (`SessionLogsWorkspace`) and exported with session logs.

## D161 — Survey "Other" Option, Postpone Button, Staff Survey Workspace & Nav-Counter (2026-11-16)

Owner instruction via `/grill-me`:

- เพิ่มให้มีตัวเลือก อื่น ๆ ได้ด้วย ที่ถ้าเลือกจะต้องกรอกเพิ่ม
- เพิ่ม ปุ่ม ไว้ทำทีหลัง เพื่อกลับมาทำ survey ทีหลัง
- เพิ่ม sidebar tab survey พร้อมแสดง nav-counter ว่ามี survey ค้างอยู่กี่อัน
- survey เป็นหน้าที่ของ role staff

Decisions:

1. **Configurable "Other (please specify)" Option (`allowOther`):**
   - Added `allowOther Boolean @default(false)` to `SurveyQuestion` model and migration `202611160002_survey_question_allow_other`.
   - In `SurveyManagementPanel`, admins can toggle "เพิ่มตัวเลือก 'อื่น ๆ (โปรดระบุ)'" for `SINGLE_CHOICE` and `MULTIPLE_CHOICE` questions.
   - When answering, selecting "อื่น ๆ (โปรดระบุ)" displays a text field. Validates that text is provided before submission.
   - Saves formatted answer as `อื่น ๆ: <detail>`.
2. **Postpone Survey ("ไว้ทำทีหลัง"):**
   - Added secondary button "ไว้ทำทีหลัง" in `SessionSurveyModal`.
   - Closes modal without recording response, freeing the staff screen for new customers while retaining the session in the pending survey queue.
3. **Staff Responsibility & Sidebar Tab with `nav-counter`:**
   - Added "แบบสำรวจ" (`surveys` view) to sidebar navigation, accessible to `STAFF`, `MANAGER`, and `ADMIN`.
   - `nav-counter` dynamically tracks today's sessions in the staff member's branch that completed purchase or were cancelled but lack a survey response.
4. **Staff Survey Workspace (`SurveyWorkspace`):**
   - Displays 2 tabs: "ค้างทำ (Pending)" with pending count and "ทำแล้ว (Completed)" with completed count.
   - For pending items, shows queue label, phone, type (ซื้อ / ไม่ซื้อ), timestamp, and a "ทำแบบสำรวจ" button to complete the survey anytime.
   - For completed items, provides a "ดูผลสำรวจ" modal to review recorded customer answers.

## D162 — Drag-and-Drop Question Reordering and Segmented Control Mode Toggles (2026-11-16)

Owner instruction via `/grill-me`:

- หน้า จัดการแบบสำรวจ ไม่ต้องมีปุ่ม ขึ้น ลง ให้สามารถลากเพื่อสลับข้อได้
- แบบสำรวจ: กรณีซื้อ (BUY) แบบสำรวจ: กรณีไม่ซื้อ (NOT_BUY) ให้ปุ่มเป็นแบบ toggle เพื่อโหมด
- แบบสำรวจลูกค้า (Customer Surveys) ให้ปุ่มเป็นแบบ toggle ปุ่มโหมด

Decisions:

1. **Drag-and-Drop Survey Question Reordering:**
   - Removed UP/DOWN buttons in `SurveyManagementPanel.tsx`.
   - Added a grip handle icon (`GripVertical`) on the left of each question card. Hovering/clicking the handle enables `draggable={true}`.
   - Dropping a card triggers optimistic reordering and calls `POST /api/surveys/questions/reorder` with `{ target, orderedIds }`.
   - In `SurveysService`, `reorderQuestions` executes a single transaction updating `sortOrder: index + 1` for all questions in the target.
2. **Segmented Control Mode Toggles:**
   - In `SurveyManagementPanel`: Target switch (BUY vs NOT_BUY) is converted to a modern iOS/web segmented control with `#f1f5f9` container and floating white active pill with shadow.
   - In `SurveyWorkspace`: Mode switch (Pending vs Completed) is similarly converted to the modern segmented control style with count badges.

## D163 — Comprehensive Customer Session Logs Export Columns (2026-11-16)

Owner instruction via `/grill-me`:

- Export ข้อมูล Customer Session Logs เพิ่ม data ให้ครบถ้วน

Decisions:

1. **Added Product & Stock Columns (Category 2):**
   - `serials`: Serial Numbers and IMEIs of main product units scanned by stock (`item.serials.map(s => s.sn)`).
   - `stockMissingItems`: Items reported missing/out-of-stock on shelves by stock room (`stockPendingReview.missingItems`).
   - `stockNote`: Notes or explanations recorded by stock room (`stockPendingReview.stockNote`).
2. **Added Payment Detail Columns (Category 3):**
   - `paymentCardType`: Bank / Card Issuer for card payments (`paymentDetails.cardType`).
   - `paymentInstallmentMonths`: Installment term in months for 0% Credit Card payments (`paymentDetails.installmentMonths`).
3. **Dedicated Survey Columns by Question (Category 7):**
   - Dynamically scans all distinct question titles from configured survey questions and historical responses across sessions.
   - Creates dedicated columns titled `[Survey] <Question Title>`.
   - Each row populates the specific answer provided by that customer for that question, cleanly formatting single choice and multi-choice arrays (`join(', ')`).
   - Retains the summary `surveyAnswers` column in Category 2 for consolidated overview.

## D164 — Survey "Required Now" Pre-Postpone Validation and Partial State Persistence (2026-11-16)

Owner instruction via `/grill-me`:

- แบบสำรวจ ไว้ทำทีหลัง แต่สามารถตั้งค่าได้ว่า คำถามไหนจำเป็นต้องตอบตอนนี้เลย ก่อนกด ไว้ทำทีหลัง แล้วบันทึกคำตอบนั้นเก็บไว้

Decisions:

1. **Schema & Configuration (`SurveyQuestion.requiredNow`):**
   - Added `requiredNow Boolean @default(false)` to `SurveyQuestion`.
   - Admin can designate any question as `requiredNow: true` ("⚡ จำเป็นต้องตอบทันที ก่อนกดไว้ทำทีหลัง").
   - Marking a question as `requiredNow` automatically sets `required: true`.
   - Displayed with an amber badge `⚡ ตอบทันที` in `SurveyManagementPanel`.
2. **Partial Response Persistence (`SurveyResponse.completed`):**
   - Added `completed Boolean @default(true)` and `updatedAt DateTime` to `SurveyResponse`.
   - When staff clicks "ไว้ทำทีหลัง" in `SessionSurveyModal`:
     - System validates that all questions marked `requiredNow: true` have been answered.
     - If any `requiredNow` question is unanswered, blocks postponement and displays: "กรุณาตอบคำถามที่จำเป็นต้อง "ตอบทันที" ให้ครบก่อนกดไว้ทำทีหลัง".
     - Once valid, saves the answered questions with `completed: false`, closing the modal and freeing staff to proceed with subsequent customers.
   - When staff returns via the Survey Workspace ("ค้างทำ"):
     - Modal pre-fills all previously saved answers.
     - Staff completes the remaining questions and clicks "บันทึก", which upserts the record with `completed: true`.
3. **Workspace & Sidebar Indicators:**
   - In `App.tsx`, `pendingSurveysCount` includes sessions with no response or with `completed === false`.
   - In `SurveyWorkspace.tsx`, pending sessions with saved answers show action button `ทำแบบสำรวจต่อ`.

## D165 — Main Product Selection In-Place Expandable Cards and SKU Pricing (2026-11-16)

Owner instruction via `/grill-me`:

- แก้ไขรูแปบบตอนเลือกสินค้าหลักให้เป็นแบบในภาพ แต่ยังคงสีเดิมของ web ไว้

Decisions:

1. **In-Place Expandable Model Cards (`SkuPicker.tsx`):**
   - Replaced the collapsing model button list with rounded model cards (`border-radius: 14px`) arranged vertically.
   - **Unselected Card:** Shows model name (e.g. `iPad Air 11" (M4)`) and starting price (e.g. `เริ่มต้น ฿23,900` if prices are defined) or model category description with subtle border and hover states.
   - **Selected Card:** Highlighted with web primary teal border (`2px solid #0abab5`), subtle background `#f8fafc`, and a circular checkmark icon (`Check` in a 24px `#0abab5` circle) on the top right.
   - **In-Place Expansion:** When selected, the model card expands its sub-options directly inside the card container while leaving other model cards visible above/below.
2. **2-Column Grid Sub-Option Selection (`SpecGrid`):**
   - RAM, ความจุ (Storage), and สี (Colour) groups are arranged in a 2-column grid (`repeat(2, minmax(0, 1fr))`).
   - Selected option buttons adopt the primary brand teal `#0abab5` background with bold white text, subtle shadow, and clean rounded corners (`10px`).
   - Unselected option buttons display white background, `#cbd5e1` border, and dark text.
   - Out-of-stock items maintain strikethrough and disabled state.
3. **Product SKU Pricing Support (`ProductSku.price`):**
   - Added optional `price Decimal? @db.Decimal(10, 2)` to `ProductSku` schema (migration `202611160004_sku_price`).
   - DTOs and API endpoints (`createSku`, `updateSku`, `findByBranch`) support `price`.
   - Admin can view and edit SKU price in `ProductWorkspace.tsx`.
   - `modelChoices` calculates `minPrice` across active SKUs of each model, automatically showing "เริ่มต้น ฿XX,XXX" or hiding price when not set.
   - Selection preview in `SelectionEditor.tsx` and `WalkInForm.tsx` shows formatted price badges.

## D166 — Model Deselection, Mandatory Payment Selection, and Mobile Fixed Bottom Workflow Navigation (2026-11-16)

Owner instruction via `/grill-me`:

- ตอนเลือกสินค้าหลัก ที่เลือกอยู่มีลูกศร หากกดตรงนั้นสามารถเอาออกเป็นการยกเลิกการเลือกได้
- payment จำเป็นต้องเลือก อย่างน้อย 1 ถึงไป step ต่อไปได้
- mobile display ปุ่ม ถัดไปให้ fix display แสดงไว้ด้านล่างจอ ไม่ต้องเลื่อนลงไปก็เห็นได้
- mobile display ปุ่ม เริ่มบริการ ให้ fix display ไว้ล่างจอ ไม่ต้องเลื่อนลงไปก็กดได้
- mobile display step 4 ไม่ต้องมีปุ่ม ตรวจสอบรายการ เพราะมีปุ่ม ถัดไป แล้ว
- mobile display ปุ่ม กลับไปแก้ไข และ ยืนยันการสั่งซื้อ โดยที่เมื่อเลื่อนลงสุด ปุ่ม ยืนยันการสั่งซื้อ ถึงจะกดได้ เพื่อให้แน่ใจว่าดูครบแล้ว

Decisions:

1. **Model Deselection / Collapsing (`SkuPicker.tsx`):**
   - Replaced static checkmark on selected model card with a circular toggle button containing `ChevronUp` (`#0abab5` background).
   - Tapping the icon or card header collapses the model card and clears the current draft selection (`settle(null, '', '', false)`), returning the list to an unselected state so staff can choose another model.
2. **Mandatory Payment Selection (`SelectionEditor.tsx`):**
   - Updated Payment fieldset legend to `Payment *`.
   - `reviewDisabled` enforces `(value.payments ?? []).length > 0`.
3. **Mobile Sticky Bottom Navigation (Steps 2 & 3 in `StaffWorkspace.tsx`):**
   - Step 2 (Apple devices): Fixed bottom bar (`.mobile-sticky-bar`) renders the "ถัดไป" button on mobile (`@media (max-width: 640px)`).
   - Step 3 (Customer phone): Fixed bottom bar renders the "เริ่มบริการ" button on mobile, enabling staff to begin service immediately without scrolling.
4. **Step 4 Redundant Button Removal (`SelectionEditor.tsx`):**
   - Desktop in-flow button container tagged `.desktop-actions` is hidden on mobile screens (`display: none !important`), preserving only the fixed bottom bar with "ถัดไป".
5. **Step 5 Review & Confirm Scroll-to-Bottom Enforcement (`StaffWorkspace.tsx`):**
   - Mobile sticky bottom bar houses both "กลับไปแก้ไข" and "ยืนยันการสั่งซื้อ".
   - An `IntersectionObserver` sentinel monitors the bottom of the review summary content.
   - Button "ยืนยันการสั่งซื้อ" is disabled until the sentinel intersects the viewport (i.e. user has scrolled down to the end).
   - Displays a helpful guidance indicator: "กรุณาเลื่อนดูข้อมูลสรุปให้ครบถ้วนก่อนยืนยัน" until scrolled to the bottom.

## D167 — Model Deselect via Checkmark Icon, Mobile Fixed Bottom Step 1, Mandatory Step 2 Device Selection, Left-Aligned Summary Accessories, and Responsive Customer Survey Card (2026-11-16)

Owner instruction via `/grill-me`:

- ต้องการให้ตอน เลือกรุ่นสินค้า เป็น ไอคอน ถูกเหมือนเดิม กดแล้วเป็นการเอาออก ยกเลิกการเลิก
- mobile display ปุ่ม ถัดไป ใน step 1 ให้ fix display แสดงไว้ด้านล่างจอ ไม่ต้องเลื่อนลงไปก็เห็นได้
- step 2 บังคับเลือกก่อนอย่างน้อย 1
- step 5 ส่วน สรุปข้อมูลคำสั่งซื้อ & การชำระเงิน ของ อุปกรณ์เสริม: ใน mobile display ให้สินค้าชิดซ้าย
- จากรูป หน้า แบบสำรวจลูกค้า (Customer Surveys) mobile display ปุ่ม ทำแบบสำรวจ / ทำแบบสำรวจต่อ ย้ายมาแสดงระดับเดียวกับ คิว หรือเบอร์ ส่วนข้อมูลอื่นๆ เบอร์ ซื้อสินค้า/ไม่ซื้อสินค้า เวลา ผู้ดูแลแสดงด้านล่านแบบในรูป

Decisions:

1. **Model Deselection via Checkmark Icon (`SkuPicker.tsx`):**
   - Restored the circular checkmark icon (`Check` `✓`) on the selected model card.
   - Tapping the checkmark button deselects the model (`settle(null, '', '', false)` and `setModelKey('')`), collapsing the card back to the unselected state.
2. **Mobile Sticky Bottom Navigation for Step 1 (`WalkInForm.tsx`):**
   - Added `.mobile-sticky-bar` containing the "ถัดไป" button fixed to the bottom of the viewport on mobile screens.
   - Marked the in-flow desktop navigation buttons with `.desktop-actions` (hidden on mobile).
3. **Mandatory Device Selection in Step 2 (`StaffWorkspace.tsx`):**
   - Step 2 ("ลูกค้าใช้สินค้า Apple อะไรอยู่บ้าง?") now requires at least 1 selection before the "ถัดไป" button becomes active.
   - Both desktop and mobile buttons are disabled when `selectedAppleDevices.length === 0`.
   - Displays clear indicator and guidance text.
4. **Left-Aligned Accessories in Step 5 Review (`Summary.tsx` & `styles.css`):**
   - On mobile screens (`@media (max-width: 640px)`), `.summary-accessory-row` switches to column layout with `align-items: flex-start`, and `.summary-accessories-list` aligns chips to the left (`justify-content: flex-start !important`).
5. **Customer Survey Card Responsive Grid on Mobile (`SurveyWorkspace.tsx` & `styles.css`):**
   - Implemented CSS Grid (`survey-card-item`) with semantic areas:
     - Desktop: `queue info action` in a single horizontal row.
     - Mobile: Row 1 displays `queue` on the left and `action` button on the right at the same level; Row 2 displays `info` (phone number, buy/not-buy badge, walk-in time, and staff in charge) underneath.

## D168 — Model Card Checkmark Circle Geometry Fix and Customer Survey Mobile Refinements (2026-11-16)

Owner instruction via `/grill-me`:

- ไอคอนวงกลมติ๊กถูกตรง เลือกรุ่นสินค้า ตอนเลือกสินค้าหลัก ตอนแสดงด้วย mobile display สูงเกินไปไม่พอดี ทำไมตอนแสดงแล้วยึดไม่สวย
- ปุ่ม ค้างทำ ทำแล้ว หน้า แบบสำรวจลูกค้า (Customer Surveys) ตอน mobile display ให้เต็มความยาว แบ่งกัน 50% 50%
- จากรูปต้องการให้ปุ่มขนาดความสูงเท่ากับกรอบคิว โดยที่หากความยาวแสดงไม่พอ แสดงแค่ไอคอนก็พอ
- หน้า แบบสำรวจลูกค้า (Customer Surveys) ตอน mobile display ส่วน ผู้รับผิดชอบ ไม่ต้องแสดงถ้าเป็น staff (สถานะอื่นยังแสดง) เพราะจะแสดงแค่ของตัวเองอยู่แล้ว เพื่อให้แสดง เบอร์ เวลา ซื้อ/ไม่ซื้อ เพียงบรรทัดเดียว

Decisions:

1. **Model Card Checkmark Circle Geometry (`SkuPicker.tsx`):**
   - Fixed stretching and vertical distortion on mobile displays by applying strict constraints: `minWidth: 28px`, `maxWidth: 28px`, `minHeight: 28px`, `maxHeight: 28px`, `padding: 0`, `margin: 0`, `boxSizing: border-box`, `lineHeight: 1`, and setting parent flex container to `alignItems: 'center'`.
   - Ensures an exact 28x28px symmetrical circle that aligns vertically with the model title across all browsers and devices.
2. **Customer Survey Tabs 50/50 Mobile Split (`SurveyWorkspace.tsx` & `styles.css`):**
   - On mobile displays (`@media (max-width: 640px)`), `.survey-mode-tabs` expands to `width: 100%`, and each tab button (`.survey-mode-tab-btn`) spans 50% (`flex: 1 1 50%`) with centered text.
3. **Survey Card Action Button Sizing & Responsive Icon Mode (`SurveyWorkspace.tsx` & `styles.css`):**
   - Action buttons (`ทำแบบสำรวจ` / `ทำแบบสำรวจต่อ` / `ดูผลสำรวจ`) are standardized to an exact 28px height matching the queue badge (`height: 28px`, `borderRadius: 6px`, `fontSize: 12.5px`).
   - If the queue identifier is long (e.g. phone number `+66805935936` > 5 chars) or screen width is narrow (<= 420px), text is automatically hidden, displaying only the icon (`ClipboardList` or `Eye`) to prevent layout overflow.
4. **Single-Line Customer Info for Staff on Mobile (`SurveyWorkspace.tsx` & `styles.css`):**
   - When viewing as a staff member on mobile, "ผู้รับผิดชอบ" is hidden.
   - Walk-in time (`timeStr`) is placed inline on the same row with the customer phone number and the purchase status badge (`[ซื้อสินค้า]` / `[ไม่ซื้อ / ยกเลิก]`), rendering cleanly on a single line.
   - For non-staff (Admin/Manager), the staff attribution continues to be displayed.

## D169 — Single Horizontal Level Customer Survey Card on Mobile (2026-11-16)

Owner instruction via `/grill-me`:

- ต้องการให้ใน mobile display เป็นระดับเดียวกัน เอาส่วนในกรอบสีเหลืองย้ายไปไว้ระหว่าง คิว และ ปุ่ม โดยในเนื้อหาในกรอบเหลือง ให้แสดงเป็น เบอร์ อีกบรรทัดเป็น เวลา และ ซื้อ/ไม่ซื้อ
- กรณีลูกค้าที่ไม่มีหมายเลขคิว: แสดงเลข 6 ตัวท้ายของเลขอ้างอิง

Decisions:

1. **Single Horizontal Level Layout (`SurveyWorkspace.tsx` & `styles.css`):**
   - Refactored `.survey-card-item` to a clean horizontal flexbox row on all viewports (including mobile):
     - Left: Queue badge (28px height, 6px border radius, min-width 48px).
     - Middle: Customer Info (`flex: 1`, `min-width: 0`), rendering Line 1 with customer phone number, and Line 2 with time and status badge (`[ซื้อสินค้า]` / `[ไม่ซื้อ / ยกเลิก]`).
     - Right: Action button (`height: 28px`, matching queue badge height).
2. **Queue Display for Sessions Without Queue Number:**
   - When a session does not have a queue number (`session.queueNo == null` or phone number in queue), the queue badge renders the last 6 digits of the reference (`session.reference.slice(-6)`), ensuring a clean, uniform badge width and avoiding duplicate phone numbers.
3. **Responsive Action Button:**
   - Standard 28px height matching the queue badge.
   - If screen width is narrow (<= 480px) or queue identifier is long, the button automatically collapses text and renders as an icon-only button to guarantee zero card overflow.

## D170 — Customer Survey Staff-Specific Scoping (2026-11-16)

Owner instruction via `/grill-me`:

- แบบสำรวจลูกค้า (Customer Surveys) หากเป็น staff แสดงเฉพาะของตนเอง

Decisions:

1. **Staff Survey Visibility Filtering (`SurveyWorkspace.tsx`):**
   - When the logged-in user is a staff member (`isStaff: !roles.includes('ADMIN') && !roles.includes('MANAGER')`), `eligibleSessions` strictly filters to `s.staffId === user.staffId` across both "ค้างทำ" (pending) and "ทำแล้ว" (completed) tabs.
   - Manager and Admin users retain branch-wide / system-wide visibility to oversee all staff members' surveys.
2. **Contextual Messaging and Subtitle:**
   - Subtitle and empty state notifications in `SurveyWorkspace.tsx` dynamically adapt to reflect the staff member's personal scope (e.g. "คุณทำแบบสำรวจของลูกค้าที่คุณรับผิดชอบวันนี้ครบถ้วนแล้ว").

## D171 — Session Logs Detail Readability: Info Grid Card and Event Audit Log Timeline (2026-11-16)

Owner instruction via `/grill-me`:

- หน้านี้ ปรับการแสดงให้อ่านง่ายกว่านี้ (หน้ารายละเอียด Session Logs)
- 1) แปลงชื่อ Event เป็นภาษาไทยที่อ่านง่าย + แสดงเวลาเด่นชัด
- 2) ปรับกล่องข้อมูลด้านบนเป็นตารางสรุปข้อมูล (Status, Phone, Staff, Branch) ไม่ให้ซ้ำซ้อน

Decisions:

1. **Session Info Grid Card (`SessionLogsWorkspace.tsx`):**
   - Replaced redundant notice banner with a clean, responsive 4-column card grid summarizing:
     - สถานะปัจจุบัน (Thai status badge + technical code)
     - เบอร์โทรลูกค้า
     - ผู้ดูแล (Staff ID)
     - สาขา
   - Prevents repetitive wall-of-text and clearly displays session parameters.
2. **Bilingual Event Audit Log Timeline (`SessionLogsWorkspace.tsx`):**
   - Mapped all `eventType` codes to user-friendly Thai descriptions (`EVENT_TYPE_MAP`).
   - Clean timeline row structure:
     - Top line: Thai event label on left, bold formatted time (`HH:mm:ss น.`) on right.
     - Bottom line: Technical event code badge, Staff ID attribution, and Thai date.
   - Eliminates text collisions, truncations, and awkward wrapping on mobile viewports.

## D172 — Step 2 Optional Phone Input with Customer History Auto-Lookup & Step 3 Pre-Fill (2026-11-16)

Owner instruction via `/grill-me`:

- step 2 ลูกค้าใช้สินค้า Apple อะไรอยู่บ้าง ให้มีช่องสำหรับ กรอกเบอร์โทร ได้ โดยที่ไม่ได้บังคับ เมื่อกรอกแล้วให้ค้นหาข้อมูลที่เคยกรอกมาในส่วนของ สินค้า Apple ที่ใช้ มาแสดง โดยที่หากใน step นี้มีการกรอกเบอร์โทร ใน step 3 จะแสดงเบอร์นั้น จะได้ไม่ต้องกรอกใหม่

Decisions:

1. **Step 2 Optional Customer Phone Input (`StaffWorkspace.tsx`):**
   - Added an optional customer phone input field below the Apple devices selection buttons in Step 2.
   - Staff can optionally enter the customer's phone number during Step 2.
2. **Customer History Auto-Lookup & Device Selection:**
   - When a valid phone number is entered in Step 2, the system automatically calls `fetchCustomerHistoryApi(phone)` (with fallback to local in-memory sessions).
   - If previous Apple devices are found, `selectedAppleDevices` is automatically populated and a badge/notice confirms the historical devices found.
3. **Seamless Step 3 Pre-Population:**
   - The phone number entered in Step 2 is preserved in session phone draft state (`phoneDrafts[sessionRef]`).
   - In Step 2 submission (`handleConfirmAppleDeviceStep`), only `currentAppleDevices` is committed without prematurely setting the DB session phone, ensuring the workflow cleanly advances to Step 3 ("กรอกเบอร์โทรศัพท์ลูกค้า").
   - In Step 3, the phone number is already pre-filled from Step 2, eliminating duplicate data entry for staff while allowing them to verify and proceed directly to Step 4 ("เริ่มบริการ").

## D173 — Step 3 Product Recommendations with Variant Switcher & Auto-Cart Insertion (2026-11-16)

Owner instruction via `/grill-me`:

- เพิ่ม step 3 เป็น แนะนำสินค้า โดยจะแบ่งเป็น 2 section:
  1. สินค้าหลัก โดยจะมีการแนะนำสินค้าสำหรับแต่ละสินค้าหลัก เพิ่ม 3 ชิ้น รูปแบบประมาณในรูป
  2. เสนอสินค้าเพิ่มเติม มีปุ่มให้เลือก มีอยู่แล้ว ใช้รุ่นเก่าอยู่
- ปล.1 โดยเมื่อมีการแนะนำลูกค้าจะต้องกด แนะนำ เพื่อเก็บข้อมูลไว้ใช้ในการวิเคราะห์ต่อไป
- ปล.2 รายการสินค้าจะมาจากเส้น API ในอนาคตตอนนี้ mock ไปก่อน เมื่อได้เส้น API มาแล้วจะทำการ integrate อีกครั้ง
- เพิ่มปุ่มสนใจของสินค้านั้นๆด้วย เพื่อให้เมื่อไปถึงหน้า เลือกสินค้า จะสามารถกรอกให้โดยอัตโนมัติ แล้วมาแก้ไขทีหลังว่าสรุปซื้ออะไรบ้าง

Decisions:

1. **Stepper 8-Stage Architecture (`stages` & `progressIndex`):**
   - Inserted Step 3 "แนะนำสินค้า" directly after Step 2 "สินค้า Apple ที่ใช้".
   - Workflow stages now encompass 8 steps:
     1. ลูกค้าสนใจอะไร
     2. สินค้า Apple ที่ใช้
     3. แนะนำสินค้า (New)
     4. กรอกเบอร์โทร
     5. เลือกสินค้า
     6. ตรวจสอบยืนยัน
     7. ฝ่ายคลัง
     8. แคชเชียร์
2. **Section 1: Main Product Accessories Recommendations (`ProductRecommendationsStep.tsx`):**
   - Renders 3 tailored recommendations for **each** main product selected in Step 1 (grouped per product with a badge and title, e.g. "สินค้าหลัก #1 iPhone 16 Pro", "สินค้าหลัก #2 iPad Air").
   - Card displays item category, brand, SKU code badge, title, price, and variant selector pill ("ดูตัวเลือกอื่น 5 ▾").
   - Clicking "ดูตัวเลือกอื่น" expands an inline accordion list of alternative SKUs/colors to swap the selected item.
   - Dual actions:
     - "แนะนำ" (Recommended): logs presentation for analytical tracking.
     - "สนใจ" (Interested): highlights card and auto-selects "แนะนำ".
3. **Section 2: Additional Ecosystem Suggestions (Matching Card Design):**
   - Presents cross-category devices (e.g. AirPods, Apple Watch, iPad, Apple Pencil Pro) styled in identical cards to Section 1.
   - Includes circle number badge, brand/category/SKU badge, title, price, and "ดูตัวเลือกอื่น ▾" variant selector.
   - Bottom row neatly houses "ดูตัวเลือกอื่น ▾" on the left and four status buttons on the right: "แนะนำ" (Recommended), "สนใจ" (Interested), "มีอยู่แล้ว" (Owned), and "ใช้รุ่นเก่าอยู่" (Older Model).
4. **Auto-Populate to Cart in Step 5 (เลือกสินค้า):**
   - When staff clicks "ถัดไป" in Step 3, items marked with "สนใจ" are merged into `session.selection.accessories` (quantity = 1).
   - When reaching Step 5, those accessories are automatically checked/filled in, allowing staff to adjust quantities or remove them as needed before final review.
5. **API Readiness (`recommendations.ts`):**
   - Encapsulated mock recommendation generation in `recommendations.ts` with `fetchProductRecommendationsApi()`, ready for future backend API integration.

## D174 — Recommendations Header Collapsing & Mobile Action Grid Refinement (2026-11-16)

Owner instruction via `/grill-me`:

- step แนะนำสินค้า ส่วน สินค้าหลัก เมื่อกดที่ส่วนหัวจะย่อเก็บได้
- mobile display ในรูป ให้ปุ่ม แนะนำ สนใจ อยู่ บน ดูตัวเลือกอื่นๆ ขยายปุ่ม แนะนำ สนใจ ให้เต็มความยาว 50% 50% และ ดูตัวเลือกอื่นๆ 100%
- mobile display ส่วน 2. เสนอสินค้าเพิ่มเติม (Ecosystem) ให้ปุ่ม ดูตัวเลือกอื่นๆ อยู่ล่าง ด้านบนเป็นปุ่ม มีอยู่แล้ว ใช้รุ่นเก่าอยู่ และ แนะนำ สนใจ เต็มความยาว 50% 50%

Decisions:

1. **Collapsible Main Product Recommendation Groups (`ProductRecommendationsStep.tsx`):**
   - The header for each main product (e.g. `[สินค้าหลัก #1] 128GB Black`) is clickable to collapse or expand its 3 recommendation cards.
   - Includes visual toggle chevron (`ChevronDown` / `ChevronUp`) and smooth transitions.
2. **Section 1 Mobile Action Layout (`styles.css`):**
   - In mobile viewports (`max-width: 640px`):
     - Top row: Buttons "แนะนำ" (50%) and "สนใจ" (50%) full width grid.
     - Bottom row: Button "ดูตัวเลือกอื่น ▾" (100% full width).
   - In desktop viewports:
     - Left: Button "ดูตัวเลือกอื่น ▾".
     - Right: Buttons "แนะนำ" and "สนใจ".
3. **Section 2 Mobile Action Layout:**
   - In mobile viewports (`max-width: 640px`):
     - Row 1: "แนะนำ" (50%) and "สนใจ" (50%).
     - Row 2: "มีอยู่แล้ว" (50%) and "ใช้รุ่นเก่าอยู่" (50%).
     - Row 3 (Bottom): "ดูตัวเลือกอื่น ▾" (100% full width).
   - In desktop viewports:
     - Left: Button "ดูตัวเลือกอื่น ▾".
     - Right: All 4 status buttons neatly grouped in a single horizontal row.

## D175 — Preserve Recommendations Reviewed State Across Periodic Background Polling (2026-11-17)

Owner inquiry via `/grill-me`:

- ทำไมพอไปถึง step กรอกเบอร์ แล้วแปปนึงก็ย้อนกลับมา step ก่อนหน้าเอง

Root Cause:

1. `App.tsx` runs background session polling (`fetchSessionsApi`) every 4,000 ms to sync live sessions with the server.
2. When merging server session updates into active local state (`merged` session in `App.tsx`), `local.phone`, `local.currentAppleDevices`, and `local.selection` were preserved, but `local.recommendationsReviewed` and `local.recommendationRecords` were not merged.
3. Because the backend API currently has not persisted `recommendationsReviewed`, each 4-second poll reset `activeSession.recommendationsReviewed` back to `undefined`.
4. Since `activeSession.phone` was not yet committed to DB, `hasCompletedRecommendations` reverted from `true` to `false`, causing the stepper and view to snap backwards from Step 4 (กรอกเบอร์โทร) to Step 3 (แนะนำสินค้า).

Decisions:

1. **Merge Recommendations State in `App.tsx` Polling:**
   - Preserves `local.recommendationsReviewed` and `local.recommendationRecords` during background polling merge so periodic server polls never overwrite the user's completed recommendation step.
2. **Local Workspace Draft Protection (`StaffWorkspace.tsx`):**
   - Added `recommendationsReviewedDrafts: Record<string, boolean>` in `StaffWorkspace` (analogous to `phoneDrafts`).
   - `hasCompletedRecommendations` checks `recommendationsReviewedDrafts[reference]` first, making the UI resilient against any external polling or state updates.
3. **Session API Mapping (`sessionApi.ts`):**
   - Mapped `recommendationsReviewed` and `recommendationRecords` in `mapApiSessionToMockSession` so that whenever the backend API introduces native recommendation persistence, the frontend automatically consumes it.

## D176 — Pinned Modal Header & Footer with Scrollable Content for Mobile Bottom Sheet (2026-11-17)

Owner instruction via `/grill-me`:

- fix หัว กับ ท้าย(ปุ่ม) ไว้ให้พอดีตอนนี้ไปหัวก็ท้ายจะโดนบังนิดหน่อย (Customer Survey modal)

Decisions:

1. **Modal Header/Footer Pinning Architecture (`Modal` in `ui.tsx` & `styles.css`):**
   - Refactored `.modal-box` to a flexbox column layout (`display: flex; flex-direction: column; overflow: hidden; max-height: 90dvh;`).
   - `.modal-header` is pinned at the top (`flex-shrink: 0; border-bottom: 1px solid var(--border-light);`).
   - `.modal-footer` is pinned at the bottom (`flex-shrink: 0; border-top: 1px solid var(--border-light); background: var(--bg-surface);`).
   - `.modal-body` handles the internal scroll smoothly (`flex: 1 1 auto; overflow-y: auto; min-height: 0; -webkit-overflow-scrolling: touch;`).
2. **Mobile Bottom Sheet Safe Area Compliance (`styles.css`):**
   - On mobile viewports (`max-width: 640px`), `.modal-box` uses `max-height: 88dvh` with `border-radius: 20px 20px 0 0`.
   - `.modal-footer` accounts for device safe-area insets (`padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px)) 16px`).
   - Eliminates nested scrollbars and clipping of action buttons ("ไว้ทำทีหลัง" and "บันทึก").
3. **Session Survey Modal Layout (`SessionSurveyModal.tsx`):**
   - Extracted bottom action buttons into `Modal`'s `footer` prop (`survey-modal-footer`).
   - Removed nested `maxHeight: '60vh'` and inner `overflowY: 'auto'` container, allowing all survey questions to scroll natively inside `.modal-body`.
   - On mobile screens, footer buttons expand to 50%/50% width with 44px min-height for optimal touch accessibility.

## D177 — Enforce Survey Completion Gate: Lock Backdrop Dismiss & Hide Close Button (2026-11-17)

Owner instruction via `/grill-me`:

- แบบสำรวจถ้ากด พื้นหลังนอก form สามารถปิดได้โดยที่ไม่ต้องตอบข้อที่จำเป็นต้อง "ตอบทันที" ให้ครบก่อนกดไว้ทำทีหลัง ได้ แก้ตรงจุดนี้

Decisions:

1. **Modal Dismiss Configuration (`Modal` in `ui.tsx`):**
   - Added `closeOnBackdropClick`, `showCloseButton`, and `closeOnEscape` props to the reusable `Modal` component (all defaulting to `true` to ensure backward compatibility across all existing modals).
2. **Strict Survey Workflow Guard (`SessionSurveyModal.tsx`):**
   - Set `closeOnBackdropClick={false}`, `showCloseButton={false}`, and `closeOnEscape={false}` on `SessionSurveyModal`.
   - Clicking outside the modal, pressing the Escape key, or tapping a close button is prevented.
   - Staff must explicitly choose either:
     - **"ไว้ทำทีหลัง"**: Enforces that all questions marked as "ตอบทันที" (⚡ / `requiredNow`) are answered before dismissing/postponing.
     - **"บันทึก"**: Enforces that all survey questions are answered completely before finalizing.
   - If `onClose` is ever invoked programmatically, it routes through `handlePostpone()` when questions exist, preventing any bypass.

## D178 — Mobile Product Picker Auto-Scroll Sequence: Category to Models & Reset to Categories (2026-11-17)

Owner instruction via `/grill-me`:

- ใน mobile ตอนกดเลือกหมวดหมู่สินค้า ให้เลื่อนจอไปที่ส่วนถัดไปเองอัตโนมัติ แต่หลังจากเลือก รุ่น ไม่ต้องเลื่อนแล้ว จนเลือกเสร็จ ให้เลื่อนกลับขึ้นไปที่ หมวดหมู่ เพื่อให้เลือกสินค้าถัดไปได้

Decisions:

1. **Auto-Scroll to Models on Category Selection (`WalkInForm.tsx` & `SelectionEditor.tsx`):**
   - On mobile viewports (`window.innerWidth <= 768`), when staff clicks a category tile (e.g. iPhone, iPad, Mac), the view automatically and smoothly scrolls down to the SKU picker / model list (`skuPickerSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })`).
2. **Prevent Viewport Jumping During Model & Spec Selection (`SkuPicker.tsx`):**
   - On mobile screens, disabled the automated `scrollIntoView` calls inside `pickModel`, `handleMemoryChange`, and `handleStorageChange`.
   - The selected model card expands smoothly in-place without jarring screen jumps, keeping the user's focus on the chips directly underneath.
3. **Smooth Scroll Back to Categories Upon Selection Completion (`WalkInForm.tsx` & `SelectionEditor.tsx`):**
   - When an item selection is completed (staff picks the final spec and the item is added to the order/interested list), the view automatically and smoothly scrolls back up to the Category tiles section (`categorySectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })`), enabling staff to immediately choose the next product category without manual scrolling.

## D179 — Lock Screen Position During Model & Spec Selection (`SkuPicker.tsx`) (2026-11-17)

Owner instruction via `/grill-me`:

- หลังจากเลือกรุ่นแล้ว ไม่ต้องเลื่อน เพื่อให้หน้าจอยังแสดงรุ่นความจุสี ครบ

Decisions:

1. **Complete Removal of Sub-Option Auto-Scroll (`SkuPicker.tsx`):**
   - Removed all automated `scrollIntoView` calls inside `pickModel`, `handleMemoryChange`, and `handleStorageChange` across all devices.
   - When staff selects a model, the card expands in-place calmly without jumping or pushing the model name/price off screen.
   - The user's screen remains stable, displaying the Model, Capacity, and Color chips together in a single clear view ("แสดงรุ่น ความจุ สี ครบ") until the user completes the selection by tapping a color.

## D152 — Dynamic Accessories Group List from Catalog & In-List Search (2026-11-19)

Owner instruction via `/grill-me`: "ตอนเลือก Accessories ให้ดึงค่าจริงมาแสดง".

1. **Context & Problem:**
   - The Accessories selection section previously used a hardcoded mock list of 15 items in `constants/options.ts`, ignoring real accessory categories and products synced from ERP / Warroom.
2. **Dynamic Real Catalog Groups:**
   - In `apps/web/src/features/session/catalog.ts` (`extractAccessoryGroups`), accessory groups are extracted dynamically from `GET /products` catalog:
     - Includes all product names (`p.name`, representing ERP sub-categories) whose category is `Accessories` or has `isAccessory: true` in `Category`.
     - Automatically falls back to the default options if no accessory products are returned from the API.
     - Preserves any currently selected accessory keys to prevent loss of state.
3. **Search & Pinned Selected Items:**
   - Added a search input with clear (✕) button at the top of the Accessories section.
   - Selected accessories are always pinned at the top of the list and remain visible even when a search query is active.
   - Unselected items matching the search query appear below selected items.
   - Displays empty state ("ไม่พบอุปกรณ์เสริมที่ตรงกับ ...") when no matching items exist.
4. **Compatibility:**
   - The underlying selection model `value.accessories` retains `{ [name]: quantity }` for backward compatibility with FileMaker, POS, and database (`SessionAccessory`).

## D153 — Inline Model & SKU Configurator for Accessories (2026-11-19)

Owner instruction via `/grill-me`: "เมื่อกดเลือก accessories แล้วให้ยังขึ้นที่เหลือด้วย ให้ถ้ามีสเปกต่างๆก้ให้สามารถเลือกได้ด้วยเหมือนในสินค้าหลัก".

1. **Inline Accordion Selection:**
   - In Staff Workspace product selection (`SelectionEditor.tsx`), clicking an accessory product group (e.g. `iPhone Case`) expands an inline accordion under that group.
   - All other accessory groups remain visible and accessible so staff can select multiple items across different groups without leaving the screen.
2. **Model and SKU Specification Picking:**
   - When an accessory product contains catalog models and SKUs (such as `iPhone Case for iPhone 13`, `iPhone Case for iPhone 14 Pro`):
     - Displays model selection chips (when more than 1 model exists).
     - Renders all variant SKUs under the active model with their descriptive name, color, SKU part number, and live stock indicator.
     - Staff can click "+" to add the SKU or adjust quantity with the stepper (`−`, input, `+`).
     - Multiple SKUs under the same or different accessory groups can be selected simultaneously.
3. **Selected Accessories Card & Accurate Part Number Naming:**
   - Selected accessories are pinned in a dedicated summary card at the top of the Accessories section, showing the full descriptive name and quantity stepper with a direct delete (✕) button.
   - Accessory items are formatted with their SKU part number: `formatAccessoryItemName(model, sku)` (e.g. `iPhone 13 Silicone Case with MagSafe - Marigold (MM243FE/A)`), ensuring Stock and Cashier identify the exact part number.
4. **Database Migration:**
   - Migration `202611190004_widen_session_accessory_name` widens `SessionAccessory.accessoryName` from `VARCHAR(64)` to `VARCHAR(191)` to safely store full Apple accessory names and SKU codes.

## D157 — Standard Glass Display Specification Separation from Color (2026-11-20)

Owner instruction via `/grill-me`: "มีสีเกินมา with standard glass Starlight และ with standard glass - Midnight ซึ่งเป็นส่วนของจอภาพ แต่ในสีดันมีติดมา". (Same implementation as D181 on develop). Amends D145 and D150.

1. **Context & Problem:**
   - Raw ERP product color data in Warroom occasionally contains `"with standard glass Starlight"` or `"with standard glass - Midnight"`.
   - `parseColorField` in `warroom-sync.service.ts` previously only parsed and stripped `"nano-texture glass"`, leaving `"with standard glass"` embedded in the color attribute.
   - This caused color options to show up as `"with standard glass Starlight"` and `"with standard glass - Midnight"` instead of clean colors (`"Starlight"`, `"Midnight"`), and prevented proper color swatch resolution.
2. **Standard Glass Parsing & Separation:**
   - Updated `parseColorField` in `apps/api/src/warroom/warroom-sync.service.ts` to detect and strip `/\b(?:with\s+)?standard(?:\s+glass)?\b/gi` in addition to nano-texture.
   - Sets `display: 'Standard Glass'` and strips punctuation, returning clean colors (`"Starlight"`, `"Midnight"`).
   - In `buildCatalog`, if a product model has no Nano-texture Glass SKUs, `display: 'Standard Glass'` is omitted from `item.attributes` (per D150), so staff are not forced to select an obvious single-choice glass step.
   - When a model does have Nano-texture Glass SKUs, peer SKUs retain `display: 'Standard Glass'`, enabling the 2-way glass selection step.
3. **Color Palette Management & Defense-in-Depth Sanitization:**
   - In `apps/api/src/colors/colors.service.ts` (`ColorsService.list` and `getColorMap`), colors from existing SKUs and `ProductColor` are automatically normalized via `colorOf()`. Any legacy `"with standard glass - Midnight"` is counted under `"Midnight"` and no longer appears as a separate unassigned color in the Admin Color Palette panel.
   - Added migration `202611200001_clean_standard_glass_color` to update existing MySQL database rows (`ProductSku.color`, `ProductSku.attributes`, and delete redundant `ProductColor` entries).
   - In `apps/web/src/features/session/catalog.ts` (`toCatalog` and `getSkuAttribute`), added a safety sanitizer for `color` to strip any lingering `with standard glass` / `with nano-texture glass` tokens if stale client caches exist.
4. **Sync Version Bump:**
   - Bumped `CATALOG_RULES_VERSION` from 10 to 11 in `warroom-sync.service.ts` to trigger automatic re-processing and attribute refresh across all branches.

## D181 — Standard Glass Display Specification Separation from Color (2026-11-20)

Owner instruction via `/grill-me`: "มีสีเกินมา with standard glass Starlight และ with standard glass - Midnight ซึ่งเป็นส่วนของจอภาพ แต่ในสีดันมีติดมา". Amends D145 and D150.

1. **Context & Problem:**
   - Raw ERP product color data in Warroom occasionally contains `"with standard glass Starlight"` or `"with standard glass - Midnight"`.
   - `parseColorField` in `warroom-sync.service.ts` previously only parsed and stripped `"nano-texture glass"`, leaving `"with standard glass"` embedded in the color attribute.
   - This caused color options to show up as `"with standard glass Starlight"` and `"with standard glass - Midnight"` instead of clean colors (`"Starlight"`, `"Midnight"`), and prevented proper color swatch resolution.
2. **Standard Glass Parsing & Separation:**
   - Updated `parseColorField` in `apps/api/src/warroom/warroom-sync.service.ts` to detect and strip `/\b(?:with\s+)?standard(?:\s+glass)?\b/gi` in addition to nano-texture.
   - Sets `display: 'Standard Glass'` and strips punctuation, returning clean colors (`"Starlight"`, `"Midnight"`).
   - In `buildCatalog`, if a product model has no Nano-texture Glass SKUs, `display: 'Standard Glass'` is omitted from `item.attributes` (per D150), so staff are not forced to select an obvious single-choice glass step.
   - When a model does have Nano-texture Glass SKUs, peer SKUs retain `display: 'Standard Glass'`, enabling the 2-way glass selection step.
3. **Defense-in-Depth Sanitization in Frontend:**
   - In `apps/web/src/features/session/catalog.ts` (`getSkuAttribute`), added a safety sanitizer for `color` to strip any lingering `with standard glass` / `with nano-texture glass` tokens if stale client caches exist.
4. **Sync Version Bump:**
   - Bumped `CATALOG_RULES_VERSION` from 10 to 11 in `warroom-sync.service.ts` to trigger automatic re-processing and attribute refresh across all branches.













## D182 — Tell STAFF when a new version is out; confirm errors in Thai (2026-11-20)

Owner, after a shop screen showed `Discount type selection is required before confirmation` on an order whose page had no discount picker at all.

1. **Why:** the tab had been open since before D146 shipped. Its old screens never asked for discount type or customer source, but the new API refused to confirm without them. STAFF could not fix it from that page, and the English message did not say what to do.
2. **New-version banner (web):** `components/NewVersionBanner.tsx`, mounted in `main.tsx`. It compares the entry script this tab loaded (`/assets/index-<hash>-g2.js`) with the one in a fresh `index.html`, fetched `no-store`. The check runs when the tab comes back into view or gets focus, and every 3 minutes. If they differ, a sticky banner appears: "มีเวอร์ชันใหม่ของระบบ … [โหลดหน้าใหม่]". It never reloads on its own, because STAFF may be halfway through an order (selection edits are saved as they are made). The banner is hidden on paper. In `vite dev` there is no built entry, so the check does nothing.
3. **Confirm errors in Thai (API):** `assertConfirmable` (D141) now says which field is missing and to press "กลับไปแก้ไข". For discount type and customer source (D146) it also says to reload first if the field is not on screen. The status code (400) is unchanged.
4. **Numbering:** D182 because develop already uses up to D181. Next free on develop is D183.

## D183 — A wrong serial shows what the branch really has of that model, from the FileMaker orders go to (2026-11-20)

Owner: "เวลาใส่ผิด ให้ fmp แจ้งกลับว่า stock model รุ่น MJXQ4ZP/A มีสินค้าทั้งหมด xx ชิ้น แต่ไม่พบ imei นี้ แล้วแสดง imei จริงตอนนี้ … ในสต็อกสาขานั้นจริงๆ". The owner chose: show it both at scan time and after sending; source = FileMaker live (not warroom).

1. **Which FileMaker.** The one orders go to (ADMIN's switch, D130). While that is the test FileMaker (`uat`), the D104 check is **always on**: SES reads the UAT copy over OData with the `FMP_UAT_*` settings it already sends with. The copy carries no shop traffic, and its answer is what its `ses` script will do (measured 2026-11-20: a model's units in one branch took 6 s cold and 0.2 s warm; by serial 0.15 s). For the real FileMaker the check still needs `SERIAL_CHECK=fmp`, which waits for KoB to index `ProductStore_detail::product_sn` and `product_upc` (D104: 15–30 s without them). Guards stay per FileMaker: one request at a time, a 10-minute pause after a failure, the real one never asked around warroom's pulls. Timeout is 5 s for the real one and 15 s for UAT.
2. **At scan time (stock screen).** When a scanned serial is not ready here (not in stock, another branch, not ready, another model), the answer also carries `model` and `branchUnits` = FileMaker's ready units of that part in this branch. The part is matched by its UPC in SES's catalog and the branch by its ERP id: `product_upc eq … and BranchStore_id eq … and status eq 'ready'`, at most 200, cached for a minute. The screen shows "รุ่น MJXQ4ZP/A ที่สาขานี้ FileMaker มี ready 13 เครื่อง" and the serials. A unit another open SES order already holds is struck through with its queue, because it cannot be used again (D92). The scanned serial itself is never listed. It still only informs: nothing waits for it.
3. **After sending.** The order's FMP status now carries `snMissing` (the serials FileMaker's `snCheck` left off the held bill, D119, at most 20). The order summary lists them with the reason. A button "ดู IMEI/SN รุ่น … ที่มีในสาขา" calls `GET /api/stock/branch-units?part=…[&branch=<code>, ADMIN]` (STOCK, STAFF, ADMIN; others get their own branch) for the same list.
4. **Not done.** FileMaker's `ses` script is unchanged (KoB owns it). It cannot list a model's units quickly without the index.
5. **Review fixes (Codex, same day).**
   - Listing a model's units on the **real** FileMaker needs its own switch, `SERIAL_CHECK_UNITS=fmp`. An index on `product_sn` (enough for `SERIAL_CHECK=fmp`) does not make the `product_upc` query cheap.
   - The after-send lookup asks the FileMaker the **bill** went to (`target=UAT|PRODUCTION` from the order's FMP status), not ADMIN's switch at that moment. The answer is keyed by order, has "ถามใหม่", and never shows on another order.
   - Labels for units held by an open SES order:
     - "ออเดอร์นี้": the order asking, sent as `session`, only compared
     - "คิว 012": another order of this branch
     - "ออเดอร์สาขาอื่น": another branch, whose queue is not shown
   - The same FileMaker question asked twice at once is sent once, and each FileMaker has its own queue. The units cache is keyed by FileMaker + UPC + branch. "more" counts FileMaker's raw rows.
   - Push mode `off` still reads the real FileMaker when `SERIAL_CHECK=fmp`, as before D183: the cashier still keys the bill in the real FileMaker.
   - D182 banner: the entry is read from the fresh `index.html`'s module script, the latest check decides (a stale copy mid-deploy no longer leaves it up), and checks do not overlap.

## D184 — The page locks while it waits for FileMaker or the server (2026-11-20)

Owner: "ตอนโหลด ทำให้กดอะไรไม่ได้ ได้ไหม มันทำให้ป้องกันการกดซ้ำหรือคนเข้าใจว่ามันไม่ทำงานได้". The owner chose **the whole screen** (not only the order's buttons, not only "send"), knowing STOCK then waits for each check before scanning the next unit.

1. **What waits.**
   - On the stock screen, saving a scan and its FileMaker check (D104/D183). The UAT check takes 0.1–0.5 s, or about 6 s after a few quiet minutes (measured 2026-11-20). The screen also waits for the checks of serials already saved when an order opens.
   - "ส่งให้แคชเชียร์", "เริ่มหา", "แจ้งสินค้าขาด/หมด", the cancel, and the cancel acknowledgement.
   - The after-send "ดู IMEI/SN รุ่น … ที่มีในสาขา" lookup and its "ถามใหม่", wherever the summary shows them.
2. **How.** `BusyOverlay` sets `#root` `inert`, so the page below takes no clicks, focus or typing. A full-screen layer shows a spinner and what it waits for, e.g. "กำลังเช็ค 3521… กับ FileMaker…".
   - The page locks at once, but dims only after 0.3 s, so the usual 0.1 s check does not flash.
   - The box that had the focus gets it back afterwards.
   - Overlays stack: the page stays locked until the last one ends.
3. **The scanner.** A barcode scanner types into the window, so it still reaches SerialScan's listener while the page is locked. A scan fired then is **not saved** and says so, in the overlay and after it: "… ยังไม่ได้บันทึก เพราะยังรอ FileMaker อยู่ · เช็คเสร็จแล้วสแกนเครื่องนี้ใหม่". The camera needs no guard: after a read it waits for "next box", which cannot be tapped while the page is locked.
4. **Never stuck.**
   - The screen waits for one FileMaker check for at most 15 s, the server's UAT timeout. A later answer still sets the mark.
   - Any wait past 20 s adds "รอนานกว่าปกติ … โหลดหน้าใหม่" with a reload button. What was saved stays saved.
5. **Unchanged.** The check still only informs (D104). Once it answers, "send" works whatever the verdict.

## D185 — Plain words for the U POS box; "can't find it?" picks a unit only after STOCK checks the box (2026-11-20)

The owner, looking at an order's FileMaker box: it reads too hard for a salesperson ("CREATED_SN_LATER saleID … (0 รายการ) … not found in stock · … ข้าม 1 เครื่อง · ลูกค้าใหม่ …"). The lock screen's "กำลังเช็ค … กับ FileMaker…" looked odd. They asked whether STOCK could look up the branch's units without typing. They chose: **scanning the box stays the way**. The list is the way out when STOCK is stuck, and a unit picked from it is confirmed against the box again.

1. **The U POS box** (label "U POS:", was "FileMaker:"). `fmpStatusText` now gives:
   - `text`: what happened, e.g. "ส่งเข้า U POS แล้ว บิลพักครบ 2 รายการ" or "ส่งเข้า U POS แล้ว แต่ยังขาด 1 เครื่องในบิล" (the count is `snMissing`)
   - `hint`: what to do
   - `detail`: FileMaker's own message (codes, saleID, the script's notes for the cashier). It is folded under "รายละเอียดจาก U POS", there for ADMIN and the cashier and out of the salesperson's way.

   The test FileMaker reads "[ระบบทดสอบ]". The serials left off the bill now sit in the same box, in the shop's words: "359837344056363 (รุ่น MJRU4ZP/A): ไม่พบเครื่องนี้ในสต็อก". ADMIN's FMP panel keeps its short codes.
2. **The lock screen** (D184) reads "กำลังตรวจสอบ IMEI/SN กับ U POS" / "กำลังบันทึก IMEI/SN" / "กำลังดึงรายการ IMEI/SN จาก U POS", then "กรุณารอสักครู่". No serial number is shown.
3. **"หาไม่เจอ? ดู IMEI รุ่นนี้ที่มีในสาขา".** A small button under each product's scan box, so STOCK can look before any wrong scan. It uses the same query as D183 (the FileMaker of ADMIN's push mode, STOCK's own branch).
   - Units another open order holds are struck through with their queue. Units this order already has read "ออเดอร์นี้", also those scanned after the list was fetched.
   - A free unit can be **tapped**, here or in the list that follows a wrong scan. "ใช้เครื่องนี้?" then shows the number large and asks STOCK to match every digit with the box. Only "ตรงกับกล่อง ใช้เครื่องนี้" saves it, the same way as a scan, with the same checks and lock.
4. **Not done.** SES does not record that a serial was picked rather than scanned. If the owner wants to see who picks, that needs a column and an API field.

## D186 — The till is written "U•POS" everywhere (2026-11-20)

Owner: "U•POS ทั้งหมดเลย". Every "U POS" a person can read now says "U•POS", like "U•Store". That covers:
- the web screens and messages
- the API's messages, e.g. "ADMIN ปิดการส่งเข้า U•POS (FileMaker) อยู่" and "แคชเชียร์ทำงานใน U•POS"
- the integration docs' titles ("SES ↔ U•POS integration API")
- code comments, tests, and the living docs (user guide, POS integration, permissions, …)

Not renamed:
- **`U-POS`**, the actor id stored on events U•POS reports (`actorStaffId`, `metadata.source`). It is data, and old rows keep it. The session log and the audit log show it as "U•POS".
- Applied migrations and the record of earlier decisions and meetings (this file, `meeting-feedback-2026-10-13.md`, `grilling-backlog.md`), which keep the name used then.
- Messages already stored, such as a skipped push's reason from before today.

## D187 — Require at Least One Payment Method on Selection and Confirmation (2026-11-23)

Staff reported: "เปลี่ยนให้ payment บังคับเลือกอย่างน้อย 1"

Previously, `payments` was optional during product selection (the legend displayed "(ไม่บังคับ)"), allowing staff to review and confirm orders without picking any payment method. Although split payment is supported, orders must declare how the customer intends to pay.

Decisions:
1. **Multi-select retained:** Staff can select one or multiple payment methods (e.g. Cash + Transfer, or Cash + Credit Card) for split payments.
2. **At least 1 required:**
   - Frontend validation (`paymentsAreValid`) requires `payments.length > 0` before staff can advance to "ตรวจสอบรายการ" (Review).
   - The fieldset legend reflects `Payment (จำเป็น · เลือกอย่างน้อย 1 ช่องทาง)`.
   - If no payment is selected, a notice prompts "กรุณาเลือกช่องทางการชำระเงินอย่างน้อย 1 ช่องทาง" and disables the review button.
   - If Full Credit Card or 0% Credit Card is chosen, card details remain enforced as per D127.
3. **Backend API enforcement:** In `assertConfirmable` (`sessions.service.ts`), `session.payments` must not be empty; attempting to confirm an order without payment rejects with `ยังไม่ได้เลือกช่องทางการชำระเงิน กรุณากด "กลับไปแก้ไข" แล้วเลือกช่องทางการชำระเงิน`.
4. **No pre-selection:** New orders leave payment methods unchecked by default so staff intentionally confirm the customer's intended payment method.

## D188 — Dynamic Admin-Configurable Accessory Categories & Specs Configurator (2026-11-23)

Staff and Admin requested: "ไม่ต้อง hardcode ไว้ ให้เป็นการเพิ่มเข้าไปและ admin สามารถมาแก้ไขได้เหมือนสินค้าหลัก", "หากแสดงแค่ 1 ปุ่มก้ให้ยาวเต็มกรอบ และลบส่วน Accessories ที่ hardcode ไว้ออก", and "ต้องการแบ่งแยกออกมาแบบรูป 2".

Previously, accessory groups were either hardcoded, flat, or lumped into a single giant "Accessories" accordion. Option buttons also shrunk awkwardly to text width.

Decisions:
1. **Product-Level Accordion Groups (Image 2 Alignment):**
   - Accessories are organized by their catalog product names (`Cables & Connectors`, `Charging Device`, `Device Protectors for Apple Devices`, `Earbud`, `Headphones and Speakers`, `iPad Case`, `iPhone Case`, `Lifestyle & Gadgets`, `Mice & Keyboards`, `Watch Accessories`, etc.) rather than lumped into a single "Accessories" header.
   - Each accordion header clearly shows the group name on the left and the model count (`{modelsCount} รุ่น`) with a rotating chevron on the right.
   - **Comprehensive Search:** The search input (`ค้นหาอุปกรณ์เสริม เช่น iPhone Case, Cable, Adapter..`) filters across group names, model names, and SKU names/colors, auto-expanding the first matched group.
2. **Customized Group Branching & Spec Rules:**
   - **No Color Step:** `Cables & Connectors`, `Charging Device`, `Earbud`, `Headphones and Speakers`, and `Lifestyle & Gadgets` do not divide by color (items add directly without color swatches).
   - **Charging Device:** Sub-models `Wall Charger` (spec: `wattage` only, no color) and `Wireless Charger` (direct items with add button).
   - **Watch Accessories:** `caseSize` (ขนาดตัวเรือน) > `band` (สายนาฬิกา) > `bandSize` (ขนาดสาย S/M, M/L) > `color` (สี).
   - **Wallet & Lanyards:** Sub-models `Wallet` (`FineWoven Wallet with MagSafe` > `color`) vs `Lanyards` (`Crossbody Strap` / `Wrist Strap` > `color`).
   - **Pencil:** Directly presents Pencil models/SKUs without a redundant "Pencil" model selector.
   - **Mice & Keyboards:** Sub-models `Mouse` (direct items), `Magic Keyboard` (`touchId` > `numericKeypad` > `language` > `color`), and `Trackpad` (direct items).
   - **iPhone Case:** iPhone model (default to cart's iPhone if present) > `caseType` > `color`.
   - **iPad Case & Keyboard:** iPad Case (`caseType` > `color`) and Magic Keyboard for iPad (`type` > `language` > `color`), both defaulting to cart's iPad if present.
   - **Device Protectors for Apple Devices:** Sub-models `AirTag Case` (`type` > `color`) and `Remote Case` (direct items).
3. **Apple Store-style Step-by-Step Configurator (`AccessoryCategoryPicker`):**
   - **Full-width and Grid Alignment:** When an option step has only 1 choice, it spans 100% full width (`cols-1`). Two short choices render in equal 50/50 columns (`cols-2`).
   - **Single-model Auto-Select:** If a group has only 1 model (such as `Earbud` or `Headphones and Speakers`), it skips the redundant model picker and goes straight to the options.
   - **Deduplication:** Models with duplicate or differing casing from ERP (e.g. `APPLE Care for Apple Watch` vs `Apple Care for Apple Watch`) are merged cleanly by normalized name.
   - **Smart Model Search:** Groups with more than 6 models (such as `iPad Case` with 17 models) provide a model search filter input for instant filtering.
   - **Smart Cart Pre-selection:** If a device (iPhone or iPad) exists in the cart, compatible accessory cases automatically pre-select that model, while allowing staff to click "เปลี่ยนรุ่น" at any time.
4. **Instant Add to Cart:**
   - Clicking the final spec (e.g. Color) automatically adds the accessory item (+1) with clear badge feedback and immediate cart updates.

## D189 — The real U•POS serial check is on: the index was there all along (2026-11-24)

Owner, on the step left after D183: "ช่วยเข้า fmp แล้วทำให้ผมหน่อย ใน prod" (index `ProductStore_detail::product_sn` / `product_upc`, measure, switch on).

1. **No index to make.** The prod UFService design copy (Save a Copy as XML, 2026-11-12) has `product_sn`, `product_upc`, `status` and `BranchStore_id` of `ProductStore_detail` indexed "All", last changed 2026-09-22 by KoB. So D104's reading of the 2026-11-05 measurement was wrong: those queries (30 s at 14:04, 15 s at 15:47) ran in shop hours with the index already in place. Nothing was changed in FileMaker.
2. **Measured on prod, 2026-11-24 09:37 (before the shops open), one query at a time:**
   - by serial: 2.38 s for the first request (new connection), then 0.02 s
   - ready units of MJXQ4ZP/A at ISTA: 0.10 s (5 units)
   - SES's own `SerialCheckService` against PRODUCTION: units 2.4 s (fresh process), a serial at another branch 0.06 s ("other-branch", with that branch's 4 units)
3. **Switched on.** `SERIAL_CHECK=fmp` and `SERIAL_CHECK_UNITS=fmp` are set on the api app in Coolify (restarted 09:38). They act when ADMIN's push switch is "production" (or "off"). It is `uat` today, which already asks the test FileMaker. One exception acts now: the after-send lookup of an order whose bill went to the real U•POS asks the real one.
4. **Open risk: shop hours.** The slow answers of 2026-11-05 came under shop load, not from a missing index. The D104 guards stay unchanged: one request at a time, 5 s, no retry, a 10-minute pause after a failure, and nothing around warroom's pulls. So at worst one slow query reaches the server every 10 minutes. Watch the api's `SerialCheck` log lines in the first shop hours after the push switch goes to "production". If they time out, remove `SERIAL_CHECK_UNITS` first (the serial check stays), then `SERIAL_CHECK`, and restart.
5. **Also:** the two "off" reasons a user can see now say U•POS instead of FileMaker and drop the setting names ("ยังไม่เปิดการดูรายการเครื่องจาก U•POS จริง").

## D189 — Accessories Configuration Flow Refinements & Version Indicator (2026-11-24)

User requested:
- Version display in bottom-left sidebar footer
- Remove color selection from Cables & Connectors, Earbud (AirPods Pro 2nd Gen same as 3rd Gen), Headphones and Speakers, Lifestyle & Gadgets (Pencil Tips), Pencil, Software & Care
- Both Wall Charger and Wireless Charger divide by wattage (จำนวนวัตต์) first, without any color step
- iPad Case split into `iPad Case` vs `iPad Keyboard Case` prior to model selection
- Wallet & Lanyards: ensure Wrist Strap has color selection restored
- Watch Accessories: strict order of ขนาดตัวเรือน (caseSize) > สาย (band) > ขนาดสาย Band Size (bandSize: S/M, M/L) > สี (color)

Decisions:
1. **Sidebar Version Indicator:** Added `sidebar-version-tag` (`v1.0.0`) at the bottom of the navigation sidebar footer (`App.tsx` and `styles.css`), sourced from `apps/web/src/version.ts`.
2. **Strict Zero-Color Categories:**
   - `Cables & Connectors`, `Charging Device`, `Earbud`, `Headphones and Speakers`, `Lifestyle & Gadgets`, `Pencil`, `Software & Care`, `Mouse`, `Trackpad`, `Remote Case`, and `Pencil Tips` strictly have zero color options. Items are added directly.
   - For `Earbud`, AirPods Pro 2nd Gen follows the same behavior as AirPods Pro 3rd Gen (direct selection without color swatches).
3. **Charger Wattage Flow:**
   - Both `Wall Charger` and `Wireless Charger` under `Charging Device` divide by wattage (`จำนวนวัตต์`) first when wattage specs are present, and list items directly for selection without any color step.
4. **iPad Case Two-Tier Hierarchy:**
   - Opening `iPad Case` presents a top-level selection between `[ iPad Case ]` and `[ iPad Keyboard Case ]`.
   - `iPad Case`: Filters to standard non-keyboard cases, defaulting to cart's iPad model if present. Steps: `caseType` (ประเภทเคส) > `color` (สี).
   - `iPad Keyboard Case`: Filters to Magic Keyboard cases, defaulting to cart's iPad model if present. Steps: `language` (ภาษาแป้นพิมพ์: Thai / US English) > `color` (สี).
   - Staff can switch sub-group with "เปลี่ยนประเภท" and switch model with "เปลี่ยนรุ่น".
5. **Wallet & Lanyards Color Extraction:**
   - Enhanced `getSkuAttribute(s, 'color')` to detect color from bracket, parentheses, hyphenated suffixes, and standard color keywords, ensuring `Wrist Strap` and `Crossbody Strap` reliably present color swatches.
6. **Watch Accessories Unified 4-Step Flow:**
   - Combines all Watch Accessories models into a single unified model so staff immediately steps through:
     `ขนาดตัวเรือน` (caseSize) > `สายนาฬิกา` (band) > `ขนาดสาย (Band Size)` (bandSize) > `สี` (color).

## D190 — Auto-versioning Git Hook, Explicit Accessory Add Button, & Image URL Color Palette with SKU Hover Tooltips (2026-11-24)

Staff and Admin requested:
1. Version auto-updates every time code is pushed.
2. Replace "เลือกชิ้นอื่นต่อ" with explicit "เพิ่มสินค้า" button to confirm adding configured item to "รายการที่เลือก" of Accessories.
3. Color Palette: support image URLs in the Hex Code field so external image textures can be used as color swatches.
4. Color Palette: hovering over the "จำนวน SKU" tag displays a floating popover listing all SKUs associated with that color.

Decisions:
1. **Auto-updating Version on Push / Build:**
   - Created `scripts/update-version.mjs` which reads git commit count and short hash (`1.0.<commit_count>-<short_hash>`) and writes `apps/web/src/version.ts`.
   - Wired into `.git/hooks/pre-push` and `apps/web/package.json` (`prebuild` hook) to ensure the version is refreshed before builds and pushes.
2. **Explicit "เพิ่มสินค้า" Workflow:**
   - Instead of immediately auto-adding an accessory upon selecting the last attribute, staff reviews their selected specifications and clicks a prominent **"เพิ่มสินค้า"** (+1) button.
   - For direct SKU lists (e.g. Cables, Earbuds), items display a clear `เพิ่มสินค้า` action.
   - The feedback banner confirms the addition and provides `เพิ่มสินค้า (+1)` and `เลือกแบบอื่น` actions.
3. **Image URL Support in Color Palette:**
   - Widened `ProductColor.hexCode` from `VarChar(16)` to `VarChar(512)` in `apps/api/prisma/schema.prisma` and applied migration `202611240001_widen_product_color_hex_code`.
   - `UpsertColorDto` accepts either a standard hex color (`#RRGGBB`) or an image URL (`http://`, `https://`, `data:image/`).
   - Color swatch renderers in `ColorsPanel`, `AccessoryCategoryPicker`, and `SkuPicker` display image textures (`backgroundSize: cover`, `backgroundPosition: center`) when given a URL.
4. **Color Palette SKU Hover Tooltip:**
   - `ColorsService.list()` selects `{ sku, name }` for all SKUs and returns `skus: ColorSkuInfoDto[]`.
   - `ColorsPanel` renders `SkuHoverCell`, displaying a floating popover when hovering over `N SKU` with the list of SKU part numbers and product names.

## D191 — Direct Accessory Addition, Compact Charger Wattage Grid, & iPad Sub-Group Header Spacing (2026-11-24)

Staff and Owner requested:
1. "หาก มีปุ่ม เพิ่ม แล้ว ไม่ต้องมี/กด เพิ่มสินค้า เพื่อเพิ่มสินค้าอีก": When a `+` button is present on an accessory card or direct SKU list, clicking it adds the item directly to the cart. Do not display a duplicate/confusing bottom feedback banner requiring another "เพิ่มสินค้า" press.
2. "Charging Device > Wall Charger > จำนวนวัตต์ ที่แสดงต่อบรรทัด ได้หลายอัน เพื่อให้กระทัด แต่ทุกกล่องขนาดเท่ากัน": In Wall Charger, display wattage options in a compact multi-item per row grid where each button has identical dimensions.
3. "ส่วน ประเภท และ ปุ่ม เปลี่ยนประเภท ให้มีกาเว้นห่างจากกรอบด้วย": Provide proper spacing and padding between the iPad Case sub-group bar (`[ iPad Keyboard Case ]` and `[ เปลี่ยนประเภท ]`) and the outer card borders.

Decisions:
1. **Direct Add Action without Redundant Bottom Banner:**
   - Removed the bottom confirmation banner and its duplicate `เพิ่มสินค้า` button.
   - For candidate matches that resolve to a single SKU, a dedicated action row renders with `+` (or `ในรายการ (X)`). Clicking it immediately adds the item to `cartAccessories` and updates the count in place.
   - Direct SKU list items retain their individual `+` / `ในรายการ (X)` action buttons with immediate cart updates.
2. **Compact Uniform Wattage Grid:**
   - For `st.spec.key === 'wattage'` in `AccessoryCategoryPicker`, the options render in a CSS grid (`gridTemplateColumns: 'repeat(auto-fill, minmax(78px, 1fr))'`, `gap: 8px`, `minHeight: 46px`) with centered labels. All wattage boxes maintain uniform size and alignment across rows.
3. **iPad Sub-Group Header Spacing:**
   - Restructured the sub-group indicator row in `AccessoryCategoryPicker` to use `.spec-config-header` with `padding: 14px 18px`, a subtle background tint (`var(--bg-subtle, #f8fafc)`), and a bottom border. This ensures clear visual separation and comfortable margin from the outer `.spec-config-box` border.

## D192 — Incremental Patch Versioning via version.json and Pre-commit Hook (2026-11-24)

Staff and Owner requested via `/grill-me`:
"ส่วนของ version เป็นการเพิ่ม version ไปเรื่อยๆ เช่น 1.0.0 เป็น 1.0.1"
Supersedes the git-hash based version string format from D190 (`1.0.<commit_count>-<hash>`).

Decisions:
1. **Semantic Incremental Version Source:**
   - Stored in root `version.json` with baseline format `{"version": "1.0.0"}`.
   - Versioning strictly follows sequential patch increments: `1.0.0` -> `1.0.1` -> `1.0.2` ...
2. **Version Bump Tooling:**
   - Created `scripts/bump-version.mjs` which reads `version.json`, increments the patch component by +1, updates `version.json`, and generates `apps/web/src/version.ts`.
   - Updated `scripts/update-version.mjs` to synchronize `apps/web/src/version.ts` with `version.json` during build without incrementing, preventing unintended version jumps during local testing or CI.
3. **Automated Pre-commit Hook:**
   - Installed `.git/hooks/pre-commit` hook to automatically invoke `scripts/bump-version.mjs` and stage `version.json` and `apps/web/src/version.ts` on each commit.
   - Developers work normally with `git commit` and `git push` without encountering git ref-lock conflicts.
4. **Sidebar Display:**
   - Displays `v1.0.0`, `v1.0.1`, etc. in the navigation sidebar footer (`.sidebar-version-tag`).

## D193 — Compact Wattage Grid Matching & Direct Bottom "เพิ่มสินค้า" Button (2026-11-24)

Staff and Owner requested via `/grill-me`:
1. "ทำไมจำนวนวัตต์ ยังคงแสดงอย่างละบรรทัด": Ensure wattage options strictly render in a compact multi-button per row grid (3-4 buttons per row) even when data keys or labels vary.
2. "ไม่ต้องแสดง รายการสรุป(เลือกสินค้า)ด้านล่างเพิ่มเพื่อให้กดเลือก หากจบที่ สี เพิ่มปุ่ม เพิ่มสินค้า ด้านล่างไปก่อน": When attribute configuration reaches the final step (e.g. Color), do not render an extra intermediate SKU summary card or "เลือกสินค้า" section. Instead, render a prominent "เพิ่มสินค้า" button at the bottom of the card.

Decisions:
1. **Resilient Wattage Grid Detection:**
   - Evaluates `isWattage` matching `st.spec.key.includes('watt')`, `st.spec.label.includes('วัตต์')`, or options conforming to `/^\d+\s*w$/i`.
   - Renders in `repeat(auto-fill, minmax(78px, 1fr))` grid with uniform `minHeight: 46px` and centered labels.
2. **Clean Bottom "เพิ่มสินค้า" Button:**
   - When configured steps resolve to 1 candidate SKU (`allStepsCompleted && candidates.length === 1`), removes the SKU info summary card.
   - Renders a prominent full-width action button at the bottom: `เพิ่มสินค้า` (or `เพิ่มแล้ว (X ชิ้น)` when in cart).
   - Direct item lists without steps (e.g. Cables & Connectors, Earbuds) continue to display item rows with individual add buttons.

## D194 — Hierarchical Customer Acquisition Channel Survey UI & Store Pickup (2026-11-24)

Staff and Owner requested via `/grill-me`:
"ส่วน ลูกค้ามาจากช่องทางใด * แก้ไขให้เป็นรูปแบบแบบในภาพ โดยที่รายละเอียดภายในอื่นๆ จะแสดงต่อเมื่อ กด อื่นๆ แล้ว"
- Walk-in
- Store Pickup
- อื่นๆ และให้เลือกรายละเอียดภายใน (10 รายการย่อย: Facebook, Instagram, TikTok, LINE / LINE OA, ค้นหาใน Google, Influencer / KOL, เพื่อนหรือคนรู้จักแนะนำ, งานอีเวนต์ / บูธ / ออกร้าน, ใบปลิว / สื่อสิ่งพิมพ์, เป็นลูกค้าเก่า / เคยใช้บริการแล้ว)

Decisions:
1. **Schema, STORE_PICKUP & OTHER Enum:**
   - Added `STORE_PICKUP` and `OTHER` to `CustomerSource` enum in Prisma schema and migration `202611240002_add_store_pickup_customer_source`.
   - Updated backend DTO `CUSTOMER_SOURCES` (14 total values) and tests.
2. **Hierarchical 3-Card Layout:**
   - Reorganized the flat grid in `SelectionEditor.tsx` into 3 stacked rounded cards matching the reference design:
     - **Walk-in**: "ลูกค้าเข้ามาซื้อสินค้าหรือใช้บริการที่หน้าร้าน"
     - **Store Pickup**: "ลูกค้าสั่งซื้อผ่านเว็บไซต์และเข้ามารับสินค้าที่หน้าร้าน"
     - **อื่น ๆ**: "รู้จักผ่านโซเชียล ป้ายโฆษณา หรือช่องทางออนไลน์อื่น"
   - Single-select mutually exclusive radio behavior adhering to web theme color (`#0abab5`).
   - Section header updated to "ลูกค้ามาใช้บริการผ่านช่องทางไหน *" with subtext "ตอบครั้งเดียว ระบบจะเติมให้ทุก survey ของลูกค้าคนนี้".
3. **Expandable Sub-options under "อื่น ๆ":**
   - Clicking "อื่น ๆ" card immediately selects "อื่น ๆ" (`OTHER`), highlights the card with radio dot, and reveals the sub-channel selector ("ระบุช่องทาง") rendering 10 pill/chip buttons.
   - If staff clicks a specific chip (e.g. `Facebook`, `TikTok`), `customerSource` is updated to that specific enum (`FACEBOOK`, `TIKTOK`, etc.).
   - If staff leaves it as "อื่น ๆ", `OTHER` is stored, satisfying validation without blocking order review.
   - Selecting "Walk-in" or "Store Pickup" switches selection and collapses "อื่น ๆ".

## D195 — System-Wide Custom Radio Cards & Dot Design Harmonization (2026-11-24)

Staff and Owner requested via `/grill-me`:
"เปลี่ยน Radio จุดอื่นๆ ที่เป็น จุด ให้ตอนเลือก แสดงจุดแบบนี้ด้วย
เส้นขอบเมื่อถูกเลือก (Selected Border): ปรับเป็นสีหลักของเว็บ var(--primary, #0abab5) หนา 2px เด่นชัด
พื้นหลังเมื่อถูกเลือก (Selected Background): ปรับเป็นสีเขียวอ่อนนุ่มนวล var(--primary-subtle, #e8f7f6)
จุดวงกลมวิทยุ (Radio Dot): ขอบและจุดวงกลมด้านในเปลี่ยนเป็นสี var(--primary, #0abab5)
หัวข้อเมื่อถูกเลือก: เปลี่ยนเป็นสีเขียวเข้ม var(--primary-dark, #0d3b39)
ปุ่มช่องทางย่อย (Chips): เมื่อถูกเลือกจะใช้พื้นหลังสี var(--primary, #0abab5) ตัวหนังสือสีขาว พร้อมเงาสีเขียวมิ้นต์กลมกลืนกับทั้งระบบ"

Decisions:
1. **Unified Custom Radio Classes (`styles.css`):**
   - Introduced `.custom-radio-card`, `.custom-radio-circle`, `.custom-radio-dot`, `.custom-radio-title`, and `.custom-radio-subtext`.
   - Selected state: 2px border `var(--primary, #0abab5)`, background `var(--primary-subtle, #e8f7f6)`, inner dot `var(--primary, #0abab5)`, and title text `var(--primary-dark, #0d3b39)`.
2. **Applied Across All Radio Components:**
   - **Receipt Type (`SelectionEditor.tsx`):** Replaced native `<input type="radio">` with `.custom-radio-card` and `.custom-radio-dot`.
   - **Cancellation & Outcome Reasons (`ReasonForm.tsx`):** Upgraded reason options to use `.custom-radio-card` with clean dots and active highlight.
   - **Item Replacement Selection (`ChangeItemModal.tsx`):** Replaced default blue radio styling with system theme `.custom-radio-card`.
   - **Discount Type (`SelectionEditor.tsx`):** Standardized active border to 2px `var(--primary, #0abab5)` and background to `var(--primary-subtle, #e8f7f6)`.

## D196 — Color Palette Garbage Filter & Manual SKU-to-Color Management (2026-11-24)

Staff and Admin reported via `/grill-me`:
"Thai , S/M , M/L , C Power Adapter , THA , FAE , Large , Natural , Touch Surface , (Late 2024) , inch , M , XL , 4 Pack , 512GB , C Cable , C Digital AV Multiport Adapter , C to 3.5 mm Headphone Jack Adapter , C to Lightning Cable , C to SD Card Reader , Demo , in, M4, 2025) , Late 2022 , 1 Pack , 256GB, 4 pack, A16, C , C Charge Cable, C to Apple Pencil Adapter, C to Lightning Adapter, C to Magsafe 3 Cable, C to USB Adapter, C VGA Multiport Adapter, C Woven Charge Cable, C, Left, CI/AR, INT, C, Right, CI/AR, INT, C), C) to Thunderbolt 2 Adapter, Citrus Eng เป็น Citrus, in MacBook Pro, inch MacBook Air ไม่ใช่สี และอีกหลายอย่าง ให้สามารถจัดการส่วนนี้ด้วยได้ไหม เช่น เพิ่มและผูก sku เอง ลบ อันที่ไม่ใช่เองได้และผูกเอง"

Decisions:
1. **Automated Non-Color Filter (`isNonColor`):**
   - Implemented in both backend (`colors.service.ts`) and frontend (`catalog.ts`).
   - Automatically filters out band sizes (S/M, M/L, Large), capacities (256GB, 512GB), wattages, pack counts (4 Pack), layout/region codes (Thai, THA, ENG, INT), hardware accessories (Cables, Adapters, Multiports), chipset/year tags (M4, A16, Late 2024), and stray leftovers.
   - Normalizes color names (e.g. `Citrus Eng` -> `Citrus`).
2. **Permanent SKU Color Binding (`colorOverride` on ProductSku):**
   - Added `colorOverride Boolean @default(false)` column to `ProductSku`.
   - When Admin manually binds or reassigns a SKU to a color, `colorOverride` is set to `true`.
   - ERP Warroom sync respects `colorOverride` and does not overwrite manually bound colors.
3. **Admin SKU Management & Migration UI (`ColorsPanel.tsx`):**
   - Added SKU Management modal allowing Admin to view, bind new SKUs, or transfer SKUs to other colors.
   - When deleting a color with bound SKUs, Admin can choose to migrate all SKUs to another color (e.g. `Citrus Eng` -> `Citrus`) or unbind all SKUs.

## D197 — Instant Scroll-to-Top on Step and Stage Transitions (2026-11-23)

Staff reported: "เวลาเปลี่ยน step เลื่อนกลับมาที่บนสุด บางทีเลื่อนอยู่ล่างสุด แต่พอไปที่ step ถัดไปหน้าจอกลับอยู่ด้านล่าง ทั้งที่ควรเริ่มที่บนสุด"

When moving across workflow stages (e.g. from selecting products/accessories scrolled to the bottom to the review/confirmation screen, returning to edit, or between customer survey steps), the screen could remain scrolled down due to:
1. `scrollIntoView({ block: 'nearest' })` failing to bring the top of the container into view if elements were considered partially visible.
2. In mobile viewport or desktop panels, `overflow-y: auto` is on `main` and `.staff-main-panel`, so `window.scrollTo` alone does not scroll the panel.
3. Step transitions (survey responses, review step toggling) were not comprehensively triggering the scroll reset effect.

Decision:
1. **Instant scroll (`behavior: 'instant'`):** Scroll resets immediately to `top: 0` without smooth animation to avoid disorienting staff or delaying interaction.
2. **Multi-container reset:** Automatically resets `scrollTop = 0` on `window`, `document.documentElement`, `document.body`, `main`, `.staff-main-panel`, `.staff-layout`, and `.staff-workspace`.
3. **Step & stage trigger:** Tracks `currentStepIndex`, `form`, session state, survey completion, and active session switches, executing both immediately and via `requestAnimationFrame`/`setTimeout(50ms)` to ensure newly mounted DOM content and layout reflows start at the top. Also directly hooked into review ("ถัดไป") and back ("กลับไปแก้ไข") button actions.

## D198 — Dual Customer Survey for Purchase & Unbought Recommended Products (2026-11-25)

Staff and Admin reported via `/grill-me`:
"แบบสำรวจ จำเป็นต้องทำทั้ง ซื้อ และ ไม่ซื้อ โดย ไม่ซื้อมาจากสินค้าที่แนะนำ และไม่ได้ซื้อ"

Previously (D160), sessions only triggered a `BUY` survey if purchase was confirmed, or a `NOT_BUY` survey if the session was cancelled (`CUSTOMER_CANCELLED`). However, in real customer journeys, staff recommend accessories and ecosystem devices in Step 3 (`ProductRecommendationsStep`), and customers often purchase their main device while declining some or all recommended accessories/devices.

Decisions:
1. **Unbought Recommended Products Definition (`getUnboughtRecommendedProducts`):**
   - Automatically identified as any item marked as `RECOMMENDED` or `INTERESTED` in Step 3 that was not included in the finalized order (`session.selection.items` or `session.selection.accessories`).
   - If customer purchases all recommended items, or no recommendations were made, the session only performs the `BUY` survey (skipping `NOT_BUY`).
   - If the entire session is cancelled (`CUSTOMER_CANCELLED`), only the standard `NOT_BUY` survey is presented as before.
2. **Two-Step Survey Modal Flow (`SessionSurveyModal.tsx`):**
   - When purchase is confirmed and unbought recommended items exist, the survey modal presents a 2-step flow:
     - Step 1: แบบสำรวจ: การซื้อสินค้า (`BUY`)
     - Step 2: แบบสำรวจ: สินค้าแนะนำที่ไม่ซื้อ (`NOT_BUY`)
   - In Step 2, a highlighted amber card prominently lists all unbought recommended product names (`unboughtProducts`), prompting staff to record the customer's reasons for declining those specific items.
   - Staff can click "ไว้ทำทีหลัง" (Postpone) at any step to unblock their screen for the next customer.
3. **Survey Workspace & Nav-Counter (`SurveyWorkspace.tsx`, `App.tsx`):**
   - Sessions with dual surveys remain consolidated into a single card per queue in the Survey Workspace.
   - Distinct badges (`[ซื้อ: สำเร็จ / ค้างทำ]`, `[สินค้าแนะนำ: สำเร็จ / ค้างทำ]`) display the completion status of each survey part.
   - The action button dynamically prompts the remaining step (e.g., "ทำแบบสำรวจสินค้าแนะนำ").
   - Nav-counter dynamically tracks sessions where either survey remains pending.
   - "ดูผลสำรวจ" displays both survey responses and the unbought recommended items.
4. **Data Persistence & CSV Export:**
   - Added `unboughtProducts JSON NULL` to `SurveyResponse` model and migration `202611250002_survey_unbought_products`.
   - Included unbought recommended products in survey CSV exports and in Session Logs details.

## D199 — SKU label prices come from warroom, shown quietly on the product picker (2026-11-30)

WorkTrack SES-42 (sitthida, 2026-11-23): "ต้องการทราบราคาของสินค้านั้นๆ ใน ses เราจะดึงมาจาก warroom ได้ไหม หรือดึงจากสินค้าจริงได้เลย".
Options were compared on 2026-11-29 (warroom, FileMaker OData, the DAPP website); the owner, 2026-11-30: "แสดง ดึงราคามาได้เลย", and SKU
prices "แสดงด้วยแต่อาจจะต้องออกแบบหน่อยให้มันไม่เด่นมาก". **This is an exception to "SES shows no prices" (D58, requirements §20) for the
product picker only**: receipts, orders, the FileMaker message and reports still carry no money amounts.

1. **Source.** Warroom `mart.stock_mv.price_sell`, a copy of FileMaker's `ProductStore::Price_Sell` (the label price the cashier's bill
   uses), refreshed with the stock at warroom's slots (12:15, 15:15, 18:15, 21:15, 23:45). SES already reads `stock_mv` every ~10 min, so
   no new connection and no extra ERP load. Measured 2026-11-29: one price per part for 5,221 of 5,225 parts, the same in all 16 branches
   (e.g. MJXQ4ZP/A 52,900); 4 parts carry two prices, 17 none or 0.
2. **Stored** in `ProductSku.price` (`DECIMAL(10,2)`, nullable). The column and its migration `202611160004_sku_price` are taken byte for
   byte from `develop` (SES-28, 2026-11-16), so the branches merge cleanly and `prisma migrate deploy` applies it after newer migrations
   (checked against a database at main's head).
3. **Sync rule.** Each run in mode `on` (not shadow, not a dry run) takes the lowest positive `price_sell` of a part across branches and
   writes it to every SKU with that code (case-insensitive), changed prices only. **Warroom wins** over a price typed by hand for the same
   code; a SKU whose part warroom does not price, or prices 0, keeps what it has. An older `stock_mv` without `price_sell` still syncs
   (no prices). The run summary gains `prices {priced, updated}` and the log line `prices ~N`.
4. **Shown** (`GET /products` returns `price` per SKU): the model list shows "เริ่ม ฿x" (the lowest price of the SKUs the branch can
   pick), each option card shows "เริ่ม ฿x" for its SKUs, the leftover SKU list and the picked SKU show the exact price. All of it in
   small muted text (`.price-note`), never bolder than the stock text. No price, nothing shown.
5. **Order unchanged.** "New products on top" (owner) is how D109 already sorts models: pinned first, then the newest UPC.
6. **Limits.** A price changed in FileMaker shows after warroom's next slot (up to ~3 h in the day; 23:45 to 12:15 overnight). It is the
   label price: shop promotions and discounts are not in it. A part no branch stocks drops out of `stock_mv` and keeps its last price.

## D200 — SKU label prices displayed on AccessoryCategoryPicker (2026-11-30)

Follow-up to D199 requested via `/grill-me`: "มีดึงข้อมูลราคา เพื่อแสดงราคาเริ่มต้นของสินค้าไหม".
Extended the quiet `.price-note` display from `SkuPicker` to `AccessoryCategoryPicker`:

1. **Model & Subgroup Cards:** Shows "เริ่ม ฿x" via `fromPriceText(...)` alongside the count of models/types (e.g. iPad Case vs iPad Keyboard Case, and accessory model choices).
2. **Spec Option Cards:** Shows "เริ่ม ฿x" for in-stock options across step cards and compact chip steps.
3. **Single Resolved SKU Footer:** Shows the resolved SKU code and label price in a subtle banner above the "เพิ่มสินค้า" button, identical to `SkuPicker`.
4. **Direct SKU Cards:** Fallback and candidate SKU lists display the exact formatted price `formatBaht(sku.price)` next to the SKU code.
5. **D58 & D199 Consistency:** Prices remain display-only in the picker; receipts, orders, and ERP outbound continue to carry no price data. Missing or zero prices show nothing.
6. **Model List Layout:** Model options in `SkuPicker` use horizontal flex row (`justify-content: space-between; align-items: center;`) with model name on the left and 'เริ่ม ฿x' right-aligned on the card.

## D201 — SKU label prices in Step 1 (Walk-in Interested Products) (2026-11-30)

Staff and Owner requested via `/grill-me`:
"เพิ่มการแสดงราคาให้ step 1 ด้วย" (เหมือนใน step 5 ทั้งในขั้นตอนการเลือกสเปก/รุ่นย่อย และกล่องรายการสินค้าที่เลือกแล้วด้านล่าง)

Decisions:
1. **Consistency with Step 5:**
   - In Step 1 (`WalkInForm`), the 8 Category tiles remain clean without price tags (matching Step 5).
   - `SkuPicker` displays "เริ่ม ฿x" on model cards and spec option cards.
2. **Out of Stock Price Visibility:**
   - In Step 1, customers are allowed to express interest in out-of-stock products (`allowOutOfStock: true`).
   - Extended `SkuPicker` to display `fromPriceText(matchingSkus)` on spec options (standard and compact chips) regardless of stock status, allowing staff to inform customers of item prices even when out of stock.
3. **Selected Interested Products Badge Styling:**
   - Upgraded the price badge in Step 1's selected items list (3 bottom cards) to match Step 5's mint badge (`background: #f0fdfa`, `border: 1px solid #ccfbf1`, `color: #0f766e`, `padding: 2px 8px`, `border-radius: 6px`).

## D202 — Customer Purchase History Display upon Phone Lookup in Step 2 (2026-11-30)

Staff and Owner requested via `/grill-me`:
"จากเดิมที่เมื่อ ค้นหาประวัติจากเบอร์โทรศัพท์ลูกค้า (ไม่บังคับ) แล้วจะแสดงเพียงรายการสินค้าที่ลูกค้าใช้งานอยู่ ให้แสดงรายการสินค้าที่ลูกค้าเคยซื้อจากประวัติด้วย โดยตัวอย่างการแสดงผลแบบในภาพ โดยที่ยังคงธีมสี web อยู่"

Decisions:
1. **Data Source:**
   - Previous customer purchases are retrieved from past confirmed/completed sessions (`CustomerSession`) in the SES database matching the customer's phone number.
   - Includes both main products (`session.items`) and accessories (`session.accessories`).
2. **Backend API (`GET /sessions/customer-history`):**
   - Returns `{ phone, currentAppleDevices, purchaseHistory }`.
   - Each purchase item contains `id`, `category`, `title`, `subtitle`, `purchasedDateText` (e.g. "25 พ.ย. 69" with day, Thai short month and 2-digit BE year), and `purchasedAt` (ISO string).
   - Automatically determines accessory category, brand, and device compatibility (e.g. `Wiwu · ใช้กับ iPhone 17 Pro Max`).
3. **UI Layout & Web System Theme (`CustomerPurchaseHistoryCard`):**
   - Renders a clean card under the phone input in Step 2 ('สินค้า Apple ที่ใช้') when history is found.
   - Header: Masked phone number (`080-XXX-7546` via `maskDisplayPhone`) on the left, pill badge `✓ พบประวัติลูกค้า` in system mint (`background: var(--primary-subtle, #e8f7f6)`, `color: var(--primary-dark, #0d3b39)`) on the right, and expand/collapse toggle.
   - Subheader: "สินค้าที่เคยซื้อ" on the left and total item count "{N} รายการ" on the right.
   - Item Row: Category and Thai purchase date on top, bold item title in the middle, and brand / compatibility in muted text below.
   - Mobile-Friendly: Bounded by max height with vertical scroll for long lists.
   - Coexistence: Still auto-selects existing Apple devices in the category tiles above as before (D135).

## D203 — Per-Product NOT_BUY Customer Survey Responses (2026-12-01)

Staff and Owner requested via `/grill-me`:
"การทำแบบสำรวจในส่วนของสินค้าที่ไม่ซื้อ จะเป็นการตอบแยกกันของแต่ละสินค้า"
Extends D198 (Dual Survey) so unbought items are answered individually per product rather than sharing a single combined `NOT_BUY` response.

Decisions:
1. **Scope (`getUnboughtProductsForSurvey`):**
   - **Purchase sessions (Dual Survey):** Each unbought recommended/interested item from Step 3 (`recommendationRecords`) gets its own `NOT_BUY` survey response.
   - **Cancelled sessions (`CUSTOMER_CANCELLED`):** Each unbought product from interested/selected items (`selection.items`, `selection.accessories`) and Step 3 recommendations (`recommendationRecords`), deduplicated, gets its own `NOT_BUY` survey response. If no products were recorded, falls back to a single general `NOT_BUY` survey (`productName = null`).
2. **Schema & Backend (`SurveyResponse.productName`):**
   - Added nullable `productName VARCHAR(255)` column and index `(sessionId, target, productName)` to `SurveyResponse` via migration `202612010001_survey_response_product_name`.
   - `POST /surveys/responses` (`SubmitSurveyResponseDto`) accepts optional `productName` and upserts by `(sessionId, target, productName)`.
   - `GET /surveys/export` CSV outputs one row per `(SurveyResponse, Question)` with `productName` populated in the `Unbought Products` column for direct Excel pivoting.
   - Legacy `NOT_BUY` responses with `productName = null` remain treated as completed for backward compatibility.
3. **Modal UI & Staff Workflow (`SessionSurveyModal.tsx`):**
   - Renders each unbought product as a collapsible/expandable single-open accordion card styled in the web mint theme (`#0abab5` / `#f0fdfa`), headed by `ตอบแยกทีละสินค้า · ตอบแล้ว X/N รายการ`.
   - Each card header displays a status circle (`✓` in mint when answered, step number when unanswered), bold product name, live answer summary (`สาเหตุ: ...` in teal) or status (`ยังไม่ได้ตอบ` / `ตอบบางส่วนแล้ว`), and a collapse/expand chevron (`▲`/`▼`).
   - All product drafts stay in memory so staff can answer cards fluidly without waiting for per-item API calls, then click the bottom "บันทึก" button once to save all product responses together.
   - Inside an expanded card (when multiple unbought items exist and the current card is complete), provides "ใช้คำตอบนี้กับที่เหลือทั้งหมด (+N)" (fills remaining unanswered cards in place so staff can verify/tweak before saving) and "ไปสินค้าถัดไป" (collapses current card and expands the next unanswered card).
   - Postpone ("ไว้ทำทีหลัง"): saves all cards that have answers (completed as `completed: true`, partial as `completed: false`), skips unstarted cards cleanly, and validates `requiredNow` only on partially-answered cards.
4. **Workspace, Nav Counter & Session Logs (`SurveyWorkspace.tsx`, `App.tsx`, `SessionLogsWorkspace.tsx`):**
   - Unified completion logic via `getSurveyCompletionStatus` showing per-product progress badges (e.g., `สินค้าแนะนำ: 1/3`, `ไม่ซื้อ (1/3)`).
   - "ดูผลสำรวจ" and Session Logs detail views clearly label each `NOT_BUY` response with its product name, and Session Logs CSV prefixes per-product answers as `[ชื่อสินค้า] คำตอบ`.
## D204 — An ADMIN with a home branch opens on that branch and switches to "ทุกสาขา" (2026-12-05)

SES PVT test team (LINE, 2026-12-04 13:42): "กดจากสาขาไหน รายการก็ขึ้นทุกสาขา" — the header said iStudio @ Terminal 21 Asok but the list held The Mall's sessions. Read-only
check on production on 2026-12-05: at 13:41 on 4 Dec the shop-floor list held 5 sessions with every branch (ISTA 4 + ISTM 1) and 4 with ISTA only; the screenshot showed 5.
The account was an ADMIN that also has a home branch (hand-made, ADMIN + MANAGER + STAFF + STOCK). `GET /sessions` gives an ADMIN every branch when the request names none
(`sessions.service.ts`, unchanged) and the web never named one for ADMIN, while the header showed only the home branch name. STAFF and MANAGER were never affected (the server
filters them by branch). Owner chose the web-only fix (2026-12-05).

1. **Scope rule (web only, `utils/branchScope.ts`).** ADMIN **with** a home branch opens on that branch: the lists and the 4-second refresh ask the API for that branch
   (`?branchId=`). A switch in the header, "ดูทุกสาขา", widens them to every branch. ADMIN **without** a home branch (`0001`) sees every branch as before, with no switch.
   Everybody else sees only their own branch, as before. The switch is not remembered: a reload opens on the home branch again.
2. **The header says which one.** While every branch is shown the branch tag reads "ทุกสาขา" instead of the home branch name.
3. **One answer for every list.** The shop-floor list, the stock queue, the stock-cancel notices, the history page (its branch column, branch picker, title and export)
   and the header badges all read the same `allBranches` value from `App.tsx` instead of testing `ADMIN` themselves. Switching changes the lists at once; the next refresh
   fetches the other scope.
4. **Not changed.** API, database, ERP sync and every role. `GET /sessions` still lets any ADMIN ask for any branch; this is a view default, not a permission change.
5. **D114 corrected** (item 1): ADMIN cannot narrow STAFF/STOCK on an ERP account; that was only ever the text, not the code. Whether ADMIN should be able to
   (for example a per-account "no SES access" that the ERP run respects) is a separate business decision; it is not part of this change.

## D205 — Pilot 9 Dec: stock voice alert, amounts and references on the order, realtime pages (2026-12-09)

From the pilot meeting of 2026-12-09 (stock team, cashiers, branch). Built on branch `feat/ses-stock-voice-alert`; not merged.

1. **Voice alert on the stock page (SES-54).** While an order waits for "start" (`STOCK_REQUESTED`), the page speaks it every 10 s until somebody takes it: one order = its
   queue spelled out ("A 0 1 2 โปรดรับงาน"), several = "มี N ออเดอร์รอรับงาน". A button turns it on or off (kept per device); browsers only speak after a touch on the page, so
   the button also unlocks it. The cashier-side alert belongs to U•POS (UFPOS, another team), not built here.
2. **Amounts and references on the order (SES-55).** Five optional columns on `CustomerSession`: `paidAmount` and `ontopAmount` (baht), `tradeInRef` (UTEC / COMASIA contract
   number), `memberNo` and `burnedPoints` (M-Guard / The 1). STAFF fills them in the selection editor; they show in the order summary, on the printed order and in
   `GET /integrations/pos/orders` (`null` when empty). U•POS gets them as information only: the cashier still keys the detail there, as agreed in the meeting.
3. **Rule changed: SES may now store the amount the customer pays and the on-top amount.** The owner confirmed it on 2026-12-09, against D58 / D26 ("SES stores no money amounts").
   Still true: no item prices, no totals, no legal receipt (that stays in U•POS); the printed order's note "ไม่แสดงราคา" became "(สรุปรายการ)" because the amounts now print.
   FileMaker does not read the new fields yet; that needs KoB's script.
4. **Realtime pages (SES-60).** Owner: the system must be realtime, 100 %. Every successful write (`POST/PUT/PATCH/DELETE`, any controller) wakes the open pages through
   `GET /api/realtime/events` (server-sent events, needs a login, no data in the stream: the page then refetches its own scope). The 4 s poll stays as a safety net
   (4 s while the line is down, 15 s while it is up), because a write on another API instance and the background FileMaker status updates do not go through the stream.
   A page in a background tab keeps receiving it, which a timer does not (the meeting's "order does not pop up until I click" came from that). U•POS can use the same line at
   `GET /integrations/pos/events` (bearer key) instead of its timer. Single API instance assumed; with more than one, add a shared bus (Redis) before relying on it.
5. **Stock is not realtime and is not changed here (SES-57, open).** Stock still comes from warroom (5 pulls a day) because the owner cut the ERP pulls to protect FileMaker.
   xDBC (ODBC/JDBC) is **off** on pos.uficon.net (Admin API, 2026-11-12); turning it on and adding an ODBC driver to the API is a decision for the owner and KoB, see the note on SES-57.

## D206 — Amounts and references per item, next to what they belong to; FileMaker gets them in the note; print alert at the counter (2026-12-12)

The owner looked at D205's form on 2026-12-11: the boxes sat in one block at the end, away from the choices they belong to, one box for several On top or cards,
numbers hard to type, and FileMaker did not see them. He chose (2026-12-12):

1. **Per item (SES-55).** Each On top picked has its own amount, and the trade-in one (U Trade, D105) also its UTEC / COMASIA contract number, right under the On top
   choices. Each points card ticked (earn or burn) has its own membership number, and when burning the points used, right under the Points table. The amount the customer
   pays sits inside Payment. Stored as JSON on `CustomerSession`: `ontopDetails` = `[{name, amount, tradeInRef}]`, `pointDetails` = `[{card, memberNo, burned}]`
   (`apps/api/src/sessions/reference-details.ts`); a note for an On top or card no longer picked goes with it. `paidAmount` stays. D205's `ontopAmount`, `tradeInRef`,
   `memberNo`, `burnedPoints` were copied into the lists by the migration onto an item the order really has picked (a value with no such item stays only in
   its old column), are no longer written, and are still accepted (ignored) from pages opened before 1.0.21; drop them in a later release.
2. **Numbers typed as read.** Amount and points boxes show thousands separators while typing, the unit (บาท / แต้ม) inside the box, the phone's number pad, at most
   8 whole digits (the server's limit) and 2 decimals for baht.
3. **FileMaker (U•POS) sees them in the held bill's note.** The order view adds `referenceNote` (all of it in one line of Thai). `ses` v5.2 appends it to the note
   (`$NOTE_FIELD`, the Comment that goes on to the real bill): one step, no new field, no FileMaker money field written (D205 point 3 still holds). Test on UAT, then prod
   with KoB's OK; until then SES sends it and FileMaker ignores it.
4. **Print alert at the counter (SES-64).** The staff page of an account with the STOCK role (the counter with the printer) speaks every new order sent to stock from
   another account ("ออเดอร์ A 0 1 2 รอพิมพ์ใบออเดอร์", several = counted) every 10 s until stock takes it; SES keeps no "printed" mark, so taking the order is what stops
   it. On by default, switch kept per device (`ses.printVoice`). Shares the voice code with the stock page (`utils/stockVoiceAlert.ts`), whose button now uses drawn icons.


## D207 — Typing in the order form is saved once it pauses, newest value wins (2026-12-14)

On 2026-12-14 the owner filmed the D205 boxes on a phone: typed `4900`, the box fell back to `49`; a membership number and a trade-in number jumped back and forth
while typing. Cause: the staff page saved the whole selection on every key (`PATCH /sessions/:id/selection`) and put each reply on screen; replies came back out of
order, so an older one wrote over what had already been typed, and parallel saves could leave the older value in the database too (what the order confirms and prints).
Every box of the selection was exposed; the D205 text boxes made it show.

Now (`apps/web/src/utils/latestSaves.ts`, used by `StaffWorkspace`): the screen changes at once as before; the save waits until typing pauses for 0.5 s and sends only
the newest selection; saves of one order go one at a time; a reply is put on screen only when nothing was typed since. Moving to the next step or confirming first sends
a waiting save and waits for it, so the server confirms and prints what was typed; when that save fails it is tried once more and, failing again, the
step stops with the error instead of confirming the older value. Hiding or closing the page sends a waiting save at once.

## D208 — Apple Watch Series 12 colours and case materials read from the names (SES-57) (2026-12-14)

The pilot (2026-12-09) reported Watch Series 12 colours missing, and FileMaker's log showed units scanned against the wrong colour. The catalog on 2026-12-14 had all
26 Series 12 parts, GPS + Cell included, but 8 without a colour: `watchColorOf` did not know Dark Bronze (6) or Night Blue (2), so the staff could not pick them by
colour. Light Gold (aluminium) and Radiant Gold (titanium) were both "Gold", and the GPS + Cell names shorten the case to "Alu Case" / "Ti Case", which `caseMaterialOf`
did not read, so those parts had no material either. Now Light Gold, Radiant Gold, Dark Bronze and Night Blue are colours of their own, "Alu Case" is Aluminium and
"Ti Case" is Titanium. `CATALOG_RULES_VERSION` 12 re-files the existing parts at the next warroom check after the deploy; a colour set by ADMIN stays (now also when a part moves to another model, which used to overwrite it). New colour names
show a grey swatch until ADMIN gives them one (Admin → จัดการสีสินค้า).

## D209 — Stock between warroom snapshots: a delta read from the ERP's OData (2026-12-15)

The owner asked (2026-12-15) whether stock can be realtime now that OData answers fast. Facts first: SES stock follows warroom's snapshots
(5 pulls a day; on 2026-12-15 SES applied them at 12:42 and 15:22, the night before last at 23:52), so the shops open at 10:00 on last
night's stock until about 12:40, and between snapshots only SES's own orders are taken off. `ProductStore_detail._ModificationTimestamp`,
`POS_front_sale_detail._ModificationTimestamp`, `product_sn`, `invStatus` and `invBill` are indexed (prod design copy). A read-only probe
the owner approved (22:10, shops closed): a 2-minute window took 2.9 s on a cold connection, a 15-minute one 0.28 s, the last 10 minutes
0.32 s, one serial 0.06-0.10 s; every window was full (FileMaker re-stamps rows in bulk: 500+ `ready` rows at 14:00:47-48, 200+ `sold`
rows at 22:00-22:03). The three serials SES saw billed at 18:45, 19:53 and 20:59 were `sold`, but their stock rows were last changed at
22:03, so a sale may not show in `ProductStore_detail` until a batch late at night. The owner chose to build it reading both feeds.

1. **What.** Every `STOCK_DELTA_MINUTES` (default 2) SES reads what changed since its last read in `ProductStore_detail` (serial,
   status, branch, quantity, UPC, created) and `POS_front_sale_detail` (serial, bill, line status), keeps each serial's newest state in
   `ErpStockUnit`, and compares it with that serial's row in the snapshot (`mart.stock_mv`, one row per serial). The difference per
   branch and SKU is stored in `BranchInventory.erpDelta`, with the snapshot it was measured against (`erpDeltaBase`).
2. **Rules that keep it equal to warroom's way of counting.** Ready = status exactly `ready` (warroom pulls `ready`/`transfer`) and the
   serial is not on a `complete` bill line created after the snapshot (FileMaker re-stamps old bill lines too: on 2026-12-16 a bill of
   2026-11-26 and a "ค้างรับ" Shopee bill of 2026-12-09 came in with units still `ready` in FileMaker and in the snapshot; counting them
   made 2 of 10 checked SKUs one short, fixed the same night by `202612160001`, which also restarts the delta from the snapshot). A serial whose status, branch and quantity did not change adds nothing (bulk re-stamps). A
   serial the snapshot lacks counts only when its stock row was created after the snapshot (a unit received); an older one is mostly a
   unit sold before the snapshot that FileMaker still calls `ready`. Rows without a serial, parts SES does not have and branches matched
   only by code are left to the snapshot. A unit returned or a bill cancelled since the snapshot waits for the next one (counts low).
3. **Modes (`STOCK_DELTA`).** `off` (default), `shadow` (computed and stored, staff see the snapshot as before; ADMIN sees it at
   `GET /api/admin/warroom-sync/delta`) and `on`: staff see `erpReady + erpDelta` while the delta was measured against the same snapshot,
   was brought up to date in the last 15 minutes and is trusted; a session completed more than 5 minutes before the end of what was
   read no longer holds a unit (its sale is in the delta). Otherwise staff see the snapshot alone, as before. Prod starts in `shadow`.
4. **Load guards** (the shops sell on that server): one request at a time across SES (shared with the serial check), at most 6 pages of
   500 per feed per run, 10 s, no retry, a 10-minute pause after a failure, nothing from 5 minutes before to 30 after warroom's pulls,
   windows overlap by 5 minutes. A window with more than 20,000 rows (a mass re-stamp such as the ERP's database recovery of
   2026-09-22) stops the delta until the next snapshot, which starts it again. Since D210 this holds for bill lines only; a stock
   window is read in slices instead.
5. **Not changed.** Warroom stays the base and the catalog source: new parts still appear with the next snapshot.

## D210 — Stock delta: an ERP batch re-stamp of the stock table is sliced around and skipped (2026-12-16)

The first night with the delta on (D209) it stopped itself at 05:02: FileMaker re-stamped about 108,000 `ProductStore_detail` rows
(about 95,000 of them `ready`/`transfer`) between 05:02:21 and 05:03:02, a batch on the server, so the window held more than 20,000 rows
and staff saw last night's 21:16 snapshot alone until the next one at about 12:40, the hours the delta is for. FileMaker returns a
window's rows in the order they were stamped (the 20,000 read all fell in 05:02:21-05:02:29), so the batch cannot be measured from the
rows read; `$count` on that window took 8-14 s and one timed out at 30 s, so it is not used. Asking for one row past 5,000 in the batch
minute took 2.6 s with a new session, a page 0.25 s. The owner chose to skip the batch rather than read all of it.

1. **Slices.** A stock window holding more than 5,000 rows (`SLICE_CAP`) is read again in time slices from its start up to its end:
   4 minutes wide at first, halved while a slice holds more than 5,000 rows, doubled (up to 60 minutes) after one that does not, so a
   backlog of hours is caught up in a few runs. Each new slice first asks for one row past the cap (`$top=1&$skip=5000`, one request);
   rows already read stay (they are FileMaker's current state).
2. **Skip.** A slice of one minute or less still holding more than 5,000 rows (no shop makes that many) is skipped and logged; later
   stock windows never start before its end (`stockSkippedTo`), the 5-minute overlap included. What the batch itself changed waits for
   the next snapshot, as without the delta, so a skipped minute never makes the delta worse than the snapshot alone; sales still come
   from the bill lines.
3. **Bill lines are never skipped.** A session stops holding its unit once bills are read past it (D209 point 3), so a skipped bill
   minute could show a sold unit again. A bill window over 20,000 rows still stops the delta until the next snapshot.
4. **Guards unchanged.** Still 6 requests per feed per run (the question counts), 10 s, no retry, one at a time. The delta is used only
   once both feeds are read to within 15 minutes, so slices being caught up are not shown to staff.
5. **The morning of 2026-12-16.** Migration `202612160002` clears the stop the batch caused and puts the stock feed into slices from
   where it was (04:53) up to the deploy, so the delta comes back without waiting for the 12:40 snapshot.

## D211 — Catalog colours: warroom's noise stripped, the name read when the field holds none (2026-12-16)

The owner (2026-12-16): "ผมต้องให้ระบบตอนนี้จับสินค้าได้ครบ เช่นสีอะไรพวกนี้". On prod, 65 of the 215 Apple SKUs in stock had no colour or one
with no swatch: warroom's `color` keeps the release period ("Blue (Early 2026)", 38 iPad SKUs), the region ("THA (Early 2021)"), the
keyboard ("Silver - Eng") and the adapter ("Midnight 70W Adapter"); some hold only a capacity ("512GB SSD", which D145 turned into the
colour "512GB") or a year ("(Late 2024)"); HomePod and some Mac/Watch parts have none although the name says it ("HomePod mini 2 -
Midnight", "MacBook Air M4 13.6 SLV/…"). ADMIN had worked around it with swatches named "Blue (Early 2025)" and the like. The catalog
sync had no unmapped parts; the categories switched off (Third Party Accy, HUAWEI, batteries) stay ADMIN's choice.

1. **Strip** from the colour field: "(Early|Mid|Late YYYY)", "THA", "Eng"/"English"/"Thai" (keyboard), "70W Adapter"/"96W", invisible
   characters. A field left without a letter is no colour (a capacity alone is no longer the colour).
2. **Name fallback** for devices (not accessories) whose field holds no colour: Apple colour names, most specific first; for Macs only
   the ERP codes SLV, SPG, STL, MDN, SB ("SB" is a sport band on a watch); Mac mini and Mac Studio are Silver. Watches keep D148/D208.
3. **Mac sizes:** a Mac name without "Ram" ("Mac mini M4 …/16GB/512GB", "Mac Studio … 128GB 2TB") gives memory = first size, storage =
   last; before, the storage was warroom's capacity, which is the RAM.
4. **Parts out of stock** are not in the snapshot, so no run re-made them, and staff can still pick them while stock is unlimited
   (D59). Each run in mode `on` now tidies the colour of ERP-made SKUs the snapshot lacks with the same rules, from the stored colour
   and SKU name; a colour ADMIN set (`colorOverride`, D196) and accessories are left alone.
5. **Swatches** added when missing (migration `202612160003`, approximate, ADMIN can change them): Red, Dark Bronze, Natural, Night
   Blue, Radiant Gold, Black Titanium. The old workaround swatches ("Blue (Early 2025)" …) stay; nothing uses them after the next run.
6. `CATALOG_RULES_VERSION` 12 → 13, so the next scheduled check re-makes the current snapshot with these rules.
7. **Palette in DAPP's look** (owner: "เอาหน้าตาที่เป็นเหมือน DAPP", same day). Admin → จัดการสีสินค้า listed 130 names, 67 without a swatch,
   some not colours at all ("ITS", "Regular", "M5", "BL", "USB C": ERP channel codes, chips and cables) and some twice ("RED"/"Red").
   The list now drops those codes (`isNonColor`) and reads names in capitals as words ("RED" → "Red"). Migration `202612160004`:
   - every colour without a swatch gets DAPP's own swatch image for the same part number (read from DAPP's public PDP API,
     `variantMap[].colorSwatch`, 1,363 variants of 185 products), else an approximate Apple colour for parts DAPP no longer sells
     (old cases, covers, bands); a name that already has a swatch is left alone;
   - the 25 flat hex swatches ADMIN had set get DAPP's image for the same part numbers, only while the row still holds the hex read
     on 2026-12-16 (each old value is in the migration, to go back).
   After the next run every one of the 113 colours shown has a swatch (76 DAPP images, 37 hex). The scripts that built it are in
   the Oracle lab (`ψ/lab/ses-colour-swatches/`).

## D212 — Stock delta: the bill feed asks only for lines created after the snapshot (2026-12-16)

At 10:47-10:48 on 2026-12-16, in shop hours, FileMaker re-stamped more than 20,000 bill lines (`POS_front_sale_detail`). Every one
the delta had read (15,901) was created before the snapshot, so by D209 none could sell a unit, yet the bill window went over its
cap and stopped the delta until the next snapshot (the night before, 20:49-22:10, ~11,000 old lines were re-stamped the same way).
The owner chose 🅱: filter them out at FileMaker.

1. The bill feed's window adds `and _CreationTimestamp ge <snapshot - 30 min>` (the same `newSince` D209 uses to decide a sale;
   the field is indexed). The same window read on prod with the filter: 41 rows in 2.6 s (first request of a session) instead of
   more than 20,000. What the delta computes does not change: an older line never counted.
2. The stock feed is unchanged (every stock change counts; its batch re-stamps are sliced, D210). The bill cap of 20,000 stays for
   a mass re-stamp of today's lines.
3. A new snapshot moves the filter, so a bill window in progress is read again from its start (its `$skip` counted rows of the old
   filter).
4. Migration `202612160005`: a bill window in progress is read again from its start (it was paged under the old filter), the stop
   of 10:47 is lifted, and the old lines it kept (no stock row, created before the snapshot) are dropped.


## D213 — Checking a session no longer takes the AccountLock; the delta write has a longer transaction limit (2026-12-17)

On 2026-12-17 around 14:00 the API logged `Unable to start a transaction in the given time` and the stock delta failed three
times (14:08, 14:31, 14:42; its last good run was 14:28). On prod 5-7 statements `SELECT id FROM AccountLock WHERE id = 1 FOR
UPDATE` were waiting at every sample, with only 8 people signed in during the hour. Every request that checks a session
(`authenticate()`, 48 callers, and `/auth/me`) opened a transaction, took that one row lock and wrote `lastSeenAt`, so all
requests were queued one behind another and behind account changes, logins and the ERP import. The Prisma pool is 17.

1. `authenticate()` and `me()` read the session and touch it without a transaction and without the lock. A session revoked a
   moment ago can still pass for the one request already in flight. Everything that changes accounts (login, OTP, staff and
   branch edits, the ERP import) keeps the lock.
2. `lastSeenAt` is written when it is more than a minute old, not on every request (the admin screen shows it to the minute).
3. The delta's write transaction gets `maxWait` 10 s and `timeout` 30 s. Prisma's default 5 s was hit (5,116 ms) while the pool
   was busy; the write is one UPDATE per adjusted row.
4. Not changed, and not proven: what held the lock for seconds at a time. A login holds it while it checks the password, and the
   ERP import holds it for the whole import. If the queue comes back, look there first.

## D214 — Dashboard: SES sessions against the real bills (2026-12-18)

The owner wanted to see how much of the real selling goes through SES ("ออเดอร์จริง 100 ทำ SES 20"), like the bill coverage
card of the recommendation system, as a page in SES. Measured by hand first (FMP bill headers, 11-17 Dec): 697 complete bills
at the four SES branches, 198 sessions, 143 bills matched = 20.5%; 1-17 Dec from each branch's first SES day 17.6%.

1. New top-level page "Dashboard" for ADMIN and MANAGER; API `GET /api/reports/ses-coverage?from&to[&branch]` (Bangkok days,
   both included, at most 92). ADMIN sees every ERP branch that has used SES, or the one named; a MANAGER only their own branch.
2. The real bills come from warroom (`mart.bill_clean`: lines of complete bills, a cancelled header drops the bill), read-only
   through the existing `WARROOM_DATABASE_URL`, one query per request, cached 5 minutes. FileMaker is not asked: reading bill
   lines by branch over OData took 28 s for one branch-day (the field is not indexed). Warroom loads the ERP at its rounds
   (12:15, 15:15, 18:15, 21:15, 23:45), so today's bill side can be up to ~3 hours behind; the page says so and shows the
   latest bill time it saw. If warroom cannot be read the SES numbers still come back, with the reason.
3. A session matches a bill when its U•POS bill number (`posBillNo`, F17) is a complete bill. A bill counts once, on its own
   day. A bill another branch issued (head office, online) is real but not one of the branch's bills: shown apart.
4. Each branch is counted from the first day it ever had a session (the days before it had no SES).
5. Two bases, both shown: every bill (as the recommendation card does), and bills with at least one main device line
   (iPhone, iPad, Mac, Watch by the D72 category rule, plus AirPods, Apple TV, HomePod, AirTag by D112; spare parts, service
   and batteries are not devices). Most bills that skip SES sell accessories only.
6. Hand-made branches (no ERP id, such as head office test accounts) are left out: they have no bills of their own.

## D215 — Dashboard: time per sale and the salespeople (2026-12-18)

The owner asked for the average time per bill and who uses SES, on the D214 page.

1. Time per sale: bought sessions, from opening the session to the bill U•POS opened (`posBillOpenedAt`, else `billOpenedAt`).
   Median, average, 90th percentile, the three steps (open -> products confirmed -> stock found -> bill opened, averages) and
   the spread (< 2, 2-10, 10-30, > 30 minutes). On prod 1-17 Dec it is about 4 minutes, and 72 of 302 sales took under two:
   staff open the session when the customer has already decided, so this is not the service time from the door. The page says
   so when a fifth or more finish within two minutes.
2. Salespeople: everyone who has a session, or is the salesperson on a complete bill (warroom `staff_id`), at the counted
   branches and days. Sessions are keyed by the account's ERP staff id (a hand-made account by its SES id) so both sides meet.
   Per person: bills in the ERP (all / with a device), sessions, bought, cancelled, open, bills of the branch their sessions
   point at, % through SES, median minutes. People with bills and no session are tagged "ไม่ใช้ SES". The person who opened
   the session and the one on the bill may differ, which the page notes.
3. Same API (`usage` in `GET /api/reports/ses-coverage`), same counted days as D214.

## D216 — The API no longer falls over when a transaction runs long (2026-12-21)

On Saturday 19/12 14:36-14:51 and Sunday 20/12 12:11-12:16, 14:22-14:53, 16:51 and 17:15-17:21 (Bangkok) staff got "ทำรายการไม่สำเร็จ"
(216 errors), and the API restarted twice (20/12 14:37 and 17:16). Read from the logs and the database (read-only):

- A session transaction (step change, order form) passed Prisma's default 5 s limit (`P2028`). Prisma closes the transaction
  while its query may still be running on the MySQL connection; that connection then handed other queries the wrong rows
  (`status` read as a date, `lastSeenAt` read as "sent"), the query engine panicked (31 times) and dropped connections.
- `FmpService.tick()` read a setting outside its `try`; the timer ignored the rejected promise, Node stopped on the unhandled
  rejection, and the container restarted, cutting every request in flight.
- The likely reason a transaction waited 5 s with only 1-5 sessions open: every two minutes the stock delta (D209) reset
  `erpDelta` on every BranchInventory row of the snapshot and cleared stale ones in one transaction. The table has no index
  on `erpAsOf`, so both statements scanned and locked the whole table, and a step that takes goods off the shelf or puts them
  back waited behind it (D213 had just let that transaction run up to 30 s). Not proven: the SES database user cannot see
  lock waits (`PROCESS`, `performance_schema`).

1. The delta reads the rows first (a plain read, no locks) and writes only the rows whose numbers change, each by primary key.
   A quiet run writes nothing (`rowsWritten` in the summary).
2. Interactive transactions default to `maxWait` 10 s and `timeout` 15 s (`PrismaService`); those that name their own keep them.
3. Every timer (FileMaker push, warroom sync, stock delta, ERP sync) catches and logs a failed run; the process logs an unhandled
   rejection instead of stopping.

## D217 — The sale ends when the customer signs the goods-receipt form (2026-12-23)

The dashboard (D215) timed a sale from opening the session to the bill. The real process goes on: staff set the device up for
the customer, who then signs FileMaker's goods-receipt form (แบบฟอร์มตรวจรับสินค้า, layout `check order`, on FileMaker Go) and
confirms; only then is the sale over. FileMaker already keeps that moment: the script `psos : print check order from staff`
stores the signed PDF and sets `POS_front_sale.checkorderStatus = "complete"` and `checkorderTS` (server time). On 22/12, 67 of
284 complete bills were signed (none online); of 12 SES bills 7 were, 11-41 minutes after the bill, against 2-5 minutes from the
session to the bill.

1. `CustomerSession.checkOrderSignedAt` keeps the signature time. `CheckOrderService` (reports) reads it from the ERP's OData for
   SES's own bills; nothing changes in FileMaker.
2. Reading follows the stock delta's rules (D209): only while a bought session of the last 24 hours has a bill number and no
   signature, every `CHECK_ORDER_MINUTES` (10), one request at a time on the shared FileMaker turn, never around warroom's
   pulls, no retry, 10 minutes' pause after a failure. Filters only on indexed fields: `_CreationTimestamp` from the oldest
   waiting bill minus 30 minutes, and `_ModificationTimestamp` since the last read minus 5 minutes (a full read without it once
   an hour, so a bill number that arrives after the signature is still found). `$select` is the bill number and the two form
   fields only. A signature more than 5 minutes before the bill is not this bill's.
3. The first run after closing (it starts between 22:00 and 08:30) reads back 40 days once. The `checkOrderBackfill` setting
   claims it (`running:`, so two containers never both run it) and marks it `done:`; a claim still `running` after 30 minutes
   belongs to a process that died and is taken again. A session whose bill number is empty is never waiting.
4. `CHECK_ORDER_SYNC=off` turns it off; it also stays off without `ERP_ODATA_*`.
5. Timing adds the step "bill opened -> signed" and the whole sale (session -> signed: median, average, p90) over the signed
   sessions, with how many signed. A signature more than 3 hours after the bill (`LATE_SIGN_MIN`, a later pick-up) is counted
   apart and left out of the times. A bill without the form has no signature: normal, not an error.

## D218 — Step 3 product recommendations come from Floor Assist v2, no mock data (2026-12-23)

Staff and Owner asked via `/grill-me`: "แก้ไขการ mock data step แนะนำสินค้า ให้ลบออกทั้งหมด เป็นการส่งและดึง data ข้อมูลสินค้า แบบใน docs"
(Floor Assist v2 API, `https://uficon-nbp-v2-xuvbdxggia-as.a.run.app/docs`). Replaces the hard-coded cards of D153.

Decisions:
1. **No mock data.** `recommendations.ts` keeps only types and the call to our API. Nothing is shown when Floor Assist gives nothing.
2. **Proxy, not the browser.** `GET /sessions/:id/recommendations` (any signed-in role that can see the session; branch rule as `GET /sessions/:id`).
   The API calls Floor Assist with the `X-Sync-Token` header. The token is `FLOOR_ASSIST_TOKEN` (env, Coolify, never in git, never sent to the
   browser, never logged); `FLOOR_ASSIST_BASE_URL` is optional. Calls are read-only (`GET`, and `POST /api/opportunity` which only reads),
   with an 8 s timeout and a 5 minute in-memory cache (devices 10 min, taxonomies 1 h).
3. **What is sent is read from the session on the server**, never from the client: the model names of the session's items, and the devices the
   customer owns (`currentAppleDevices` of the `SESSION_CREATED` event, D134). The customer's phone is not sent (no `customer_id` brand
   ranking, STG-62: see OQ-18).
4. **Section 1, per main product:** `GET /api/accessories?model=…&taxonomy=…&limit_per_slot=12`. The `taxonomy` comes from matching the model name against
   `GET /api/devices`; with no match only `model` is sent. One slot = one card (at most 6 per product); its items are the options
   (`skuCode` = UPC). Card titles come from a Thai label table, and the taxonomy feeds a Step 5 accessory category
   (`taxonomy-labels.ts`). Card ids are stable (`p-<index>-<taxonomy slug>`), so a saved `recommendationRecords` row finds its card again.
   Records saved before this change carry the old mock ids and simply do not match any card.
5. **Section 2, other products:** `POST /api/opportunity` with `owned` = the customer's devices and `interested` = the session's model names
   gives taxonomies ranked by score. Kept: groups `devices` and `apple_accessories` (from `GET /api/taxonomies`), minus taxonomies already shown in
   Section 1, minus the main products' and the owned devices' taxonomies, minus `Others|…` and `Access|…`. At most 4 cards. `devices`
   taxonomies list `GET /api/devices` models (`skuCode` = Floor Assist device id, price = `priceFrom`); `apple_accessories` taxonomies list
   `GET /api/products/search` results of that taxonomy (`skuCode` = UPC). A taxonomy with no product gives no card.
6. **Failure never blocks a sale.** Not configured, timeout, HTTP error: the API answers `available:false`; the step says the list cannot be loaded and offers
   "ลองใหม่" and "ไปขั้นตอนถัดไป" (which keeps the records already saved). The records the staff choose are still saved in SES only (D198, D203);
   nothing is written back to Floor Assist (no `POST /api/sessions`, no `items/shown`).

## D219 — Step 3: the first card of each main product is its own AppleCare+ (2026-12-23)

Staff and Owner asked via `/grill-me`: "ให้สินค้าแรกที่แนะนำเป็น Apple care ของสินค้ารุ่นนั้นๆ". Extends D218.

Decisions:
1. **Source:** `GET /api/products/search?q=AppleCare+ for <model>` of Floor Assist (the accessories endpoint has no AppleCare slot). Only a result of taxonomy
   `Software & AppleCare` whose name after "for" equals the model name exactly (case and spacing ignored) is used, so a near model is never offered
   (iPhone 17 Pro never gets the Pro Max plan). No exact match: no AppleCare card, no message; the other cards are unchanged.
2. **Card:** the first card of every main product in Section 1, titled "AppleCare+", id `applecare` (so a saved record finds it), its options are the matching
   plans (`skuCode` = UPC), it feeds the Step 5 accessory category `Apple Care+`. It is **not** marked "แนะนำ" by itself: staff confirm it with the customer like any card (D198).
3. **Section 2 unchanged:** the `Software & AppleCare` taxonomy may still appear there (the Owner chose not to remove it). That card can still be an AppleCare of another
   model, which stays open as OQ-18 item 3.

## D220 — Step 2 customer history is looked up in Floor Assist first (2026-12-23)

Owner instruction via `/grill-me`: "step 2 สินค้า Apple ที่ใช้ ตอนค้นหาเบอร์เพื่อดูประวัติการค้นหา ให้ค้นหาจาก" Floor Assist v2; all six proposed answers accepted. Owner said to guess the device category from product names.

1. **Source:** `GET /customer-lookup?phone=` (new, server side) calls Floor Assist `POST /api/customer-history` and merges it with the SES history of D135/D202 (union). The web Step 2 now calls this endpoint instead of `/sessions/customer-history` (that route stays).
2. **Phone privacy (changes OQ-18 item 1):** sending the customer's phone to Floor Assist is allowed for this lookup only, from the server. The phone is never logged and the answer is never cached (`ttl 0`). The Floor Assist token stays server-side (D218).
3. **Categories:** the answer's `owned[]` entries in group `devices` map by taxonomy family (iPhone, iPad, Mac, Watch, Air Pod→AirPods). Apple TV, HomePod and AirTag, and any gap, are guessed from product names of `purchases[]` (Apple brand, or a name that starts with "Apple" because the brand column is sometimes wrong). Staff can still add or remove categories.
4. **Purchase card:** `purchases[]` are added to the history card (`id` `fa-<bill>-<upc>-<n>`), newest first, together with SES purchases. The same bill line twice is kept as two rows.
5. **Failure:** Floor Assist not configured, slow or down gives the SES answer only, with no error shown. The reply carries `source` (`floor-assist`, `ses`, `both`, `none`).
6. Known limits: product-name guessing can be wrong (names are free text); a purchase that exists in both SES and Floor Assist can show twice in the card.

## D221 — Stock check page: scan a barcode, see price, promotion and the stock of the nearest branches (2026-12-24)

Owner instruction via `/grill-me`: "เพิ่มเมนูใน navbar เป็นหน้าสแกนบาร์โค้ดสินค้า เพื่อตรวจสอบราคา โปรโมชันสินค้า และสต็อกสินค้า โดยที่ไล่จากสาขาตนเองและไล่ตามสาขาที่ใกล้ที่สุดไปเรื่อยๆ". Answers: price and stock from SES, promotion from Floor Assist (not "price from Floor Assist"); everything else as proposed.

1. **Menu:** "ตรวจราคา/สต็อก" in the navbar, view `stockcheck`, open to every signed-in role. Read only: nothing is written anywhere.
2. **Lookup:** `GET /stock-check?code=` finds an active SES SKU whose `upc` or part number (`sku`) equals the code. The own branch comes from the signed-in account on the server, never from the client.
3. **Price:** the SES `ProductSku.price` (no price shown when SES has none). **Stock:** the number the branch's own screen shows (`availableUnits`: ERP ready + delta minus promised units, or the manual stock), for every active branch that has the SKU; a branch without an inventory row says "ไม่มีข้อมูลสต็อก".
4. **Promotion:** Floor Assist `GET /api/promo-file-prices` (`overlays[upc]`, cached 10 min), shown only while today (Bangkok day, server clock) is within `proStart`..`proEnd` (dd/mm/yyyy), with the promotion price, the normal price and the dates. Floor Assist not set up or not answering: "ดึงโปรโมชันไม่ได้" with a retry button; price and stock still show. A barcode SES does not know says "not found", but the promotion is still looked up.
5. **Order of branches:** the staff's own branch first, then every other active branch by straight-line distance (haversine) from it, then branches without a position (by code). All branches are listed; branches with stock are highlighted. A staff account without a branch (ADMIN) gets the list by branch code, no distances.
6. **Position of a branch (migration `202612240001_branch_location`):** `Branch.latitude` / `Branch.longitude` (nullable). ADMIN sets them in Admin → branches ("พิกัด" column) through `PUT /branches/:id/location`; both or neither; also for ERP-managed branches. Nothing is invented: until ADMIN fills them the branch shows "ยังไม่ตั้งพิกัด" and goes last (OQ-19).
7. **Scanning:** the phone camera (zxing, same lazy-loaded module as D108) reads EAN-13/EAN-8/UPC-A/UPC-E/Code 128/Code 39, one code at a time; a field to type or paste the code is the fallback; "สแกนชิ้นถัดไป" scans again.

## D222 — Branch position can be entered as a Google Maps link (2026-12-24)

Owner question via `/grill-me`: "พิกัดสาขาให้ใส่เป็น link google map เพื่อเปรียบเทียบได้ไหม"; all five proposed answers accepted. Extends D221 item 6.

1. **Stored:** still only `Branch.latitude` / `Branch.longitude` (no migration); the link itself is not kept.
2. **Reading:** `POST /branches/location-from-link {url}` (ADMIN) returns the position found in the link and saves nothing. Forms read: `!3d<lat>!4d<lng>` (the pin, preferred), `@<lat>,<lng>`, `?q=` / `ll=` / `query=` / `center=`. Values out of range are refused.
3. **Short links** (`maps.app.goo.gl`, `goo.gl/maps`): the server follows the redirect itself, only to Google Maps hosts over https, at most 3 hops, 5 s, no cookies or tokens, never reading the page body. Any other host, a loop or a failure is refused with "open it in the browser and paste the full link, or type the numbers".
4. **No position in the link** (e.g. only a place name): refused with that message. No geocoding service (it needs a key and costs money) and no guessing.
5. **Screen:** Admin → branches → "พิกัด": a Google Maps link field and "อ่านพิกัด" fill the latitude and longitude fields, with a "ดูตำแหน่งบนแผนที่" link to check them; ADMIN still presses save. The number fields remain as the fallback.

## D223 — Stock check also finds a product from its Serial No. / IMEI (2026-12-24)

Owner question via `/grill-me`: "ทำไมสแกนได้แต่เลข UPC แต่ serial no สแกนไม่ได้"; all six proposed answers accepted. Cause: D221 matched only `ProductSku.upc` / part number, and SES has no table from a serial to a product (it keeps serials only for units it sold, `SessionItemSerial`, D92).

1. **Order:** the code is looked up in SES (UPC, part number) first and FileMaker is not asked. Only a code that matches no SKU and is shaped like an IMEI (15 digits) or a serial (a letter, then 8–20 letters/digits; D124/D125) is treated as a serial.
2. **Source:** the existing serial check (`SerialCheckService.locate`, D104/D183/D189): same FileMaker, one request at a time, 5 s, pause after a failure, no asking around warroom's pulls, and its roles (STOCK, STAFF, ADMIN). Read only; no new connection to FileMaker.
3. **Result:** FileMaker's UPC finds the SES SKU, so the page shows the same price, promotion and per-branch stock as a UPC scan, plus "เครื่อง SN … อยู่ที่สาขา X สถานะ Y", and that branch's row is highlighted ("เครื่องนี้อยู่ที่นี่"). A unit that is in another branch or not ready is said as it is.
4. **When it cannot be asked** (check off, quiet window, timeout, a role that may not, or FileMaker does not know the serial): "ค้นด้วย Serial ไม่ได้ตอนนี้ (reason) / ไม่พบ Serial ใน FileMaker, scan the UPC on the box instead". The product is never guessed. A UPC FileMaker gives that SES has no SKU for says "not found" and still shows where the unit is.
5. The camera hint now reads "UPC หรือ Serial/IMEI"; the box's serial barcode is Code 128, already among the formats (not yet tried on a real phone).

## D224 — Pre-interested: customers who wait for a product that was missing (2026-12-24)

Owner instruction via `/grill-me`: when the customer does not buy because the product is missing or sold out, staff can record the customer's first name, last name, phone and e-mail so they can be contacted when it is back. All seven proposed answers accepted.

1. **When:** an order ended `OUT_OF_STOCK` (STOCK pressed "out of stock"), or ended `CUSTOMER_CANCELLED` / `NOT_BUY` with the new reason "ไม่มีสินค้า/สินค้าหมด" (added to the cancel reasons; the server recognises it by that text). The card "ลูกค้าอยากได้เมื่อมีสินค้า?" appears on the order's finished screen. A partial out-of-stock (the customer goes on with the rest) is not covered: the missing items leave the order, so there is nothing to link to (OQ-20).
2. **Who and whether:** STAFF of the order's branch (ADMIN any branch) fills it in. Optional: "ข้าม ไม่ขอเก็บข้อมูล" or simply leaving changes nothing in how the order closes. One record per order.
3. **Fields:** first name, last name, phone (normalised; the order's phone is the default) required; e-mail (format checked) and a short note optional. The products wanted are copied from the order by the server (SKU code and name), never typed.
4. **Consent:** the box "ลูกค้ายินยอมให้ร้านติดต่อกลับเรื่องสินค้านี้" must be ticked; the server also refuses without it and stamps `consentAt` with its own clock. The wording is a plain placeholder, not legal text (OQ-20).
5. **After saving:** no message is sent and nothing watches the stock (separate job if wanted). New navbar view "ลูกค้ารอสินค้า" lists the records with a filter (รอติดต่อ / ติดต่อแล้ว / ปิดเรื่อง / ทั้งหมด); staff change the status by hand, stamped with who and when by the server.
6. **Who sees it:** STAFF only their branch; ADMIN and MANAGER all branches; STOCK and other roles none. The data is not written to logs and is not in the Session Logs CSV.
7. **Storage:** table `PreInterest` (migration `202612240002_pre_interest`), one row per session, `onDelete` cascade with the session.

## D225 — Pre-interested form comes before the survey when staff cancel for lack of stock (2026-12-24)

Owner instruction via `/grill-me`: "ส่วน ลูกค้ารอสินค้า (Pre-interested) ให้ทำก่อนที่จะขึ้นแบบสำรวจ"; all five proposed answers accepted. Changes the order of D224 on one path.

1. **Scope:** only when STAFF confirm a cancel with the reason "ไม่มีสินค้า/สินค้าหมด". Every other reason opens the survey at once (D140). The path where STOCK presses "out of stock" is not touched: it never opened a survey for STAFF.
2. **Order:** after the cancel is confirmed the pre-interested form opens by itself; when it is saved, or skipped, the NOT_BUY survey opens. The card on the finished screen stays, so a customer skipped now can still be noted later.
3. **Never blocks:** closing the form (skip button, X, Esc, backdrop) counts as skipping: nothing is saved and the survey opens. A failed save keeps the form open with the error, and "ข้าม" works every time.
4. **Not changed:** a survey opened later from the "แบบสำรวจ" list has no pre-interested form in front of it; the form is part of the cancel moment only.

## D226 — Step 1 has a 9th tile "อื่นๆ"; Step 3's AppleCare finds a model spelled differently (2026-12-24)

Owner via `/grill-me`: "ใน step 1 ตอนนี้มี 8 หมวดหมู่ ให้เพิ่มหมวดที่ 9 เป็น อื่นๆ แล้วขึ้น Accessories ให้เลือกได้ ... ไม่บังคับ หากไม่เลือก ก็เก็บแค่อื่นๆ" and "สินค้าแรกที่แนะนำเป็น apple care แล้วตามด้วยสินค้าที่ส่ง api มา". Extends D131–D133 and D219.

Decisions:
1. **The tile:** "อื่นๆ" is built into the Step 1 page (`WalkInForm`), not a row of the category table (D72), so ADMIN has nothing to set up. It is shown next to the 8 category tiles while it is not chosen yet.
2. **Detail is optional:** picking it opens the same accessory groups and picker as Step 3 (`AccessoryCategoryPicker`). "ยืนยัน อื่นๆ" works with nothing picked: only the word is kept. It sits beside the (up to 3) main products and does not use one of the three slots; the "next" button works with the tile alone.
3. **What is saved:** `POST /sessions` takes `interestedOther: true` and an optional `accessories[]` (name, quantity 1–99, at most 30). The accessories become the session's accessories (the same rows Step 3 shows) only when the tile was chosen; sent without it they are ignored. The `SESSION_CREATED` event carries `interestedOther`, `interestedOtherAccessories` and "อื่นๆ" in `interestedProducts` (the Session Logs column "สินค้าที่สนใจในขั้นตอนแรก"). No schema change. "อื่นๆ" is not a main product: no SKU, no stock, no Step 3 recommendation card, and it is not counted as a device in Coverage.
4. **Where:** Step 1 only. Step 3 ("เลือกสินค้า") and the change-item dialog already have the Accessories section, so no tile there.
5. **AppleCare:** the order (AppleCare+ of the exact model first, then Floor Assist's cards) was already D219. What changes is the match: SES and Floor Assist spell a model differently ("MacBook Air (M3) 13\"" / "13 inch MacBook Air (M3)", "iPad Air (M2) 11\"" / "iPad Air 11-inch (M2)", "Apple Watch Series 11 (GPS)" / "Apple Watch Series 11"). The match key keeps every word, the screen size and the chip, ignores punctuation, order and the words GPS/Cellular; it is still exact on all of that, so a near model (17 Pro vs 17 Pro Max, 11" vs 13") is never offered. When the first search (the SES name) finds none, a second one on the model family is made.

Known limits: a Watch whose Floor Assist plan names the material ("Series 10 Aluminium") does not match the SES name "Series 10"; the tile is hidden once 3 main products are picked (the form says it is full); not clicked in a browser yet.

## D227 — Customers waiting for a product: status filter as segmented tabs with counts (2026-12-24)

Owner via `/grill-me`, with a picture of STOCK's filter tabs: the status filter of the page "ลูกค้ารอสินค้า" should look like that.

Decisions:
1. **Look:** the same `queue-filter-tabs` / `tab-btn` styles STOCK's queue uses; no new CSS. Each tab shows its count in brackets.
2. **Order:** "ทั้งหมด" first, then รอติดต่อ, ติดต่อแล้ว, ปิด (the status names are unchanged).
3. **Data:** the page opens on "รอติดต่อ" as before, but loads every row once; the tabs count and filter in the page, so a count always matches its list and moves at once when a status is changed by hand. The API is unchanged (`GET /pre-interests` without a status already returns all).

## D228 — Mobile: "+ รับลูกค้าใหม่" sits at the right of the title, on the same line (2026-12-24)

Owner via `/grill-me`, with a phone screenshot: on a phone the button should be at the right, level with the heading "พื้นที่บริการหน้าร้าน", not under it.

Decisions:
1. Up to 768 px the header of the staff area (`.staff-workspace .workspace-header-bar`) is one row: title and branch on the left (wrapping by itself when narrow), the actions on the right (never wrapping under the title). Only that page; other headers (`.workspace-header-bar` elsewhere) keep their layout.
2. The button is a little smaller on a phone (less padding); its text stays whole.
3. The sound switch next to it shows only its speaker icon in that header on a phone (its text stays as `aria-label`, so a screen reader and a desktop still read "เสียงแจ้งเตือน: เปิด/ปิด"). The same switch in STOCK's queue column is unchanged.
