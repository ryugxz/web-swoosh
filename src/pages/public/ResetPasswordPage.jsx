import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROUTES } from '../../constants';
import PageHeader from '../../components/ui/PageHeader';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const { resetPassword } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) return setErrorMsg('Passwords do not match.');
    setIsSubmitting(true); setErrorMsg(''); setMessage('');
    try {
      await resetPassword(password);
      setMessage('Your password has been updated. You can now sign in.');
      window.setTimeout(() => navigate(ROUTES.LOGIN), 1500);
    } catch (error) { setErrorMsg(error.message || 'Password reset failed.'); } finally { setIsSubmitting(false); }
  };

  return <div className="min-h-screen bg-swoosh-black pt-24 pb-12">
    <PageHeader title="Choose a Password" subtitle="Set a new password for your account" />
    <div className="max-w-md mx-auto px-4 mt-8"><form onSubmit={handleSubmit} className="bg-white/5 p-8 border border-white/10 flex flex-col gap-6">
      {errorMsg && <div className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 text-sm">{errorMsg}</div>}
      {message && <div className="bg-green-500/20 border border-green-500/50 text-green-200 px-4 py-3 text-sm">{message}</div>}
      <div className="flex flex-col gap-2"><label className="text-white/70 text-xs tracking-widest uppercase">New Password</label><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors" required /></div>
      <div className="flex flex-col gap-2"><label className="text-white/70 text-xs tracking-widest uppercase">Confirm Password</label><input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors" required /></div>
      <button type="submit" disabled={isSubmitting} className="bg-swoosh-gold text-black font-bold uppercase tracking-widest py-4 hover:bg-white transition-colors flex justify-center disabled:opacity-50 disabled:cursor-not-allowed">{isSubmitting ? <LoadingSpinner size="small" color="border-black" /> : 'Update Password'}</button>
      <div className="text-center text-xs text-white/50 mt-4"><Link to={ROUTES.LOGIN} className="text-swoosh-gold hover:underline">Back to Login</Link></div>
    </form></div>
  </div>;
}

export default ResetPasswordPage;
