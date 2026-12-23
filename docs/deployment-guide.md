# ขั้นตอนส่งงาน

1. ตรวจ git status -sb ให้ตรงกับ development ตรวจไฟล์และ diff แยกการเปลี่ยนแปลงที่ไม่เกี่ยวข้องออก
2. ตรวจตาม testing-checklist.md รวม npm run db:check, npm run lint, npm run build และ node --test scripts/*.test.mjs ยืนยันว่า dist ไม่มีหน้า Project Office หรือไฟล์ทดสอบ
3. รอ Ryu อนุมัติการส่งงานก่อน commit หรือ push ข้อความ commit ขึ้นต้นด้วย update ตามด้วยสิ่งที่แก้
4. ตรวจปลายทางและ environment ของ Vercel ก่อน push เพราะ Git integration อาจสร้าง deployment การรวมเข้า main และ migration จริงต้องอยู่ในขอบเขตที่อนุมัติ เก็บเลข commit และ deployment ก่อนหน้า
5. ตรวจสถานะ Vercel และ commit ที่ใช้งานจริง เปิดหน้าสาธารณะและตรวจสิทธิ์ Admin โดยไม่เขียนข้อมูลทดลองในระบบจริง
6. หากมีปัญหา ระงับการปล่อยงานถัดไป สรุปผลกระทบ ขออนุมัติคืน deployment ก่อนหน้า ตรวจความเข้ากันได้ของ schema แยกต่างหาก การคืนเว็บไม่ได้คืนฐานข้อมูล
