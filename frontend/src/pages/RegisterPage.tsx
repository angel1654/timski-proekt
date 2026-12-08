import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trophy, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../api/client';
import { InlineAlert } from '../components/CartoonFeedback';

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const user = await register({
        username: username.trim(),
        email: email.trim(),
        password,
      });
      toast.success(`Account created! Let's go, ${user.username}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Registration failed.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center py-8 sm:py-14">
      <div className="comic-card overflow-hidden">
        <div className="border-b-[3px] border-slate-900 bg-[#34D399] px-6 py-5">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-white px-3 py-0.5 text-xs font-extrabold">
            <Trophy className="h-3.5 w-3.5 stroke-[2.5] text-[#16A34A]" />
            Free Organizer Account
          </div>
          <h1 className="font-display text-3xl font-bold text-slate-900">Join TourneyPop!</h1>
          <p className="mt-1 text-sm font-bold text-slate-900/85">
            Create teams, host leagues, generate Round-Robin fixtures, and score live.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {errorMsg && <InlineAlert message={errorMsg} />}

          <div>
            <label htmlFor="reg-username" className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Username
            </label>
            <input
              id="reg-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. coach_maya"
              className="comic-input w-full px-4 py-3 text-sm font-bold text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maya@example.com"
              className="comic-input w-full px-4 py-3 text-sm font-bold text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Password <span className="text-xs font-bold text-slate-500">(min 6 characters)</span>
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="comic-input w-full px-4 py-3 text-sm font-bold text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="comic-btn mt-2 flex w-full items-center justify-center gap-2 bg-[#FFD43B] px-5 py-3.5 text-base text-slate-900"
          >
            <UserPlus className="h-5 w-5 stroke-[2.5]" />
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>

          <p className="pt-2 text-center text-sm font-bold text-slate-600">
            Already have a game pass?{' '}
            <Link
              to="/login"
              className="font-extrabold text-[#0284C7] underline decoration-2 underline-offset-2 hover:text-[#0369A1]"
            >
              Sign in here
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
