import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../api/client';
import { InlineAlert } from '../components/CartoonFeedback';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const user = await login({ username: username.trim(), password });
      toast.success(`Welcome back, ${user.username}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Invalid credentials.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center py-8 sm:py-14">
      <div className="comic-card overflow-hidden">
        <div className="border-b-[3px] border-slate-900 bg-[#FFD43B] px-6 py-5">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-white px-3 py-0.5 text-xs font-extrabold">
            <Sparkles className="h-3.5 w-3.5 stroke-[2.5] text-[#FF8C1A]" />
            Game Pass
          </div>
          <h1 className="font-display text-3xl font-bold text-slate-900">Welcome Back!</h1>
          <p className="mt-1 text-sm font-bold text-slate-800">
            Log in with your username or email to manage leagues & live matches.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {errorMsg && <InlineAlert message={errorMsg} />}

          <div>
            <label htmlFor="login-username" className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Username or Email
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. captain_alex or alex@example.com"
              className="comic-input w-full px-4 py-3 text-sm font-bold text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="comic-input w-full px-4 py-3 text-sm font-bold text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="comic-btn mt-2 flex w-full items-center justify-center gap-2 bg-[#22C55E] px-5 py-3.5 text-base text-slate-900"
          >
            <LogIn className="h-5 w-5 stroke-[2.5]" />
            {submitting ? 'Signing in...' : 'Jump In!'}
          </button>

          <p className="pt-2 text-center text-sm font-bold text-slate-600">
            New to TourneyPop?{' '}
            <Link
              to="/register"
              className="font-extrabold text-[#A855F7] underline decoration-2 underline-offset-2 hover:text-[#7E22CE]"
            >
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
