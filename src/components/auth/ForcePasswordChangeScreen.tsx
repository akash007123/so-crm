import React, { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';
import { CRM_BTN_PRIMARY, CRM_BTN_SECONDARY, CRM_INPUT, CRM_LABEL } from '../ui/CrmDesignSystem';

export function ForcePasswordChangeScreen() {
  const { user, completePasswordChange, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const checks = useMemo(() => {
    const hasLength = newPassword.length >= 8;
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasLower = /[a-z]/.test(newPassword);
    const hasDigit = /\d/.test(newPassword);
    const notSameAsCurrent = !currentPassword || !newPassword || newPassword !== currentPassword;
    const matchesConfirm = Boolean(newPassword) && newPassword === confirmPassword;
    return {
      hasLength,
      hasUpper,
      hasLower,
      hasDigit,
      notSameAsCurrent,
      matchesConfirm,
      ready: hasLength && hasUpper && hasLower && hasDigit && notSameAsCurrent && matchesConfirm,
    };
  }, [currentPassword, newPassword, confirmPassword]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!checks.ready) {
      setErrorMsg('Please meet all password requirements before continuing.');
      return;
    }
    setSubmitting(true);
    try {
      await completePasswordChange(currentPassword, newPassword);
      toast.success('Password updated. Welcome to Sosapient CRM.');
    } catch (err: any) {
      const msg = err?.message || 'Unable to update password.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#172033] dark:text-slate-100 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 pt-6 pb-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <BrandLogo size="sm" subtitle="Security Checkpoint" />
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#635BDB] dark:text-[#A5B4FC]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>First Login Security Setup</span>
            </div>
            <h1 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Change Your Temporary Password
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Hi <span className="font-semibold text-slate-700 dark:text-slate-200">{user?.first_name}</span>, for your security you must set a private password before accessing{' '}
              <span className="font-medium">{user?.role}</span> workspace tools ({user?.email}).
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="force-pw-current" className={CRM_LABEL}>
                Temporary / Current Password *
              </label>
              <div className="relative">
                <input
                  id="force-pw-current"
                  type={showCurrent ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter temporary password from welcome email"
                  className={`${CRM_INPUT} pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="force-pw-new" className={CRM_LABEL}>
                New Private Password *
              </label>
              <div className="relative">
                <input
                  id="force-pw-new"
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Create a strong private password"
                  className={`${CRM_INPUT} pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="force-pw-confirm" className={CRM_LABEL}>
                Confirm New Password *
              </label>
              <input
                id="force-pw-confirm"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className={CRM_INPUT}
              />
            </div>

            <div className="pt-1 space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {[
                { ok: checks.hasLength, label: 'At least 8 characters long' },
                { ok: checks.hasUpper && checks.hasLower, label: 'Uppercase and lowercase letters' },
                { ok: checks.hasDigit, label: 'At least one numeric digit (0-9)' },
                { ok: checks.notSameAsCurrent, label: 'Different from your temporary password' },
                { ok: checks.matchesConfirm, label: 'Confirmation matches new password' },
              ].map((rule) => (
                <div key={rule.label} className="flex items-center gap-2">
                  <span
                    className={`h-4 w-4 rounded-full inline-flex items-center justify-center shrink-0 ${
                      rule.ok
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Check className="h-2.5 w-2.5" />
                  </span>
                  <span className={rule.ok ? 'text-slate-700 dark:text-slate-200' : ''}>{rule.label}</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <button type="button" onClick={() => logout()} className={CRM_BTN_SECONDARY}>
                Cancel &amp; Sign Out
              </button>
              <button type="submit" disabled={submitting || !checks.ready} className={CRM_BTN_PRIMARY}>
                <KeyRound className="h-3.5 w-3.5" />
                <span>{submitting ? 'Updating...' : 'Update & Continue'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
