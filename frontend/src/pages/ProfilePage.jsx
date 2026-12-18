import { useState } from 'react';
import { Home, Lock, MapPin, Shield, User, Users } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractErrorMessage, profileAPI } from '../services/api';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    household_size: user?.household_size || 3,
    home_size_sqft: user?.home_size_sqft || 1400,
    location: user?.location || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [savingPw, setSavingPw] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await profileAPI.updateProfile({
        ...profileForm,
        household_size: Number(profileForm.household_size),
        home_size_sqft: Number(profileForm.home_size_sqft),
      });
      setUser(res.data);
      showToast('Profile details updated.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update profile.'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      await profileAPI.changePassword(pwForm);
      setPwForm({ current_password: '', new_password: '' });
      showToast('Password updated securely.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Password change failed.'), 'error');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Household & Profile Form */}
      <div className="saas-card p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Account & Household Profile
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Used by WattWise AI to benchmark your household energy efficiency
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Email Address
            </label>
            <input type="email" disabled value={user?.email || ''} className="saas-input opacity-65" />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Full Name
            </label>
            <input
              type="text"
              required
              value={profileForm.full_name}
              onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
              className="saas-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-emerald-500" />
                Household Members
              </label>
              <input
                type="number"
                min="1"
                max="20"
                required
                value={profileForm.household_size}
                onChange={(e) => setProfileForm({ ...profileForm, household_size: e.target.value })}
                className="saas-input"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Home className="h-3.5 w-3.5 text-cyan-400" />
                Home Size (sq ft)
              </label>
              <input
                type="number"
                min="100"
                required
                value={profileForm.home_size_sqft}
                onChange={(e) => setProfileForm({ ...profileForm, home_size_sqft: e.target.value })}
                className="saas-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-amber-400" />
              City / Region
            </label>
            <input
              type="text"
              placeholder="e.g. Austin, TX"
              value={profileForm.location}
              onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
              className="saas-input"
            />
          </div>

          <button type="submit" disabled={savingProfile} className="saas-btn-primary">
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      {/* Security / Password Change */}
      <div className="saas-card p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Security & Password
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Passwords are encrypted with bcrypt before storage
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <Lock className="h-3.5 w-3.5" />
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwForm.current_password}
              onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              className="saas-input"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              New Password (min 6 chars)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              className="saas-input"
            />
          </div>

          <button type="submit" disabled={savingPw} className="saas-btn-secondary">
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
