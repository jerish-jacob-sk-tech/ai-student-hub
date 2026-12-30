import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, BookOpen, CheckCircle2, UserPlus } from 'lucide-react';
import StudentCharacter, { getStoredGender, setStoredGender } from '../components/StudentCharacter';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { user, signUp, authError, clearError, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [gender, setGender] = useState(() => getStoredGender());
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [college, setCollege] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState('');

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    setConfirmationMessage('');
    setSubmitting(true);

    setStoredGender(gender);
    const result = await signUp({
      email: email.trim(),
      password,
      fullName: fullName.trim(),
      department: department.trim(),
      college: college.trim(),
    });

    setSubmitting(false);

    if (!result.error) {
      if (result.needsEmailConfirmation) {
        setConfirmationMessage('Account created! Please check your email to confirm your address before signing in.');
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-xl">
        <div className="mb-4 flex flex-col items-center gap-2 text-center">
          <div className="inline-flex rounded-full border border-slate-700 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => { setGender('male'); setStoredGender('male'); }}
              className={`rounded-full px-3.5 py-1 text-xs font-medium ${gender === 'male' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
            >
              Male
            </button>
            <button
              type="button"
              onClick={() => { setGender('female'); setStoredGender('female'); }}
              className={`rounded-full px-3.5 py-1 text-xs font-medium ${gender === 'female' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
            >
              Female
            </button>
          </div>
          <StudentCharacter gender={gender} variant="banner" />
          <h1 className="text-xl font-bold text-white">Student Registration</h1>
          <p className="text-xs text-slate-400">Create your AI Student Hub account</p>
        </div>

        {!isConfigured && (
          <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            Supabase environment variables are not set in <code>frontend/.env</code>.
          </div>
        )}

        {authError && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        {confirmationMessage && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{confirmationMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-fullname" className="mb-1.5 block text-xs font-medium text-slate-300">
              Full Name
            </label>
            <input
              id="reg-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-slate-300">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@college.edu"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-dept" className="mb-1.5 block text-xs font-medium text-slate-300">
                Department
              </label>
              <input
                id="reg-dept"
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Computer Science"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-college" className="mb-1.5 block text-xs font-medium text-slate-300">
                College
              </label>
              <input
                id="reg-college"
                type="text"
                required
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="ABC Institute"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-slate-300">
              Password (min 6 characters)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Already registered?{' '}
          <Link to="/login" onClick={clearError} className="font-medium text-indigo-400 hover:text-indigo-300">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
