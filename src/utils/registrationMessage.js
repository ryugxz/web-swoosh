export function registrationMessage(code, email) {
  if (code === 'email_address_invalid') {
    const domain = email.trim().split('@').pop();
    return `ระบบไม่รับอีเมลที่ลงท้ายด้วย @${domain} กรุณาตรวจสอบการสะกดหรือใช้อีเมลอื่นที่รับลิงก์ยืนยันได้`;
  }
  const messages = {
    email_address_not_authorized: 'ระบบส่งอีเมลยังจำกัดผู้รับ กรุณาแจ้งผู้ดูแลสโมสรให้ตรวจสอบการตั้งค่า SMTP',
    email_exists: 'อีเมลนี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบหรือใช้เมนูลืมรหัสผ่าน',
    user_already_exists: 'บัญชีนี้มีอยู่แล้ว กรุณาเข้าสู่ระบบหรือใช้เมนูลืมรหัสผ่าน',
    weak_password: 'กรุณาใช้รหัสผ่านที่ยาวขึ้นและคาดเดายากขึ้น',
    over_email_send_rate_limit: 'ส่งอีเมลถึงขีดจำกัดแล้ว กรุณารอสักครู่ก่อนลองใหม่',
    over_request_rate_limit: 'มีคำขอมากเกินไป กรุณารอสักครู่ก่อนลองใหม่',
    signup_disabled: 'ระบบปิดรับสมัครชั่วคราว กรุณาติดต่อผู้ดูแลสโมสร',
  };
  return messages[code] || 'สมัครสมาชิกไม่สำเร็จ กรุณาลองใหม่ หากยังพบปัญหาให้ติดต่อผู้ดูแลสโมสร';
}
