# Spec: ยืนยันพฤติกรรมการเลื่อนเวลาจองและเติม test

> สถานะ: **อนุมัติแล้ว** (ผู้ขอ Spec, 2026-12-20)
> การตัดสินใจ: ผู้ขอ Spec เลือกขอบเขต "ยืนยันของเดิม + เติม test" ไม่เปลี่ยนแอป (2026-12-20) และทีมอาคารยืนยันเพดาน 3 ชั่วโมง ครบพอดีจองได้ (2026-12-20)
> พฤติกรรมอื่นใน Spec นี้เป็น**พฤติกรรมปัจจุบัน** รอทีมยืนยัน

## ปัญหา

เจ้าของเลื่อนเวลาจองได้แล้วจากปุ่ม **Edit** ใน My bookings เช่น ย้าย Team standup ห้อง Phuket จาก 10:00–11:00 เป็น 14:00–15:00
แต่พฤติกรรมบางส่วนไม่มี test ระดับ API ถ้ามีคนแก้ `PATCH /bookings/:id` แล้วทำพัง เช่น ยอมให้เลื่อนไปชนช่วงปิดซ่อม `pnpm test` จะยังผ่าน

| จุด | หลักฐาน | พฤติกรรมปัจจุบัน | Test ของการเลื่อนเวลา | ต้องเติม test |
| --- | --- | --- | --- | --- |
| สิทธิ์และสถานะ | `apps/api/src/routes/bookings.ts:218-230` | เฉพาะเจ้าของ, สถานะ `confirmed`, ยังไม่เริ่ม | มี: `tests/integration/booking-changes-api.test.ts:123` | ไม่ |
| ความยาวและอดีต | `checkBookingTimes()` ใน `apps/api/src/bookings/rules.ts:21` | ไม่เกิน 3 ชั่วโมง, ไม่ใช่อดีต | มี: `tests/integration/booking-changes-api.test.ts:105-121` | ไม่ |
| เวลาทำการและทุก 15 นาที | `checkBookingTimes()` ใน `apps/api/src/bookings/rules.ts:21` | 08:00–18:00, ลงตัวทุก 15 นาที | มีเฉพาะตัวกฎ: `tests/unit/booking-rules-api.test.ts` | ใช่ |
| ชนการจองอื่น | `apps/api/src/routes/bookings.ts:270-281` | 409 ไม่นับช่วงเดิมของตัวเอง | มีเฉพาะ status และ code: `tests/integration/booking-changes-api.test.ts:98` | ใช่: ข้อมูลเดิมต้องไม่เปลี่ยน |
| ชนช่วงปิดซ่อม หรือห้องปิด | `apps/api/src/routes/bookings.ts:267-274` | 409 | ไม่มี (มีเฉพาะการจองใหม่) | ใช่ |
| เช็กอิน | `updateBooking()` ใน `apps/api/src/bookings/pg-repository.ts:339` | ย้ายห้องหรือเวลาเริ่มแล้วล้าง เปลี่ยนแค่เวลาจบไม่ล้าง | มีเฉพาะการย้ายเวลาเริ่ม ระดับ repository: `tests/contract/repository-contract.ts:127` | ใช่ |
| แจ้งคิวของช่วงเดิม | `apps/api/src/routes/bookings.ts:287-291` | แจ้งคนแรกที่ช่วงของเขาว่างทั้งหมด | มี: `tests/integration/waitlist-notifications-api.test.ts:97` | ไม่ |
| ประวัติ | `describeChanges()` ใน `apps/api/src/bookings/describe.ts:24` | `moved from … to …` | มีเฉพาะการแก้ชื่อ จำนวนคน และ notes | ใช่ |
| หน้าจอ | `apps/web/components/EditBookingForm.tsx` และ `updateBookingAction` ใน `apps/web/app/actions.ts:111` | สำเร็จแล้วกลับ My bookings ไม่สำเร็จแสดงข้อความของ API | มีเฉพาะการแก้ชื่อและ notes: `tests/e2e/booking-flows.spec.ts:20` | ใช่ |

## เป้าหมาย

1. ทีมมีรายการพฤติกรรมการเลื่อนเวลาที่ตรวจและยืนยันได้
2. ทุก AC ที่ติดป้าย **[เติม test]** มี test อัตโนมัติ และผ่านโดยไม่แก้ code ของแอป

## ขอบเขต

- `tests/integration/booking-changes-api.test.ts`: เพิ่ม test ของ AC3, AC5, AC6, AC7, AC8 และ AC11
- `tests/contract/repository-contract.ts`: เพิ่มกรณีเปลี่ยนแค่เวลาจบแล้วเช็กอินยังอยู่ และย้ายห้องแล้วเช็กอินถูกล้าง เพื่อให้ตรวจทั้ง `InMemoryRepository` และ `PgRepository` (AC7, AC8)
- `tests/e2e/booking-flows.spec.ts`: เพิ่มการเลื่อนเวลาผ่านหน้า Edit (AC12)
- ถ้า test ใหม่ไม่ผ่าน ให้หยุดและรายงาน ห้ามแก้แอปหรือปรับ test ให้ผ่านเอง

## Non-goal

- เปลี่ยน code ของแอป API หรือฐานข้อมูล
- เพิ่มปุ่ม **Join the waitlist** ในฟอร์มแก้ไข หรือปุ่มเลื่อนเวลาแบบใหม่
- เลื่อนการจองซ้ำทั้งชุด ตอนนี้เลื่อนได้ทีละรายการ
- เปลี่ยนสิทธิ์ให้ admin เลื่อนแทนเจ้าของ (`AGENTS.md` คำถามข้อ 5)
- แก้การประชุมต่อกันทันที, การจองพร้อมกัน หรือการไม่มี transaction (`AGENTS.md` คำถามข้อ 1, 2 และ 9) และห้ามเขียน test ล็อกพฤติกรรมเหล่านี้

## Acceptance criteria

ทุกข้อ เว้นแต่ระบุอื่น: Ploy มีการจอง Team standup ห้อง Phuket วันที่ 2030-01-15 เวลา 10:00–11:00 และเวลาปัจจุบันคือ 2030-01-14 09:00

**AC1: เลื่อนไปช่วงว่างได้ รวมถึงช่วงที่ทับเวลาเดิมของตัวเอง [มี test แล้ว]**
- Given ไม่มีการจองอื่นหรือช่วงปิดซ่อมในช่วงใหม่
- When Ploy เลื่อนเป็น 10:30–11:30
- Then API ตอบ 200 พร้อมเวลาใหม่ และยังเป็นการจอง id เดิม

**AC2: ครบ 3 ชั่วโมงพอดีผ่าน เกินแล้วไม่ผ่าน [มี test แล้ว]**
- Given การจองตามค่าเริ่มต้น
- When Ploy เลื่อนเป็น 09:00–12:00 แล้วลองเลื่อนเป็น 09:00–12:15
- Then ครั้งแรกตอบ 200 ครั้งที่สองตอบ 400 พร้อม `A booking can be at most 3 hours long`

**AC3: เวลาทำการและทุก 15 นาที [เติม test]**
- Given การจองตามค่าเริ่มต้น
- When เรียก API ตรงเพื่อเลื่อนเป็น 17:00–18:00, 17:30–18:15 และ 10:10–11:00 ตามลำดับ
- Then ได้ 200, 400 `Rooms can only be booked between 08:00 and 18:00` และ 400 `Bookings must start and end on a quarter hour`

**AC4: เฉพาะเจ้าของ และก่อนเวลาเริ่ม [มี test แล้ว]**
- Given การจองของ Ploy
- When Ton ขอแก้ หรือ Ploy ขอแก้ตอน 10:10 ของวันประชุม
- Then ได้ 403 `You can only change your own bookings` และ 400 `Cannot change a booking that has already started` ตามลำดับ

**AC5: ชนการจองอื่นแล้วการจองเดิมไม่เปลี่ยน [เติม test]**
- Given Ton จอง Phuket 13:00–14:00
- When Ploy เลื่อนเป็น 12:30–13:30
- Then ได้ 409 `Phuket is already booked at that time` พร้อม code `BOOKING_CONFLICT` การจองยังเป็น 10:00–11:00 และไม่มีประวัติ `updated` เพิ่ม

**AC6: ชนช่วงปิดซ่อม หรือย้ายไปห้องที่ปิด [เติม test]**
- Given Phuket ปิดซ่อม 13:00–15:00 และห้อง Chiang Mai ถูกปิดใช้งาน
- When Ploy เลื่อนเป็น 13:30–14:30 หรือย้ายไป Chiang Mai
- Then ได้ 409 `Phuket is closed for maintenance at that time` (code `ROOM_MAINTENANCE`) และ 409 `Chiang Mai is closed for booking` ตามลำดับ โดยการจองเดิมไม่เปลี่ยน

**AC7: เปลี่ยนเวลาเริ่มหรือห้องแล้วต้องเช็กอินใหม่ [เติม test]**
- Given Ploy เช็กอินแล้วตอน 09:50 ของวันประชุม
- When Ploy เลื่อนเป็น 14:00–15:00 ก่อน 10:00 หรือย้ายห้องโดยใช้เวลาเดิม
- Then `checkedInAt` เป็น `null` และเช็กอินใหม่ได้เมื่อถึงช่วงเช็กอินของเวลาเริ่มใหม่ ซึ่งถ้าเลื่อนเป็น 14:00 คือตั้งแต่ 13:45

**AC8: เปลี่ยนแค่เวลาจบ เช็กอินยังอยู่ [เติม test]**
- Given Ploy เช็กอินแล้วตอน 09:50 ของวันประชุม
- When Ploy เปลี่ยนเป็น 10:00–11:30 ก่อน 10:00
- Then API ตอบ 200 และ `checkedInAt` ยังเป็น 09:50

**AC9: แจ้งคนในคิวของช่วงเดิม [มี test แล้ว]**
- Given Ton จอง Phuket 10:00–11:00 แทน Ploy และ Ploy รอคิวช่วงเดียวกัน
- When Ton เลื่อนเป็น 14:00–15:00
- Then Ploy ได้แจ้งเตือน `Phuket is free` โดยระบบไม่จองหรือกันห้องให้

**AC10: เลื่อนไปอดีตไม่ได้ [มี test แล้ว]**
- Given การจองตามค่าเริ่มต้น
- When Ploy เลื่อนเป็นวันที่ 2030-01-13 เวลา 10:00–11:00
- Then ได้ 400 `Cannot book a room in the past`

**AC11: บันทึกประวัติการเลื่อน [เติม test]**
- Given การจองตามค่าเริ่มต้น
- When Ploy เลื่อนเป็น 14:00–15:00
- Then audit log มีแถว `updated` ของ Ploy ข้อความ `moved from Tue 15 Jan, 10:00–11:00 to Tue 15 Jan, 14:00–15:00`

**AC12: สิ่งที่ผู้ใช้เห็นบนเว็บ [เติม test]**
- Given Ploy เปิดหน้า Edit ของการจองที่ยังไม่เริ่ม
- When เลือกเวลาเริ่มใหม่ที่ว่างแล้วกด **Save changes** และอีกครั้งเลือกเวลาที่ชนการจองอื่น
- Then ครั้งแรกกลับไป My bookings เห็น `Your booking was updated.` กับเวลาใหม่ ครั้งที่สองอยู่หน้าเดิมและเห็น `<ห้อง> is already booked at that time`

## วิธีตรวจ

- `pnpm typecheck` ต้องผ่าน
- `pnpm test` ยืนยัน AC1–AC11 กับ `InMemoryRepository` ต้องผ่านทั้งหมด และข้ามเฉพาะ 2 เคสเดิม (`AGENTS.md` คำถามข้อ 1 และ 2)
- `pnpm test:pg` ยืนยันส่วน repository ของ AC7 และ AC8 กับ Postgres ใช้ `TEST_DATABASE_URL` ของฐานแยกที่ทิ้งได้เท่านั้น
- `pnpm test:e2e` ยืนยัน AC12 ต้องต่อกับฐานที่ทิ้งได้ เพราะสร้างการจองจริงและไม่ลบให้
- `git diff --stat` ต้องไม่มีไฟล์ใน `apps/` หรือ `db/`

## จุดที่ขอให้ผู้ตรวจยืนยัน

1. พฤติกรรมใน AC1 และ AC3–AC12 ตรงกับที่ทีมตั้งใจหรือไม่ โดยเฉพาะ AC7 และ AC8 เรื่องเช็กอิน
2. **ย่อเวลาแล้วคิวไม่ได้รับแจ้ง:** การจอง 10:00–12:00 มีคนรอช่วง 11:00–12:00 เมื่อย่อเหลือ 10:00–11:00 คนรอไม่ได้รับแจ้ง เพราะเวลาที่ชนกันพอดีถือว่าทับ แต่ถ้าย่อเหลือ 10:00–10:45 ได้รับแจ้ง เป็นผลจาก `AGENTS.md` คำถามข้อ 1 ต้องการให้เป็นแบบนี้หรือไม่
3. **การจองเดิมที่ยาวเกิน 3 ชั่วโมง:** แก้แค่ชื่อก็ได้ 400 `A booking can be at most 3 hours long` เพราะ PATCH ตรวจเวลาทุกครั้ง ควรยอมให้แก้ส่วนอื่นได้ไหม (ยังไม่ได้ตรวจว่ามีการจองแบบนี้อยู่จริงหรือไม่)
4. **วินาทีที่ประชุมเริ่มพอดี:** API ยังให้เลื่อนได้ แต่หน้าเว็บไม่ให้แก้แล้ว ควรยึดแบบใด
