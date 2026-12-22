import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';

export default function VerifyEmail({ email, initialWait = 0 }) {
  const { resendVerificationEmail } = useAuth();
  const [wait, setWait] = useState(initialWait);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function resend() {
    if (wait || sending) return;
    setSending(true);
    setMessage('');
    try {
      await resendVerificationEmail(email);
      setMessage('ส่งคำขอแล้ว กรุณาเปิดลิงก์ในอีเมลฉบับล่าสุด');
      setWait(60);
    } catch (error) {
      if (error.status === 429) setWait(60);
      setMessage(error.status === 429 ? 'ส่งคำขอบ่อยเกินไป กรุณารอก่อนลองใหม่' : 'ส่งลิงก์ไม่ได้ กรุณาลองใหม่หรือติดต่อผู้ดูแลสโมสร');
    } finally {
      setSending(false);
    }
  }
  return <div className="border border-swoosh-gold/40 bg-swoosh-gold/10 p-5 text-sm leading-6 break-words">
    <div role="status">
      <strong className="text-swoosh-gold">ยืนยันอีเมลก่อนเข้าสู่ระบบ</strong>
      <p>เปิดลิงก์ยืนยันที่ส่งไปยัง {email} หากไม่พบ ให้ตรวจโฟลเดอร์สแปม</p>
      {message && <p className="mt-2">{message}</p>}
    </div>
    <button className="mt-3 text-swoosh-gold underline disabled:opacity-60" type="button"
      disabled={sending || wait > 0} onClick={resend}>
      {sending ? 'กำลังส่ง…' : 'ส่งลิงก์ยืนยันอีกครั้ง'}{wait > 0 && ' (' + wait + 's)'}
    </button>
  </div>;
}
