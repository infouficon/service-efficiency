# การ Deploy ระบบ Service Efficiency บน Coolify

เอกสารนี้อธิบายขั้นตอนการตั้งค่าและ Deploy ระบบ Service Efficiency (Monorepo) บน Coolify โดยแบ่งเป็น 2 Applications (`api` และ `web`) พร้อมฐานข้อมูล MySQL

---

## 1. โครงสร้างการทำงาน (Architecture)

- **Database**: MySQL 8.4 (สร้างผ่าน Coolify Database Resource)
- **API Service** (`apps/api`): NestJS Backend + Prisma
  - รัน Database Migrations (`prisma migrate deploy`) อัตโนมัติเมื่อ Container เริ่มทำงาน
  - รัน Seed/Bootstrap Initial Admin อัตโนมัติเมื่อมี Environment Variables กำหนดไว้
  - Health check endpoint: `/health` (Port: `3001`)
- **Web Service** (`apps/web`): React + Vite Single Page Application บน Nginx
  - Nginx ทำหน้าที่ Serve static files และทำ Reverse Proxy เส้นทาง `/api/*` ไปยัง API Service
  - รองรับ Session Cookie แบบ Same-Origin ได้อย่างสมบูรณ์
  - Health check endpoint: `/healthz` (Port: `80`)

---

## 2. ขั้นตอนการตั้งค่าบน Coolify

### ขั้นตอนที่ 1: สร้าง MySQL Database

1. ในโปรเจกต์ Coolify เลือก **+ New** > **Database** > **MySQL**
2. ตั้งค่า Database Name เช่น `service_efficiency`
3. บันทึกและสั่ง Start Database
4. นำ **Internal Connection String / URL** มาใช้ เช่น:
   ```env
   DATABASE_URL=mysql://<user>:<password>@<database-host>:3306/service_efficiency
   ```

---

### ขั้นตอนที่ 2: ตั้งค่า API Application (Backend)

1. ใน Coolify เลือก **+ New** > **Application** > เลือก **Public/Private Git Repository**
2. เลือก Repository ของโปรเจกต์นี้
3. ในหน้า Configuration ของ Application:
   - **Build Pack**: `Dockerfile`
   - **Base Directory**: `/` _(สำคัญมาก: ต้องเป็น Root ของ Monorepo)_
   - **Dockerfile Location**: `/apps/api/Dockerfile`
   - **Port**: `3001`
   - **Health Check Path**: `/health`
4. ตั้งค่า **Environment Variables**:
   ```env
   NODE_ENV=production
   PORT=3001
   HOST=0.0.0.0
   DATABASE_URL=mysql://<user>:<password>@<database-host>:3306/service_efficiency
   CORS_ORIGINS=https://your-frontend-domain.com

   # (ทางเลือก) Initial Admin Bootstrap สำหรับการติดตั้งครั้งแรก
   BOOTSTRAP_STAFF_ID=ADMIN001
   BOOTSTRAP_PASSWORD=your-secure-password
   BOOTSTRAP_FIRST_NAME=System
   BOOTSTRAP_LAST_NAME=Admin
   ```

   > **`CORS_ORIGINS` ต้องมี "ทุกโดเมน" ที่ผู้ใช้เปิด Web ได้** (เพิ่มโดเมนใหม่ให้ Web เมื่อไหร่ ต้องมาเพิ่มที่นี่ด้วยทุกครั้ง)
   > - รูปแบบ: origin แบบตรงตัว คั่นด้วย `,` ไม่มี `/` ท้าย ไม่มีช่องว่างพิเศษ
   > - Production ปัจจุบัน: `https://service-efficiency.coolify.pve01.prod.uficon.com,https://ses.uficon.com`
   > - API (`OriginGuard` ใน `accounts.controller.ts`) ปฏิเสธทุก request ที่ไม่ใช่ GET/HEAD/OPTIONS ด้วย **HTTP 403 `Invalid request origin`** ถ้า `Origin` ไม่อยู่ใน `CORS_ORIGINS` หรือไม่มี header `X-Requested-With: ServiceEfficiency`
   > - อาการเมื่อลืมเพิ่ม: หน้า Login ได้ 403 ที่ `POST /api/auth/login` แต่ `GET /api/auth/me` ได้ 401 ปกติ และ console **ไม่มี** ข้อความ "blocked by CORS policy" (อย่าเข้าใจผิดว่าเป็น Cloudflare/Caddy ให้ดู response body ว่าเป็น `Invalid request origin`)
   > - แก้ค่านี้แล้วต้อง **Restart** API Application ถึงจะมีผล
5. กด **Save** และ **Deploy**

#### Environment ของการซิงก์สาขา/พนักงานจาก ERP (D53/D54)

| ตัวแปร | ความหมาย |
| --- | --- |
| `ERP_ODATA_BASE_URL` | `https://pos.uficon.net/fmi/odata/v4/UFService` |
| `ERP_ODATA_USER` / `ERP_ODATA_PASS` | บัญชี OData แบบอ่านอย่างเดียว (ตอนนี้ยืมของ warroom ไปก่อน แนะนำขอบัญชีของ SES โดยเฉพาะ) **ห้ามใส่ใน git** |
| `ERP_SYNC_TIMES` | เวลาไทยที่ให้ซิงก์ คั่นด้วย `,` ค่าเริ่มต้น `10:00` ตั้งว่าง = ไม่ซิงก์ตามเวลา (กดเองจากหน้า Admin) |
| `ERP_SYNC_CATCHUP_MIN` | พลาดเวลาแล้วตามทำย้อนได้กี่นาที (ค่าเริ่มต้น 60) |
| `SERIAL_CHECK` | D104/D111/D189: ตรวจ IMEI/SN กับ U•POS จริงทันทีที่ Stock สแกน (ตอนสวิตช์ส่งเป็น "ส่งจริง" หรือ "ปิด") ค่าเริ่มต้นปิด (U•POS ตรวจตอนส่งที่เดียว) · `fmp` = ถาม U•POS จริงสด **prod ตั้ง `fmp` แล้ว 2026-11-24** (`product_sn` มี index อยู่แล้ว) · สวิตช์ UAT ถาม U•POS ทดสอบเสมอ ไม่ขึ้นกับค่านี้ |
| `SERIAL_CHECK_UNITS` | D183/D189: ให้ดูรายการเครื่องรุ่นเดียวกันในสาขาจาก U•POS จริงได้ (ตอนสแกนผิด และปุ่ม "หาไม่เจอ?" / "ดู IMEI/SN รุ่น … ที่มีในสาขา") · `fmp` = เปิด **prod ตั้งแล้ว 2026-11-24** · ไม่ตั้ง = เครื่องจริงไม่แสดงรายการ (การตรวจ IMEI/SN ยังทำงาน) |
| `SERIAL_CHECK_QUIET` | D104 (`fmp` เท่านั้น): เวลาไทยที่ warroom ดึงข้อมูลจาก ERP (งดถาม 5 นาทีก่อนถึง 30 นาทีหลัง) ค่าเริ่มต้น `12:15,15:15,18:15,21:15,23:45` |

#### Environment ของสินค้า/สต็อกจาก warroom (D52, D55)

| ตัวแปร | ความหมาย |
| --- | --- |
| `WARROOM_DATABASE_URL` | `postgres://<user>:<password>@<host ภายในของ DB warroom>:5432/Dashboard_NPI_Warroom` ใช้ role **อ่านอย่างเดียว** (ใส่ใน Coolify ไม่ใส่ใน git) container ของ SES ต้องต่อ host นี้ได้ |
| `FLOOR_ASSIST_TOKEN` | token `X-Sync-Token` ของ Floor Assist v2 (D218) ใส่ใน Coolify **ห้ามใส่ใน git** ถ้าไม่ตั้ง Step 3 จะไม่มีรายการแนะนำ แต่พนักงานไปต่อได้ |
| `FLOOR_ASSIST_BASE_URL` | ไม่บังคับ ค่าเริ่มต้น `https://uficon-nbp-v2-xuvbdxggia-as.a.run.app` |
| `WARROOM_STOCK_MODE` | `off` / `shadow` (ค่าเริ่มต้น: เก็บเลข ERP ไว้ แต่หน้าจอพนักงานยังใช้สต็อกเดิม ไม่สร้างสินค้า) / `on` (สร้างสินค้า + ใช้เลข ERP) |
| `WARROOM_SYNC_MINUTES` | เช็กทุกกี่นาทีว่ามี snapshot ใหม่ (ค่าเริ่มต้น 10; 0 = กดเองอย่างเดียว) warroom เองอัปเดตวันละ 5 รอบ |
| `STOCK_DELTA` | D209: อ่านสต็อกที่เปลี่ยนระหว่าง snapshot ของ warroom จาก OData ของ U•POS (ทุก `STOCK_DELTA_MINUTES` นาที ค่าเริ่มต้น 2) · `off` (ค่าเริ่มต้น) / `shadow` = คำนวณเก็บไว้ แต่หน้าพนักงานยังใช้ snapshot / `on` = หน้าพนักงานใช้ snapshot + ที่เปลี่ยน · ต้องมี `ERP_ODATA_*` และ `WARROOM_DATABASE_URL` |

ไม่ตั้ง `WARROOM_DATABASE_URL` = ปิดทั้งหมด รายละเอียดและขั้นตอนเปิดใช้: `docs/agents/warroom-products.md`

#### Environment ของการส่งออเดอร์ไป FileMaker (D88)

| ตัวแปร | ความหมาย |
| --- | --- |
| `FMP_HOST` | เซิร์ฟเวอร์ FileMaker เช่น `https://pos.uficon.net` (ไม่ต้องมี path) |
| `FMP_DATABASE` | ชื่อฐานข้อมูล เช่น `UFService` |
| `FMP_USER`, `FMP_PASSWORD` | บัญชี Data API ที่ทีม FMP ให้ (ตั้ง `FMP_PASSWORD` เป็น **Sensitive** ห้ามใส่ใน git/แชต) |
| `FMP_LAYOUT`, `FMP_FIELD` | ค่าเริ่มต้น `ses` และ `ses_body` |
| `FMP_SCRIPT` | ชื่อสคริปต์ที่ให้ FMP เรียกต่อหลังสร้าง record ว่าง = สร้าง record เฉย ๆ |
| `FMP_CALLBACK_KEY` | กุญแจที่ FileMaker ใช้เรียก `POST /api/integrations/fmp/callback` เพื่อรายงานผลกลับ (D90) · อย่างน้อย 32 ตัวอักษร เช่น `openssl rand -hex 32` · ตั้งเป็น **Sensitive** · ส่งให้ทีม FMP ทางช่องทางที่ปลอดภัย ห้ามใส่ใน git/แชต · ไม่ตั้ง = ประตูปิด (404) |
| `FMP_WORKER_INTERVAL_SECONDS` | ความถี่ของตัวส่ง (ค่าเริ่มต้น 10; 0 = ปิดตัวส่งอัตโนมัติ) |
| `FMP_UAT_HOST`, `FMP_UAT_DATABASE`, `FMP_UAT_USER`, `FMP_UAT_PASSWORD` | (D130) FileMaker **ทดสอบ** สำหรับโหมด "UAT" ของสวิตช์ใน Admin → ส่งไป FileMaker · ไม่ตั้ง = เลือกโหมด UAT ไม่ได้ · `FMP_UAT_LAYOUT` / `FMP_UAT_FIELD` / `FMP_UAT_SCRIPT` ไม่ตั้ง = ใช้ค่าเดียวกับของจริง · ตั้ง `FMP_UAT_PASSWORD` เป็น **Sensitive** |
| `FMP_UAT_CALLBACK_KEY` | (D141, ไม่บังคับ) กุญแจของ FileMaker **ทดสอบ** สำหรับ `POST /api/integrations/fmp/callback` · อย่างน้อย 32 ตัวอักษร และต้องไม่ซ้ำกับ `FMP_CALLBACK_KEY` · ตั้งแล้ว SES รู้ว่า FileMaker ตัวไหนรายงาน: รายงานจากไฟล์ทดสอบจะลงเฉพาะข้อความที่ส่งไปไฟล์ทดสอบ · ไม่ตั้ง = ใช้กุญแจเดียวกับของจริง (SES แยกไม่ออก) · **Sensitive** |

ตั้ง 4 ตัวแรกครบ + Restart = เริ่มส่ง (ออเดอร์ที่ถึงแคชเชียร์หลังจากนั้น) ไม่ตั้ง = ไม่ส่งและไม่เก็บอะไร ดูผลที่ Admin → "ส่งไป FileMaker" รูปแบบข้อมูลและกติกา: `docs/agents/fmp-outbound.md`

**สวิตช์การส่งเข้า U•POS (D130):** ไม่ต้องลบ env แล้ว restart อีก ADMIN เลือกได้ที่ Admin → ส่งไป FileMaker: **ส่งจริง** (ค่าเริ่มต้น) / **ปิด** (ไม่ส่งอะไรออก ออเดอร์ระหว่างนั้นจดใน log ว่าไม่ได้ส่ง) / **UAT** (ส่งไป FileMaker ทดสอบ `FMP_UAT_*` พร้อม `test: true`) มีผลทันที ไม่ต้อง restart

#### Environment ของการเข้าสู่ระบบด้วย OTP ทาง LINE (D85, D113, D117: ไม่มี SMS แล้ว)

| ตัวแปร | ความหมาย |
| --- | --- |
| `LINE_CHANNEL_ACCESS_TOKEN` | Channel access token (long-lived) ของ LINE OA **UFiconStaff** (Messaging API) ตั้งเป็น **Sensitive** ตั้งแล้ว = เปิดโหมด OTP รหัสไปทาง LINE อย่างเดียว (ไม่มี SMS: คนที่ไม่มี LINE userId ขอรหัสไม่ได้) ตั้งตัวนี้ตัวเดียวก็เปิดโหมด OTP แล้ว (บัญชี ERP ที่ไม่มี `line_user_id` และ UFHR ไม่มี LINE ให้ จะเข้าไม่ได้นอกจาก ADMIN กด Reset: ดูตัวเลข "บัญชี ERP ที่มี LINE" ในหน้า Admin ก่อน) token ตัวนี้ UFHR / UFPOS ใช้ร่วมกัน ห้าม reissue โดยไม่บอกทีมนั้น |
| `UFHR_API_BASE` | เช่น `https://hrm.uficon.com/api/external` ใช้ถาม LINE userId ล่าสุดจาก UFHR (`/staff-contacts`) ก่อนทุกครั้ง |
| `UFHR_API_KEY` | key ของ SES ที่ทีม UFHR ออกให้ (UFHR ต้องเพิ่ม caller `ses` ก่อน) ตั้งเป็น **Sensitive** ไม่ตั้ง = ใช้ `line_user_id` ที่ซิงก์จาก ERP อย่างเดียว |
| `UFHR_FM_HOST`, `UFHR_FM_USER`, `UFHR_FM_PASSWORD` | (D118) ถาม LINE ของพนักงานจากไฟล์ FileMaker ของ UFHR ตรงๆ: host `https://pos.uficon.net`, user `staff_api` (อ่านได้แค่ layout `api_staff`) รหัสตั้งเป็น **Sensitive** ตั้งครบ = ใช้ UFHR ตอนขอ OTP และตอนซิงก์ ERP (แทนสำเนา `line_user_id` ใน ERP) `UFHR_FM_DATABASE` / `UFHR_FM_LAYOUT` ค่าเริ่มต้น `UFHR` / `api_staff` |
| `OTP_GLOBAL_DAILY_LIMIT` | เพดานจำนวนรหัส OTP ทั้งระบบใน 24 ชม. (ค่าเริ่มต้น 1000) กันคนไล่ขอรหัสให้เพื่อนร่วมงาน (เดิมชื่อ `OTP_SMS_DAILY_LIMIT`) |
| `LINE_API_URL` | ใช้เฉพาะทดสอบ (ค่าเริ่มต้น `https://api.line.me`) |

ขั้นตอนเปิดใช้: (1) deploy (migration เพิ่มคอลัมน์ `Staff.lineUserId`, `LoginOtp.channel`) (2) ตั้ง `LINE_CHANNEL_ACCESS_TOKEN` แล้ว Restart api (3) กด "ซิงก์ตอนนี้" ที่ ซิงก์ ERP ให้ `line_user_id` เข้าฐาน (4) Admin → "เข้าสู่ระบบด้วย OTP" กด "ส่ง LINE ทดสอบ" ด้วย Staff ID ที่มี LINE (5) ลองเข้าระบบด้วย OTP เอง ย้อนกลับ: ลบ `LINE_CHANNEL_ACCESS_TOKEN` แล้ว Restart (กลับไปใช้รหัสผ่านแบบเดิม; บัญชี ERP จะได้รหัสผ่านจาก ERP ตอนซิงก์รอบถัดไป) ตัวแปร `THAIBULKSMS_*` เก่าไม่ได้ใช้แล้ว ลบทิ้งได้

#### Environment ของการเชื่อม U•POS (D60, F17)

| ตัวแปร | ความหมาย |
| --- | --- |
| `POS_API_KEY` | คีย์ที่ U•POS ส่งเป็น `Authorization: Bearer <คีย์>` เมื่อเรียก `/api/integrations/pos/*` ต้องยาวอย่างน้อย 32 ตัวอักษร (สุ่มเอง เช่น `openssl rand -hex 32`) ตั้งเป็น **Sensitive** ใน Coolify ของ api และตั้งค่าเดียวกันฝั่ง U•POS (ต้องหมุนพร้อมกันทั้งสองฝั่ง) **ห้ามใส่ใน git/แชต** |
| `POS_UAT_API_KEY` | (D141, ไม่บังคับ) คีย์ของ FileMaker **ทดสอบ** (โหมด UAT, D130) สำหรับ `/api/integrations/pos/*` · อย่างน้อย 32 ตัวอักษร และต้องไม่ซ้ำกับ `POS_API_KEY` · ตั้งแล้ว บิลที่ไฟล์ทดสอบรายงานจะไม่ปิดออเดอร์ที่อยู่ในของจริง (ตอบ 409) และกลับกัน · ไม่ตั้ง = ใช้คีย์เดียวกับของจริง (SES แยกไม่ออก) · **Sensitive** · ใส่คีย์นี้ในสคริปต์ `ses_report_bill` ของไฟล์ทดสอบ |

ไม่ตั้ง (หรือสั้นกว่า 32 ตัว) = ปิดการเชื่อม: เส้นทางเหล่านั้นตอบ 404 รายละเอียดสัญญาและข้อความขอให้ทีม U•POS ทำฝั่งตัวเอง: `docs/agents/pos-integration.md`

ไม่ตั้ง 3 ตัวแรก = ปิดการซิงก์ (API ยังเริ่มทำงานปกติ แค่ log เตือน) หลังตั้งค่าให้ **Restart** API ครั้งแรกให้กด "ทดลองรัน" ที่หน้า Admin → "ซิงก์ ERP" ดูผลก่อนเสมอ

---

### ขั้นตอนที่ 3: ตั้งค่า Web Application (Frontend)

1. ใน Coolify เลือก **+ New** > **Application** > เลือก Git Repository เดียวกัน
2. ในหน้า Configuration:
   - **Build Pack**: `Dockerfile`
   - **Base Directory**: `/` _(สำคัญมาก: ต้องเป็น Root ของ Monorepo)_
   - **Dockerfile Location**: `/apps/web/Dockerfile`
   - **Port**: `80`
   - **Health Check Path**: `/healthz`
   - **Domain / FQDN**: ตั้งชื่อ Domain หรือใช้ Coolify Generated Domain (เช่น `https://app.yourdomain.com`)
3. ตั้งค่า **Environment Variables**:
   - กำหนด `API_URL` ให้ชี้ไปยัง Internal Container/Host URL ของ API Service:
   ```env
   API_URL=http://<coolify-internal-api-service-name>:3001
   ```
   _(หรือใช้ Public URL ของ API เช่น `https://api.yourdomain.com` ก็ได้)_
4. กด **Save** และ **Deploy**

---

## 2.5 Backup ฐานข้อมูล (ขึ้น NAS ทุกชั่วโมง)

ฐานข้อมูล `service_efficiency` อยู่บน Coolify MySQL **`mysql-uat`** (ใช้ร่วมกับ iMedic และแอปอื่น) ซึ่ง **ปิด backup ในตัวของ Coolify อยู่**
backup จริงคือสคริปต์บนเครื่อง Coolify (VM109) ที่ dump **ทุกฐานข้อมูล** ของ `mysql-uat` รวม `service_efficiency` ทุกชั่วโมง

| เรื่อง | ค่า |
| --- | --- |
| สคริปต์ | `/opt/backups/imedic-mysql-backup.sh` (root, cron `30 * * * *` UTC) |
| ไฟล์ | `service_efficiency-<YYYYmmddTHHMMZ>.sql.gz` (ไม่มี `CREATE DATABASE` กู้เข้าชื่อไหนก็ได้) |
| ปลายทาง | QNAP NAS `…/uficon-backups/imedic-mysql/` เก็บ **30 วัน** · บนเครื่อง `/opt/backups/imedic-mysql/` เก็บ 2 วัน |
| ตรวจ | `gzip -t`, บรรทัดท้าย `-- Dump completed`, ขนาดบน NAS เท่ากับบนเครื่อง · ล้มเหลวแจ้ง Telegram |
| retry | ทุกคำสั่งที่คุยกับ NAS ลองซ้ำ 3 ครั้ง ห่าง 60 วินาที (เพิ่ม 2026-11-03 หลัง NAS ค้าง 12 รอบ) |
| ทดสอบกู้คืน | 2026-11-03: ดึงไฟล์ล่าสุด **จาก NAS** โหลดเข้า MySQL 8.4 ชั่วคราว จำนวนแถวตรงกับ prod ครบ 32/32 ตาราง |

วิธีกู้คืน (ห้ามโหลดทับ prod ตรงๆ): runbook ของ oracle `ψ/writing/runbooks/imedic-mysql-backup-to-nas.md` §3 ใช้ไฟล์ `service_efficiency-…` แทน `default-…`
โหลดเข้าฐานข้อมูลชื่อใหม่ก่อน เทียบ แล้วค่อยสลับ ข้อควรระวัง: ห้ามรีสตาร์ต/สร้าง `mysql-uat` ใหม่หลังข้อมูลหาย (binlog 30 วันอยู่ใน volume)

## 3. การตรวจสอบความถูกต้อง (Verification & Troubleshooting)

- **ตรวจสอบ Migration & Startup ของ API**:
  ดู Logs ของ API Container จะต้องพบข้อความ:
  ```text
  [Entrypoint] Running database migrations...
  [Entrypoint] Starting application server...
  ```
- **ทดสอบเรียก API**:
  - `GET https://app.yourdomain.com/healthz` -> ได้รับ `healthy` จาก Nginx
  - `GET https://app.yourdomain.com/health` (หรือ `GET https://api.yourdomain.com/health`) -> ได้รับ `{"status":"ok"}`
- **การเข้าใช้งานครั้งแรก**:
  ล็อกอินด้วย Staff ID และ Password ที่ระบุไว้ใน `BOOTSTRAP_STAFF_ID` และ `BOOTSTRAP_PASSWORD` (ระบบจะให้เปลี่ยนรหัสผ่านในการเข้าใช้งานครั้งแรก)
