# แผนที่กฎการจอง

ไฟล์นี้บอกว่าต้องเปิดดูที่ไหน ไม่เก็บค่าของกฎไว้ซ้ำ ให้อ่านค่าจาก code ทุกครั้ง
สถานะว่าทีมยืนยันแล้วหรือยังต้องถาม อยู่ใน `AGENTS.md`

## จุดเข้าแต่ละงาน

| งาน | หน้าจอ | Server Action (`apps/web/app/actions.ts`) | API (`apps/api/src/routes/bookings.ts`) |
| --- | --- | --- | --- |
| จอง | `apps/web/components/BookingForm.tsx` | `createBookingAction` | `POST /bookings` |
| จองซ้ำ | `apps/web/components/BookingForm.tsx` | `createBookingAction` | `POST /bookings/series` |
| แก้ไขหรือเลื่อนเวลา | `apps/web/components/EditBookingForm.tsx` | `updateBookingAction` | `PATCH /bookings/:id` |
| ยกเลิก | `apps/web/components/CancelButton.tsx` | `cancelBookingAction` | `POST /bookings/:id/cancel` |

## กฎอยู่ที่ไหน

| กฎ | Code | Test |
| --- | --- | --- |
| เวลาทำการ ช่วงเวลา ความยาวสูงสุด | `checkBookingTimes()`, `MAX_BOOKING_MINUTES` ใน `apps/api/src/bookings/rules.ts` | `tests/unit/booking-rules-api.test.ts` |
| กฎเดียวกันตอนจองครั้งเดียว | **เขียนแยก** ใน `POST /bookings` ไม่ได้เรียก `checkBookingTimes()` | `tests/integration/bookings-api.test.ts` |
| สิ่งที่ฟอร์มเสนอและตรวจก่อนส่ง | `DURATIONS`, `MAX_DURATION_MINUTES`, `validateBooking()` ใน `apps/web/lib/booking-rules.ts` | ดูว่ามีใน `tests/unit/` หรือยัง |
| ค่าที่มากับลิงก์ | `withOption()` ใน `apps/web/lib/form-options.ts` เติมค่านอกรายการเป็นตัวเลือกได้ | `tests/unit/web-calendar.test.ts` |
| เวลาทับซ้อน | `overlaps()` ใน `apps/api/src/bookings/overlap.ts` | `tests/unit/overlap.test.ts` |
| เจ้าของและการแก้ไข | `PATCH /bookings/:id` | `tests/integration/booking-changes-api.test.ts` |
| เจ้าของและการยกเลิก | `POST /bookings/:id/cancel` | `tests/integration/bookings-api.test.ts` |
| เช็กอิน | `checkInState()` ใน `apps/api/src/bookings/rules.ts` | `tests/integration/booking-changes-api.test.ts` |
| คืนห้อง | `releaseNoShows()` ใน `apps/api/src/bookings/no-show.ts` | `tests/unit/no-show-job.test.ts` |
| แจ้งคิวรอ | `offerFreedSlot()` ใน `apps/api/src/bookings/waitlist.ts` | `tests/integration/waitlist-notifications-api.test.ts` |
| ประวัติ | `recordAudit()` ใน `apps/api/src/bookings/audit.ts` | `tests/integration/booking-changes-api.test.ts` |
| บันทึกข้อมูล | `apps/api/src/bookings/repository.ts` และ implementation ทั้งสองตัว | `tests/contract/repository-contract.ts` |

## คำถามที่ควรถามทุก Spec

- **จอง:** เว็บกับ API ใช้ค่าเดียวกันไหม ขอบพอดีผ่านหรือไม่
- **แก้ไขหรือเลื่อนเวลา:** ใช้กฎเดียวกับการสร้างไหม ช่วงเดิมที่ว่างลงต้องแจ้งคิวไหม เช็กอินเดิมเป็นอย่างไร
- **ยกเลิก:** ใครทำได้และถึงเมื่อไร ใครได้รับแจ้ง บันทึกประวัติอะไร ถ้าขั้นหลังล้มเหลวจะเหลือสถานะใด
- **ข้อมูลเดิม:** การจองที่มีอยู่ก่อนกฎเปลี่ยนจะเป็นอย่างไร
