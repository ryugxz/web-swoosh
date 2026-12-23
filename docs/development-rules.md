# สภาพแวดล้อมพัฒนา

ใช้ development ในเครื่อง ติดตั้งด้วย npm ci แล้วรัน npm run db:check และ npm run dev -- --port 5177 --strictPort เปิด /project/ สำหรับตรวจงาน และ /squad สำหรับดูข้อมูลสมมติ

- scripts/dev-db.mjs สร้างฐาน PGlite ที่ .dev-db/ ครั้งแรก จากรายการ migration ที่เลือก ใช้ตารางจำลองสำหรับ Auth กับ Storage ไม่โหลดข้อมูลส่วนตัวหรือ secrets จาก Production
- ฐานทดสอบมี DemoKeeper, DemoMid, DemoStriker และแชมป์จาก migration สองรายการ ไม่มีรายงานเกมเริ่มต้น การเปิดซ้ำไม่ควรเพิ่มแถว
- Vite อ่าน snapshot ผ่านบทบาท anon ที่ /__dev_db/rest/v1/ เฉพาะ players, club_reports, club_lineups และ club_honours เมื่อเปิดเว็บครั้งแรก รีสตาร์ตเซิร์ฟเวอร์หลังแก้ข้อมูลในฐานเพื่อโหลดใหม่ หน้า Honours โหมดทดลองยังใช้ localStorage เดิม
- ล็อก .dev-db.lock.local กันการเปิดพร้อมกัน ถ้าพบล็อกให้ตรวจว่ากระบวนการก่อนหน้าจบแล้วก่อนจัดการล็อก
- ไม่เปิด Auth, Storage, Edge Functions, Cron หรือ Vault จริงในเครื่อง การเข้า Admin ผ่านบัญชีจริงจึงถูกปิดในโหมดนี้ ต้องใช้ Supabase ทดสอบแยกก่อนทดสอบบริการเหล่านี้แบบครบวงจร ห้ามสลับไป Production เพื่อทดสอบ
- หน้าแข่งยังอ่าน FT สาธารณะ ห้ามนำไฟล์ scheduler และ jobs ไปรันในฐานทดสอบ เพราะมี URL ระบบจริง
- ใช้ npm run dev ในการพัฒนาเท่านั้น ผลลัพธ์ npm run build และ npm run preview ใช้ค่าของ production build ได้ จึงไม่ใช้ทดลองเขียนข้อมูล
