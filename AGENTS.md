# คู่มือ Agent: Room Booking

ระบบภายในสำหรับจองห้องประชุม กฎหลักคือห้องเดียวกันห้ามมีการจองที่เวลาทับกัน
คู่มือนี้บอกว่าอะไรอยู่ที่ไหน กฎใดยืนยันแล้ว และต้องตรวจอะไรเมื่อแก้ ส่วนรายการฟีเจอร์และ API ทั้งหมดอยู่ใน `README.md`
ถ้าคู่มือขัดกับ code ให้เชื่อ code และ test แล้วแจ้งทีม

## ข้อห้ามและข้อควรระวัง

- **ห้ามเปิดอ่านหรือ commit `.env`** ดูชื่อ key จาก `.env.example` เท่านั้น
- **ห้ามตั้ง `TEST_DATABASE_URL` ชี้ฐานที่ใช้งานอยู่** `tests/helpers/pg.ts` จะ `TRUNCATE` ทุกตาราง และมีผลกับ `pnpm test` ด้วย ไม่ใช่แค่ `pnpm test:pg` (ดู `tests/helpers/test-server.ts`)
- **ห้ามรัน `docker compose down -v`** หรือลบ volume `pgdata` โดยไม่ได้รับอนุญาต ใช้ `docker compose stop` แทน
- **ห้ามแก้ migration ที่ merge แล้ว** `apps/api/src/db/migrate.ts` จำจากชื่อไฟล์และรันครั้งเดียว ให้เพิ่มไฟล์เลขถัดไป
- `pnpm test:e2e` สร้างการจองและห้องจริงในฐานที่เว็บต่ออยู่ และไม่ลบให้
- ห้ามแก้หรือ skip test เพื่อให้ผลผ่าน
- ใช้ข้อมูลสมมติเท่านั้น ผู้ใช้ใน seed ใช้อีเมล `@acme.test`
- ยังไม่มี login: API เชื่อ header `x-user-id` ทันที **ห้ามเปิดสู่เครือข่ายภายนอก**
- README กำหนดให้ `main` เป็นจุดเริ่มต้นที่สะอาด ให้ทำงานบน branch แยก และ commit หรือ push เมื่อถูกสั่งเท่านั้น

## เครื่องมือและเวอร์ชัน

| ส่วน | เวอร์ชัน (ที่มา) |
| --- | --- |
| Node.js / pnpm | 24 ขึ้นไป (`.nvmrc`, `engines`) / 12.6.0 (`packageManager`) |
| TypeScript | 6.0.3 |
| Web | Next.js 16.5.0 (App Router), React 19.3.1 |
| API | Express 5.3.0, pg 8.23.1 (SQL ตรง ไม่มี ORM) |
| ฐานข้อมูล | `postgres:18-alpine` |
| ทดสอบ | Vitest 5.1.2, Playwright 1.65.2 |

API รันไฟล์ `.ts` ด้วย Node โดยตรง ไม่มีขั้น build: import ต้องลงท้าย `.ts` และใช้ได้เฉพาะ syntax ที่ลบ type ออกได้ (ห้าม `enum` และ parameter property)
repo นี้ไม่มี lint script และไม่มี CI config จึงต้องรันการตรวจเอง

## บทบาทผู้ใช้

- **employee**: ดูห้อง จอง แก้ ยกเลิก และเช็กอินการจองของตัวเอง เข้าคิวรอ ตั้งห้องโปรด
- **admin**: ทำได้เหมือน employee และจัดการห้อง ปิดซ่อม ดูสถิติ ดู audit log รวมถึงอ่านหรือส่งออก `.ics` ของคนอื่นได้ แต่**แก้ ยกเลิก หรือเช็กอินแทนเจ้าของไม่ได้**
- **ระบบ**: งานคืนห้อง บันทึกใน audit log ด้วย `actor_id` เป็น `NULL`

เว็บเลือกผู้ใช้จาก cookie `demo_user_id` (เมนู **Acting as**) ถ้าไม่มีใช้ `DEMO_USER_ID` ดู `apps/web/lib/session.ts`

## Code Architecture

Browser → `apps/web` (Next.js ฝั่ง server) → HTTP → `apps/api` (Express) → `Repository` → PostgreSQL
เว็บไม่ต่อฐานข้อมูลเอง

| Path | รับผิดชอบ |
| --- | --- |
| `apps/web/app` | หน้าเว็บ, server actions (`actions.ts`, `admin/actions.ts`), route ดาวน์โหลด `.ics` และ CSV |
| `apps/web/components` | ฟอร์ม การ์ดห้อง เส้นเวลา |
| `apps/web/lib` | เรียก API (`api.ts`), ผู้ใช้ปัจจุบัน, กฎที่ฟอร์มตรวจก่อนส่ง (`booking-rules.ts`), วันเวลา |
| `apps/api/src/routes` | HTTP: ตรวจ input และสิทธิ์ แล้วตอบ status |
| `apps/api/src/http.ts` | `requireUser`, `requireAdmin`, ตัว parse, รูปแบบ error `fail()` |
| `apps/api/src/bookings` | กฎธุรกิจ: `rules.ts` เวลา, `overlap.ts` ทับซ้อน, `waitlist.ts` คิว, `no-show.ts` คืนห้อง |
| `apps/api/src/bookings/repository.ts` | สัญญาเก็บข้อมูล: `PgRepository` ใช้จริง, `InMemoryRepository` ใช้ใน test |
| `apps/api/src/server.ts` | เปิด API และงานคืนห้องทุก 1 นาทีใน process เดียวกัน |
| `db/migrations` | schema 001–013 โดย 004 และ 013 เป็นข้อมูลตัวอย่าง |

### ตัวอย่าง: จองห้องหนึ่งครั้ง จาก UI ถึงฐานข้อมูล

1. `apps/web/app/rooms/[id]/book/page.tsx` โหลดห้องและแสดง `BookingForm`
2. `apps/web/components/BookingForm.tsx` ตรวจเบื้องต้นด้วย `validateBooking()` แล้วส่งเข้า `createBookingAction`
3. `createBookingAction` ใน `apps/web/app/actions.ts` แปลงวันเวลาเป็น ISO แล้วเรียก `POST /bookings` พร้อม `x-user-id`
4. `router.post("/")` ใน `apps/api/src/routes/bookings.ts` ตรวจผู้ใช้ เวลา ห้อง ความจุ การทับซ้อน (`overlaps()`) และช่วงปิดซ่อม ตามลำดับ
5. `PgRepository.createBooking()` ใน `pg-repository.ts` INSERT ลงตาราง `bookings` (`003`, `007`)
6. `recordAudit()` เพิ่มแถวใน `booking_audit_log` (`012`) แล้วตอบ 201
7. เว็บแสดง `Booked! You can find it under My bookings.`

ถ้าเลือกจองซ้ำ ขั้นที่ 3 จะเรียก `POST /bookings/series` แทน

## Business Rules ที่ยืนยันแล้ว

ชื่อไฟล์ test ด้านล่างอยู่ใน `tests/integration/` ถ้าไม่ได้ระบุ path

**1. เวลาที่จองได้**
- เงื่อนไข: ไม่ใช่อดีต, 08:00–18:00, เริ่มและจบทุก 15 นาที, ไม่เกิน 3 ชั่วโมง, จำนวนคนไม่เกินความจุ, ห้องเปิดใช้งาน
- ผู้ใช้เห็น: ข้อความของกฎแรกที่ผิด เช่น `A booking can be at most 3 hours long`
- หลักฐาน: `routes/bookings.ts`, `checkBookingTimes()` ใน `rules.ts`; `bookings-api.test.ts`, `tests/unit/booking-rules-api.test.ts`

**2. ห้ามเวลาทับกันในห้องเดียวกัน**
- เงื่อนไข: เทียบเฉพาะการจองสถานะ `confirmed` และช่วงปิดซ่อม
- ผู้ใช้เห็น: `<ห้อง> is already booked at that time` พร้อมปุ่ม **Join the waitlist** ถ้าปิดซ่อมจะเห็น `is closed for maintenance at that time`
- หลักฐาน: `overlap.ts`; `bookings-api.test.ts` ("rejects a booking that overlaps…", "ignores cancelled bookings…"), `booking-changes-api.test.ts`

**3. สิทธิ์**
- เงื่อนไข: แก้ ยกเลิก และเช็กอินได้เฉพาะเจ้าของ แก้หรือยกเลิกได้ก่อนเวลาเริ่มเท่านั้น ส่วน `/admin` ต้องเป็น admin
- ผู้ใช้เห็น: 403 เช่น `You can only cancel your own bookings` หรือหน้า **Admins only**
- หลักฐาน: `routes/bookings.ts`, `requireAdmin` ใน `http.ts`; `bookings-api.test.ts`, `booking-changes-api.test.ts`, `me-and-admin-api.test.ts`, `tests/e2e/admin.spec.ts`

**4. เช็กอิน**
- เงื่อนไข: ตั้งแต่ 15 นาทีก่อนถึง 15 นาทีหลังเวลาเริ่ม ทำได้ครั้งเดียว ถ้าย้ายห้องหรือเวลาเริ่มต้องเช็กอินใหม่
- ผู้ใช้เห็น: ปุ่ม **Check in** เฉพาะช่วงนั้น แล้วเป็นป้าย **Checked in**
- หลักฐาน: `checkInState()` ใน `rules.ts`, `updateBooking()` ใน repository; `booking-changes-api.test.ts`, `tests/contract/repository-contract.ts`

**5. คืนห้องเมื่อไม่มีใครเช็กอิน**
- เงื่อนไข: เลยเวลาเริ่มเกิน 15 นาทีและยังไม่เช็กอิน สถานะเปลี่ยนเป็น `released`
- ผู้ใช้เห็น: แจ้งเตือน `<ชื่อ> was released` และป้าย **Released, nobody checked in** ใน My bookings
- หลักฐาน: `no-show.ts`; `tests/unit/no-show-job.test.ts`, `waitlist-notifications-api.test.ts`

**6. คิวรอ**
- เงื่อนไข: เข้าคิวได้เฉพาะช่วงที่คนอื่นถืออยู่ เมื่อยกเลิก ย้าย หรือคืนห้อง ระบบแจ้งคนแรกที่ช่วงเวลาของเขาว่างทั้งหมด เพียงคนเดียว
- ผู้ใช้เห็น: `<ห้อง> is free` พร้อมลิงก์จอง **ระบบไม่จองหรือกันห้องให้**
- หลักฐาน: `offerFreedSlot()` ใน `waitlist.ts`, `routes/me.ts`; `waitlist-notifications-api.test.ts`

## คำถามที่ยังไม่ชัด: ถามทีมก่อนแก้

ข้อเหล่านี้คือพฤติกรรมปัจจุบัน ไม่ใช่กฎที่ยืนยันแล้ว อย่าแก้หรือเขียน test ล็อกไว้เอง

1. **ประชุมต่อกันทันทีได้ไหม** ตอนนี้จอง 11:00 ต่อจากรายการที่จบ 11:00 ได้ 409 เพราะ `overlaps()` ใช้ `<=` test ถูก skip รอทีม product
2. **สูงสุด 3 หรือ 4 ชั่วโมง** API บังคับ 3 แต่ `apps/web/lib/booking-rules.ts` ยังให้เลือก 4 ผู้ใช้จึงเจอ error หลังกดจอง (comment ใน API ระบุว่าฝ่ายอาคารขอลดเหลือ 3)
3. **จองพร้อมกัน** API อ่านก่อนแล้วค่อย INSERT และฐานข้อมูลไม่มี constraint กัน จึงอาจจองซ้อนได้ test ถูก skip รอ guard ระดับฐานข้อมูล
4. **เสาร์อาทิตย์และวันหยุด** ตอนนี้จองได้ ตั้งใจหรือไม่
5. **`POST /bookings` ตรวจ input น้อยกว่า PATCH และ series** รับ `attendees` ติดลบและ title เกิน 120 ตัวอักษร
6. **admin ควรยกเลิกหรือแก้การจองแทนเจ้าของได้ไหม** ตอนนี้ไม่ได้
7. **ปิดห้องที่มีการจองค้างอยู่** รายการเดิมยังอยู่และไม่มีการแจ้งเจ้าของ ควรทำอย่างไร
8. **คนแรกในคิวไม่จอง** ไม่มีการแจ้งคนถัดไปจนกว่าช่องจะว่างอีกครั้ง และการลบช่วงปิดซ่อมไม่แจ้งคิว ตั้งใจหรือไม่
9. **ข้อมูลที่อ่านได้โดยไม่ระบุผู้ใช้** `GET /bookings`, `/schedule/day` และ `/users` (มีอีเมล) ควรจำกัดไหม และจะมี login เมื่อไร

## ติดตั้งและเปิดระบบ

```bash
cp -n .env.example .env        # ไม่ทับของเดิม
pnpm install
docker compose up -d --build   # db :5432, api :4000, web :3000
```

API รัน migration เองเมื่อ start ในคอนเทนเนอร์ ถ้าจะรันแบบ dev ให้ใช้ `docker compose up -d db`, `pnpm db:migrate` แล้ว `TZ=Asia/Bangkok pnpm dev`

**Key ใน `.env.example`:** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `PORT`, `API_URL`, `DEMO_USER_ID`, `TZ`
**Key เสริมที่ code รองรับ:** `NO_SHOW_JOB_INTERVAL_MS`, `MIGRATIONS_DIR`, `E2E_BASE_URL`, `TEST_DATABASE_URL`

**ตรวจสุขภาพ**
1. `docker compose ps` ต้องเห็นครบสาม service และ `db` เป็น healthy
2. `curl localhost:4000/health` ต้องได้ 200 แต่**ไม่ได้ตรวจฐานข้อมูล**
3. `curl localhost:4000/rooms` ต้องได้รายการห้อง จึงยืนยันว่าต่อฐานข้อมูลได้
4. เปิด http://localhost:3000 แล้วเห็นรายการห้อง

**ปัญหาที่เคยเจอ**
- Port 5432 ชนกับ Postgres อื่น: ถามเจ้าของก่อนหยุดตัวนั้น หลัง port ว่างแล้ว ถ้า api ขึ้น `ENOTFOUND db` ให้รัน `docker compose up -d --force-recreate` (volume ยังอยู่)
- เวลาเพี้ยนตอนรัน dev: กฎเวลาใช้ timezone ของ process ต้องเป็น `Asia/Bangkok` ทั้ง api และ web โดย `next dev` ไม่อ่าน `.env` ที่ root

## ทดสอบแต่ละชั้น

| ชั้น | คำสั่ง | ต้องมี |
| --- | --- | --- |
| Type | `pnpm typecheck` | – |
| Unit, contract, integration | `pnpm test` | ไม่ต้องมีฐานข้อมูล ใช้ `InMemoryRepository` |
| ไฟล์เดียว | `pnpm test tests/unit/overlap.test.ts` | – |
| Postgres | `pnpm test:pg` | `TEST_DATABASE_URL` ของ**ฐานแยกที่ทิ้งได้** และ migrate แล้ว ขั้นตอนอยู่ใน README |
| E2E | `pnpm test:e2e` | ระบบเปิดที่ :3000 และ Chromium ของ Playwright (ขออนุญาตก่อนติดตั้ง) |

ปกติ `pnpm test` จะข้าม 2 เคสใน `bookings-api.test.ts` (คำถามข้อ 1 และ 3) และ e2e ข้าม 1 เคสใน `booking.spec.ts`
ให้รายงานเคสที่ข้ามทุกครั้ง ผล in-memory ไม่ได้ยืนยัน SQL หรือการจองพร้อมกัน

## แก้ส่วนไหน ต้องตรวจอะไร

ทุกครั้งให้รัน `pnpm typecheck` และ `pnpm test` แล้วตรวจเพิ่มตามนี้

| แก้ | ตรวจเพิ่ม |
| --- | --- |
| กฎเวลาหรือความจุ | กฎอยู่หลายที่และต้องตรงกัน: `POST /bookings` ใน `routes/bookings.ts` (เขียนแยก), `rules.ts`, `apps/web/lib/booking-rules.ts` |
| ช่วงเช็กอิน | `rules.ts` และค่าซ้ำใน `apps/web/app/my-bookings/page.tsx` |
| `overlap.ts` | กระทบการจอง การแก้ การจองซ้ำ ห้องว่าง ปิดซ่อม และคิว ให้ดู test ทั้งหมดของส่วนเหล่านี้ |
| `Repository` หรือ SQL | แก้ทั้ง `PgRepository` และ `InMemoryRepository`, เพิ่ม case ใน `tests/contract/repository-contract.ts`, รัน `test:pg` |
| Schema | เพิ่ม migration ใหม่, แก้ type และ column ใน `pg-repository.ts`, เพิ่มตารางใหม่ใน `tests/helpers/pg.ts`, รัน `test:pg` |
| ผู้ใช้หรือห้องตัวอย่าง | ให้ `DEMO_USERS`, `DEMO_ROOMS` ใน `in-memory-repository.ts` ตรงกับ seed และดู id ใน `tests/e2e/helpers.ts` |
| รูปแบบ response หรือ error | `apps/web/lib/types.ts`, `api.ts`, `actions.ts` โดย endpoint เดิมบางตัวตอบ `message` หรือข้อความล้วน แทน `error` |
| การเปลี่ยนสถานะการจอง | ต้องบันทึก `recordAudit()` และเรียก `offerFreedSlot()` เมื่อช่องว่างลง |
| UI หรือข้อความบนหน้าจอ | e2e หาองค์ประกอบจาก label และข้อความ ให้รัน e2e บนฐานที่ทิ้งได้ |
| Dockerfile, compose หรือ dependency | build ใหม่และตรวจสุขภาพครบ 4 ข้อ |

## ก่อนส่งงาน

สรุปว่าแก้อะไร รันคำสั่งใด ผลผ่าน ล้มเหลว และข้ามเท่าไร อะไรที่ยังไม่ได้ตรวจ และคำถามที่ต้องให้ทีมตัดสิน
