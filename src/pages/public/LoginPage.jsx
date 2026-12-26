import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROUTES } from '../../constants';
import PageHeader from '../../components/ui/PageHeader';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await login(email, password);
      navigate(ROUTES.ADMIN, { replace: true });
    } catch (error) {
      setErrorMsg(error.status === 429 ? 'ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่' :
        'เข้าสู่ระบบไม่ได้ กรุณาตรวจสอบอีเมลและรหัสผ่าน บริการนี้เปิดให้ผู้ดูแลสโมสรเท่านั้น');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-swoosh-black pt-24 pb-12">
      <PageHeader title="Admin Login" subtitle="Swoosh FC · Club management" />

      <div className="max-w-md mx-auto px-4 mt-8">
        <form onSubmit={handleSubmit} className="bg-white/5 p-8 border border-white/10 flex flex-col gap-6">
          {errorMsg && (
            <div role="alert" className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label className="text-white/70 text-xs tracking-widest uppercase">Email</label>
            <input
              type="email"
              value={email}
              disabled={isSubmitting} autoComplete="email" aria-label="Email" onChange={(e) => { setEmail(e.target.value); }}
              className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-white/70 text-xs tracking-widest uppercase">Password</label>
            <input
              type="password" aria-label="Password" autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors"
              required
            />
          </div>

          <div className="flex justify-end items-center text-xs">

            <Link to={ROUTES.FORGOT_PASSWORD} className="text-swoosh-gold hover:underline">
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="h-14 items-center bg-swoosh-gold text-black font-bold uppercase tracking-widest py-4 hover:bg-white transition-colors flex justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? <LoadingSpinner size="small" message="Signing in…" /> : 'Login'}
          </button>

          <div className="text-center text-xs text-white/50 mt-4">
            สนใจเสื้อทีม? <a href="https://www.facebook.com/profile.php?id=61557700601275" target="_blank" rel="noopener noreferrer" className="text-swoosh-gold underline underline-offset-2">ติดต่อแฟนเพจ</a>
          </div>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;
