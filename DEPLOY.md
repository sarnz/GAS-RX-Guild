# ROX Guild Command Center — คู่มือติดตั้งและใช้งาน

## 1) ติดตั้ง
1. เปิด https://script.google.com → **โปรเจกต์ใหม่** ตั้งชื่อ ROX-GUILD
2. Project Settings → ติ๊ก **Show "appsscript.json" manifest file** แล้ววางเนื้อหา `appsscript.json` ทับ
3. สร้างไฟล์ตามชื่อใน ZIP: ไฟล์ `.gs` ใช้ Script, ไฟล์ `.html` ใช้ HTML (ตั้งชื่อไม่ต้องมีนามสกุล เช่น `Index`, `Admin`, `CSS`, `JS`, `Components`, `Modal`) แล้ววางโค้ดให้ครบทุกไฟล์

## 2) ตั้งค่า Script Properties (Project Settings → Script Properties)
| Key | Value |
|---|---|
| ALLOW_SETUP | TRUE (ใช้ตอนติดตั้ง แล้ว **ลบทิ้ง** หลังเสร็จ) |
| INIT_ADMIN_PASSWORD | รหัสผ่านเริ่มต้นของ admin (ไม่ตั้ง = สุ่ม ดูใน Logs) |
| DISCORD_WEBHOOK | URL Webhook (ถ้าใช้ Discord) |
| SPREADSHEET_ID | ไม่ต้องตั้ง — `initDatabase` สร้าง Spreadsheet และเก็บให้เอง (หรือใส่ ID ของชีตที่มีอยู่) |

## 3) สร้างฐานข้อมูล
1. เลือกฟังก์ชัน `initDatabase` → Run (อนุญาตสิทธิ์ครั้งแรก) → ดู URL ชีตและรหัส admin ใน Execution log
2. (ทางเลือก) รัน `seedDemoData` เพื่อสร้างกิลด์ NIGHT RAID: สมาชิก 32 คน, GVG 6 Party, KVM 4 Party, PIN ทดสอบ **1234**
3. ลบ Property `ALLOW_SETUP` ออก

## 4) Deploy Web App
Deploy → New deployment → Web app → Execute as: **Me** / Who has access: **Anyone** → Deploy → คัดลอก URL
- หน้าสมาชิก: `…/exec`  — หน้า Admin: `…/exec?page=admin`
- แก้โค้ดแล้วต้อง Deploy → Manage deployments → Edit → New version

## 5) Discord Webhook
Discord → Server Settings → Integrations → Webhooks → New Webhook → Copy URL → ใส่ใน `DISCORD_WEBHOOK` → เปิด/ปิดได้ที่ Admin → ตั้งค่า (ระบบกันแจ้งเตือนซ้ำ 10 นาที และถ้าส่งไม่สำเร็จจะไม่กระทบการบันทึก)

## 6) Time-driven Trigger (Reset อัตโนมัติ)
ตั้ง `ALLOW_SETUP=TRUE` → รัน `installResetTrigger` (ค่าเริ่มต้นตี 4) → เปิด "Reset อัตโนมัติ" ใน Admin → ตั้งค่า → ลบ `ALLOW_SETUP`
ระบบจะ Reset กิจกรรม OPEN ของประเภทเริ่มต้นที่วันที่ผ่านไปแล้ว (เก็บประวัติใน Logs) ลบ Trigger ด้วย `removeResetTriggers`

## 7) คู่มือสมาชิก
กดชื่อตัวเอง → เลือก เข้าร่วม/แจ้งลา → (ถ้าลา เลือกเหตุผลหรือกรอกเอง) → ใส่ PIN 4 หลัก → ยืนยัน ใช้ปุ่ม GVG/KVM สลับกิจกรรม ค้นหา/กรองได้ที่แถบด้านบน PIN ผิด 5 ครั้งถูกล็อก 15 นาที

## 8) คู่มือ Admin
- **สมาชิก**: เพิ่ม/แก้ไข/เปิด-ปิด/ลบ (ลบและ Import เฉพาะ LEADER), Import/Export CSV, ตั้ง/รีเซ็ต PIN
- **จัดปาร์ตี้**: ลากชื่อข้าม Party หรือแตะชื่อเพื่อเลือกปลายทาง (มือถือ), สร้าง/แก้/ลบ Party, กำหนดหัวหน้า, Party สำรอง
- **เช็กชื่อ**: เปลี่ยนสถานะแทนสมาชิก กรองคนลา/ยังไม่ตอบ Export CSV
- **กิจกรรม**: สร้างกิจกรรม GVG/KVM/EVENT, ดูย้อนหลัง, Reset Attendance (ไม่ลบประวัติ)
- **Logs / ตั้งค่า**: ดูทุกการเปลี่ยนแปลง, ตั้งค่ากิลด์, เปลี่ยนรหัสผ่าน, เพิ่ม Admin

## 9) แก้ปัญหาเบื้องต้น
| อาการ | วิธีแก้ |
|---|---|
| "ยังไม่ได้ตั้งค่า SPREADSHEET_ID" | รัน `initDatabase` (ต้องมี ALLOW_SETUP=TRUE) |
| หน้าเว็บไม่อัปเดตหลังแก้โค้ด | Deploy เวอร์ชันใหม่ |
| Discord ไม่ส่ง | เช็ก URL ต้องขึ้นต้น `https://discord.com/api/webhooks/` และเปิด ENABLE_DISCORD |
| ลืมรหัส admin | เพิ่มชีต Admins แถวใหม่ไม่ได้ผล (ต้อง Hash) — ลบแถวใน Admins ให้ว่าง แล้วรัน `initDatabase` ใหม่ (ใช้ INIT_ADMIN_PASSWORD) |
| โลโก้ไม่ขึ้น | ต้องเป็น URL `https://` ที่เปิดดูได้สาธารณะ |
| Quota/ช้า | ข้อมูลอ่านแบบ Batch และ Settings แคช 5 นาที; กิลด์ขนาดใหญ่มากควรลดจำนวน Logs เก่า |

## หมายเหตุด้านความปลอดภัยและการออกแบบ
- ทุก Service ลงท้าย `_` เพื่อไม่ให้ `google.script.run` เรียกตรง; ทางเข้าเดียวคือ `api()` ที่ตรวจ Session/สิทธิ์ฝั่ง Backend
- PIN/Password เก็บแบบ Salt+Pepper+SHA-256 ซ้ำหลายรอบ ไม่ส่งไป Client; Session เป็น Token สุ่มใน CacheService (6 ชม.)
- Sheet `Parties` มีคอลัมน์เพิ่ม `IsReserve` สำหรับ Party สำรอง; Webhook อยู่ใน Script Properties ไม่อยู่ใน Sheet Settings
- เนื่องจาก Web App รัน "Execute as me" และเปิดให้ทุกคน ผู้ที่มีลิงก์หน้าสมาชิกเปลี่ยนสถานะได้เมื่อมี PIN ถูกต้อง — แนะนำให้เปิด PIN ไว้เสมอ
