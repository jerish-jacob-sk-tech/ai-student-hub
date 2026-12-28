import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  KeyRound,
  LogOut,
  Moon,
  Save,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchUserPreferences, updateUserPreferences } from '../lib/api';
import { supabase } from '../lib/supabase';

const PREF_ITEMS = [
  { key: 'notify_assignments', label: 'Assignment deadlines' },
  { key: 'notify_exams', label: 'Exam reminders' },
  { key: 'notify_study', label: 'Study session reminders' },
  { key: 'notify_community', label: 'Community comments & replies' },
];

export default function SettingsView() {
  const { user, session, profile, saveProfile, signOut } = useAuth();
  const accessToken = session?.access_token;

  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [college, setCollege] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const [prefs, setPrefs] = useState({});
  const [theme, setTheme] = useState(() => localStorage.getItem('ash_theme') || 'dark');

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setFullName(profile?.full_name || user?.user_metadata?.full_name || '');
    setDepartment(profile?.department || user?.user_metadata?.department || '');
    setCollege(profile?.college || user?.user_metadata?.college || '');
    setAvatarUrl(profile?.avatar_url || '');
  }, [profile, user]);

  const loadPrefs = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await fetchUserPreferences(accessToken);
      setPrefs(data || {});
    } catch {
      // Keep default toggles if preferences table is not yet migrated
    }
  }, [accessToken]);

  useEffect(() => {
    loadPrefs();
  }, [loadPrefs]);

  useEffect(() => {
    localStorage.setItem('ash_theme', theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      await saveProfile({
        full_name: fullName.trim(),
        department: department.trim(),
        college: college.trim(),
        avatar_url: avatarUrl.trim(),
      });
      setSuccessMsg('Profile settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !supabase || !user) return;
    e.target.value = '';
    setUploadingAvatar(true);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        throw new Error('Only PNG, JPEG, or WebP images are allowed.');
      }
      if (file.size > 2 * 1024 * 1024) {
        throw new Error('Avatar image must be 2 MB or smaller.');
      }
      const ext = file.name.split('.').pop() || 'png';
      const path = `${user.id}/avatar.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
      const url = `${pub.publicUrl}?t=${Date.now()}`;
      setAvatarUrl(url);
      await saveProfile({ avatar_url: url });
      setSuccessMsg('Profile picture updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Avatar upload failed.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');
    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!supabase) return;
    setPwSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg('Password updated successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleTogglePref = async (key) => {
    setSuccessMsg('');
    setErrorMsg('');
    const nextVal = !prefs[key];
    setPrefs((p) => ({ ...p, [key]: nextVal }));
    try {
      await updateUserPreferences(accessToken, { [key]: nextVal });
      setSuccessMsg('Notification preference saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update preference.');
      setPrefs((p) => ({ ...p, [key]: !nextVal }));
    }
  };

  return (
    <div className="space-y-6">
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Settings */}
        <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">Profile Settings</h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-indigo-500/30 bg-indigo-500/15 text-sm font-bold text-indigo-300">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                (fullName || user?.email || 'ST').slice(0, 2).toUpperCase()
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5" />
              {uploadingAvatar ? 'Uploading...' : 'Upload Photo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                disabled={uploadingAvatar}
                onChange={handleAvatarUpload}
              />
            </label>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3">
            <input type="text" placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="text" placeholder="Department" value={department} onChange={(e) => setDepartment(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
              <input type="text" placeholder="College" value={college} onChange={(e) => setCollege(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            </div>
            <button type="submit" disabled={profileSaving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50">
              <Save className="h-3.5 w-3.5" /> {profileSaving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        {/* Account & Password Settings */}
        <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">Account &amp; Security</h2>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs">
            <span className="block text-slate-500">Account Email</span>
            <span className="text-slate-200">{user?.email}</span>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-3">
            <input type="password" placeholder="New password (min 6 chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <input type="password" placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="submit" disabled={pwSaving} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50">
                {pwSaving ? 'Updating...' : 'Change Password'}
              </button>
              <button type="button" onClick={signOut} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20">
                <LogOut className="h-3.5 w-3.5" /> Logout
              </button>
            </div>
          </form>
        </section>

        {/* Notification Settings */}
        <section className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">Notification Settings</h2>
          </div>
          <div className="space-y-2">
            {PREF_ITEMS.map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key] ?? true)}
                  onChange={() => handleTogglePref(item.key)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Appearance Settings */}
        <section className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2">
            {theme === 'dark' ? <Moon className="h-5 w-5 text-indigo-400" /> : <Sun className="h-5 w-5 text-amber-400" />}
            <h2 className="text-base font-semibold text-white">Appearance</h2>
          </div>
          <p className="text-xs text-slate-400">Choose your preferred dashboard theme.</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium ${
                theme === 'dark'
                  ? 'border-indigo-500/50 bg-indigo-600/20 text-indigo-300'
                  : 'border-slate-700 bg-slate-950 text-slate-400'
              }`}
            >
              <Moon className="h-4 w-4" /> Dark Theme
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium ${
                theme === 'light'
                  ? 'border-indigo-500/50 bg-indigo-600/20 text-indigo-300'
                  : 'border-slate-700 bg-slate-950 text-slate-400'
              }`}
            >
              <Sun className="h-4 w-4" /> Light Theme
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
