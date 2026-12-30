import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Crown, Lock, LogIn, Mail } from 'lucide-react';
import StudentCharacter, { getStoredGender, setStoredGender } from '../components/StudentCharacter';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, signIn, authError, clearError, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [gender, setGender] = useState(() => getStoredGender());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleGenderChange = (next) => {
    setGender(next);
    setStoredGender(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    setStoredGender(gender);
    setSubmitting(true);
    const { error } = await signIn({ email: email.trim(), password });
    setSubmitting(false);
    if (!error) {
      navigate(redirectTo, { replace: true });
    }
  };

  return (
    <div
      className={`flex min-h-screen items-center justify-center px-4 py-10 transition-colors duration-300 ${
        gender === 'female'
          ? 'bg-gradient-to-br from-[#fff5eb] via-[#f8ebe2] to-[#e6f0eb]'
          : 'bg-gradient-to-br from-[#eaf2ff] via-[#dce9ff] to-[#eef4ff]'
      }`}
    >
      <div className="w-full max-w-md rounded-[28px] border border-white/80 bg-white/95 p-7 shadow-[0_20px_50px_rgba(30,64,175,0.12)] sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="mb-1 flex items-center gap-1.5 text-amber-400">
            <Crown className="h-5 w-5 fill-amber-400" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1e4fd6]">Welcome Back</h1>
          <p className="mt-0.5 text-xs text-slate-500">Login to continue your learning journey</p>

          {/* Gender Selector */}
          <div className="mt-4 inline-flex rounded-full border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleGenderChange('male')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                gender === 'male'
                  ? 'bg-[#1e5bf6] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Male
            </button>
            <button
              type="button"
              onClick={() => handleGenderChange('female')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                gender === 'female'
                  ? 'bg-[#e8849a] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Female
            </button>
          </div>

          <div className="my-4">
            <StudentCharacter gender={gender} variant="hero" />
          </div>
        </div>

        {!isConfigured && (
          <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
            Supabase environment variables are not set in <code>frontend/.env</code>.
          </div>
        )}

        {authError && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative flex items-center">
            <span
              className={`absolute left-1.5 flex h-9 w-9 items-center justify-center rounded-full text-white ${
                gender === 'female' ? 'bg-[#89b09c]' : 'bg-[#1e5bf6]'
              }`}
            >
              <Mail className="h-4 w-4" />
            </span>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full rounded-full border border-slate-200 bg-slate-50 py-3 pl-13 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-[#1e5bf6] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="relative flex items-center">
            <span
              className={`absolute left-1.5 flex h-9 w-9 items-center justify-center rounded-full text-white ${
                gender === 'female' ? 'bg-[#89b09c]' : 'bg-[#1e5bf6]'
              }`}
            >
              <Lock className="h-4 w-4" />
            </span>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-full border border-slate-200 bg-slate-50 py-3 pl-13 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-[#1e5bf6] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`mt-2 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:opacity-95 disabled:opacity-50 ${
              gender === 'female' ? 'bg-[#e88966]' : 'bg-[#1e5bf6]'
            }`}
          >
            <LogIn className="h-4 w-4" />
            {submitting ? 'Signing in...' : 'Login →'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Don&apos;t have an account?{' '}
          <Link to="/register" onClick={clearError} className="font-semibold text-[#1e5bf6] hover:underline">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}
