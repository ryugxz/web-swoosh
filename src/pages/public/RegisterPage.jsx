import VerifyEmail from '../../components/ui/VerifyEmail';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROUTES } from '../../constants';
import PageHeader from '../../components/ui/PageHeader';
import { registrationMessage } from '../../utils/registrationMessage';

function focusError(node) { node?.focus(); }

function RegisterPage() {
  const [formData, setFormData] = useState({
    username: '',
    displayName: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const validateForm = () => {
    if (!formData.username.trim() || !formData.displayName.trim()) return 'Enter a username and display name.';
    if (formData.password.length < 6) {
      return 'Password must be at least 6 characters.';
    }
    if (formData.password !== formData.confirmPassword) {
      return 'Passwords do not match.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      return 'Invalid email format.';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    const validationError = validateForm();
    if (validationError) {
      setErrorMsg(validationError);
      setIsSubmitting(false);
      return;
    }

    try {
      const result = await register(formData.email, formData.password, {
        username: formData.username,
        displayName: formData.displayName
      });
      if (result.requiresEmailVerification) {
        setSuccessMsg(formData.email.trim());
      } else {
        navigate(ROUTES.HOME);
      }
    } catch (error) {
      setErrorMsg(registrationMessage(error.code, formData.email));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successMsg) return (
    <section className="max-w-md mx-auto px-5 py-24 min-h-[70vh]">
      <VerifyEmail email={successMsg} initialWait={60} />
      <Link className="fc-action mt-6" to={ROUTES.LOGIN}>Sign in →</Link>
    </section>
  );

  return (
    <div className="min-h-screen bg-swoosh-black pt-24 pb-12">
      <PageHeader title="Join Us" subtitle="Create your Swoosh account" />

      <div className="max-w-md mx-auto px-4 mt-8">
        <form onSubmit={handleSubmit} className="bg-white/5 p-8 border border-white/10 flex flex-col gap-6">
          {errorMsg && (
            <div role="alert" tabIndex={-1} ref={focusError} className="bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}


          <div className="flex flex-col gap-2">
            <label className="text-white/70 text-xs tracking-widest uppercase">Username</label>
            <input
              type="text"
              name="username" autoComplete="username"
              value={formData.username}
              onChange={handleChange}
              className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-white/70 text-xs tracking-widest uppercase">Display Name</label>
            <input
              type="text"
              name="displayName"
              value={formData.displayName}
              onChange={handleChange}
              className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="signup-email" className="text-white/70 text-xs tracking-widest uppercase">Email</label>
            <p className="text-xs text-white/60" id="email-note">Use an inbox you can access to confirm your membership.</p>
            <input
              type="email"
              id="signup-email" name="email" autoComplete="email" aria-describedby="email-note"
              value={formData.email}
              onChange={handleChange}
              className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-white/70 text-xs tracking-widest uppercase">Password</label>
            <input
              type="password" autoComplete="new-password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-white/70 text-xs tracking-widest uppercase">Confirm Password</label>
            <input
              type="password" autoComplete="new-password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              className="bg-transparent border border-white/20 p-3 text-white focus:border-swoosh-gold outline-none transition-colors"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-swoosh-gold text-black font-bold uppercase tracking-widest py-4 hover:bg-white transition-colors flex justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Registering…' : 'Register'}
          </button>

          <div className="text-center text-xs text-white/50 mt-4">
            Already have an account? <Link to={ROUTES.LOGIN} className="text-swoosh-gold hover:underline">Login</Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default RegisterPage;
