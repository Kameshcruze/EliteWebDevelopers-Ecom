import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import type { AdminRole } from '../../types';

export function AdminUsersSecurityPage() {
  const {
    adminUser,
    adminAccounts,
    auditLog,
    refreshAdminAccounts,
    createAdminAccount,
    setAdminRole,
    setAdminActive,
    resetAdminPassword,
    changeMyAdminPassword,
    changeEditorPassword,
    revertAuditEntry,
  } = useStore();

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newLoginId, setNewLoginId] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('staff');
  const [newTempPassword, setNewTempPassword] = useState('');
  const [teamFeedback, setTeamFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [creating, setCreating] = useState(false);

  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const [myOldPw, setMyOldPw] = useState('');
  const [myNewPw, setMyNewPw] = useState('');
  const [myConfirmPw, setMyConfirmPw] = useState('');
  const [myPwFeedback, setMyPwFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwFeedback, setPwFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [auditFeedback, setAuditFeedback] = useState<string | null>(null);

  useEffect(() => {
    void refreshAdminAccounts();
  }, [refreshAdminAccounts]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamFeedback(null);
    if (newLoginId.trim().length < 3) {
      setTeamFeedback({ ok: false, msg: 'Login ID must be at least 3 characters.' });
      return;
    }
    if (newTempPassword.trim().length < 8) {
      setTeamFeedback({ ok: false, msg: 'Temporary password must be at least 8 characters.' });
      return;
    }
    setCreating(true);
    try {
      const res = await createAdminAccount(newLoginId, newName, newRole, newTempPassword);
      if (!res.ok) {
        setTeamFeedback({ ok: false, msg: res.error || 'Could not create account.' });
        return;
      }
      setNewName('');
      setNewLoginId('');
      setNewRole('staff');
      setNewTempPassword('');
      setShowCreate(false);
      setTeamFeedback({ ok: true, msg: 'Admin account created.' });
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (adminId: string, role: AdminRole) => {
    setTeamFeedback(null);
    const res = await setAdminRole(adminId, role);
    if (!res.ok) {
      setTeamFeedback({ ok: false, msg: res.error || 'Could not update role.' });
      return;
    }
    setTeamFeedback({ ok: true, msg: 'Account role updated.' });
  };

  const handleToggleActive = async (adminId: string, nextActive: boolean) => {
    setTeamFeedback(null);
    const res = await setAdminActive(adminId, nextActive);
    if (!res.ok) {
      setTeamFeedback({ ok: false, msg: res.error || 'Could not update account status.' });
      return;
    }
    setTeamFeedback({
      ok: true,
      msg: nextActive ? 'Account reactivated.' : 'Account deactivated and active sessions revoked.',
    });
  };

  const handleResetPassword = async (e: React.FormEvent, adminId: string) => {
    e.preventDefault();
    setTeamFeedback(null);
    if (resetPasswordInput.trim().length < 8) {
      setTeamFeedback({ ok: false, msg: 'New password must be at least 8 characters.' });
      return;
    }
    setResetSubmitting(true);
    try {
      const res = await resetAdminPassword(adminId, resetPasswordInput);
      if (!res.ok) {
        setTeamFeedback({ ok: false, msg: res.error || 'Could not reset password.' });
        return;
      }
      setResetPasswordInput('');
      setResetTargetId(null);
      setTeamFeedback({
        ok: true,
        msg: 'Password reset and existing sessions for that account have been revoked.',
      });
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleMyPasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMyPwFeedback(null);
    if (myNewPw !== myConfirmPw) {
      setMyPwFeedback({ ok: false, msg: 'New passwords do not match.' });
      return;
    }
    if (myNewPw.trim().length < 8) {
      setMyPwFeedback({ ok: false, msg: 'New password must be at least 8 characters.' });
      return;
    }
    const res = await changeMyAdminPassword(myOldPw, myNewPw);
    if (!res.ok) {
      setMyPwFeedback({ ok: false, msg: res.error || 'Could not update admin password.' });
      return;
    }
    setMyOldPw('');
    setMyNewPw('');
    setMyConfirmPw('');
    setMyPwFeedback({ ok: true, msg: 'Your admin password has been updated.' });
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw !== confirmPw) {
      setPwFeedback({ ok: false, msg: 'New passwords do not match.' });
      return;
    }
    const res = await changeEditorPassword(currentPw, newPw);
    if (!res.ok) {
      setPwFeedback({ ok: false, msg: res.error || 'Could not update password.' });
      return;
    }
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    setPwFeedback({
      ok: true,
      msg: 'Editor password updated. Active Site Editor sessions have been locked.',
    });
  };

  const handleRevert = async (id: string, summary: string) => {
    await revertAuditEntry(id);
    setAuditFeedback(`Reverted: ${summary}`);
    window.setTimeout(() => setAuditFeedback(null), 2500);
  };

  const roleBadge = (role: AdminRole) => {
    if (role === 'owner') return { label: 'Owner', cls: 'badge-green' };
    if (role === 'editor') return { label: 'Editor', cls: 'badge-blue' };
    return { label: 'Staff', cls: 'badge-grey' };
  };

  return (
    <AdminLayout title="Users and security">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start mb-5">
        {/* Team card */}
        <section className="lg:col-span-6 ds-card">
          <h2 className="text-[18px] font-bold text-[var(--ink)] mb-4">Team</h2>

          {teamFeedback && (
            <p
              className={`mb-3 text-[13px] font-medium ${
                teamFeedback.ok ? 'text-[var(--primary)]' : 'text-[#9E2424]'
              }`}
            >
              {teamFeedback.msg}
            </p>
          )}

          <div className="flex flex-col gap-3 mb-4">
            {adminAccounts.map((member) => {
              const badge = roleBadge(member.role);
              const isSelf = adminUser?.id === member.id;
              const isResetOpen = resetTargetId === member.id;

              return (
                <div
                  key={member.id}
                  className="border border-[var(--card-border)] rounded-[14px] p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PlaceholderBox
                        src={null}
                        alt={member.full_name}
                        label=""
                        roundedClass="rounded-[10px]"
                        className="w-[44px] h-[44px] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-[var(--ink)] truncate">
                          {member.full_name || member.login_id}
                        </div>
                        <div className="text-[13px] text-[var(--muted)] truncate">
                          {member.login_id}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!member.active && <span className="badge-red">Inactive</span>}
                      <span className={badge.cls}>{badge.label}</span>
                    </div>
                  </div>

                  {/* Owner controls: role, active status, password reset */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--card-border)]">
                    <label className="sr-only" htmlFor={`role-${member.id}`}>
                      Role for {member.login_id}
                    </label>
                    <select
                      id={`role-${member.id}`}
                      value={member.role}
                      onChange={(e) => handleRoleChange(member.id, e.target.value as AdminRole)}
                      aria-label={`Change role for ${member.login_id}`}
                      className="min-h-[44px] rounded-[10px] border-[1.5px] border-[var(--input-border)] bg-white px-3 text-[13px] font-medium text-[var(--ink)]"
                    >
                      <option value="owner">Owner</option>
                      <option value="editor">Editor</option>
                      <option value="staff">Staff</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(isResetOpen ? null : member.id);
                        setResetPasswordInput('');
                      }}
                      className="min-h-[44px] px-3 rounded-full border-[1.5px] border-[var(--input-border)] text-[13px] font-semibold text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer"
                    >
                      Reset password
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(member.id, !member.active)}
                        className="min-h-[44px] px-3 rounded-full border-[1.5px] border-[var(--input-border)] text-[13px] font-semibold text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer"
                      >
                        {member.active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </div>

                  {isResetOpen && (
                    <form
                      onSubmit={(e) => handleResetPassword(e, member.id)}
                      className="pt-2 border-t border-[var(--card-border)] flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={resetPasswordInput}
                        onChange={(e) => setResetPasswordInput(e.target.value)}
                        placeholder="New password (min 8 chars)"
                        aria-label={`New password for ${member.login_id}`}
                        className="ds-input flex-1"
                      />
                      <button
                        type="submit"
                        disabled={resetSubmitting}
                        className="ds-btn-primary shrink-0 px-5"
                      >
                        {resetSubmitting ? 'Saving...' : 'Set password'}
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>

          {!showCreate ? (
            <button
              type="button"
              onClick={() => {
                setTeamFeedback(null);
                setShowCreate(true);
              }}
              className="ds-btn-outline w-full"
            >
              Create account
            </button>
          ) : (
            <form
              onSubmit={handleCreateAccount}
              className="border border-[var(--card-border)] rounded-[14px] p-4 space-y-3"
            >
              <div>
                <label htmlFor="acc-login-id" className="ds-label">
                  Login ID
                </label>
                <input
                  id="acc-login-id"
                  type="text"
                  autoComplete="off"
                  required
                  value={newLoginId}
                  onChange={(e) => setNewLoginId(e.target.value)}
                  placeholder="Email or username"
                  className="ds-input"
                />
              </div>
              <div>
                <label htmlFor="acc-name" className="ds-label">
                  Full name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="[Name]"
                  className="ds-input"
                />
              </div>
              <div>
                <label htmlFor="acc-role" className="ds-label">
                  Role
                </label>
                <select
                  id="acc-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as AdminRole)}
                  className="ds-input"
                >
                  <option value="editor">Editor (Site Editor only)</option>
                  <option value="staff">Staff (Orders and Products)</option>
                  <option value="owner">Owner (Full access)</option>
                </select>
              </div>
              <div>
                <label htmlFor="acc-temp-pw" className="ds-label">
                  Temporary password
                </label>
                <input
                  id="acc-temp-pw"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={newTempPassword}
                  onChange={(e) => setNewTempPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="ds-input"
                />
              </div>
              <div className="flex gap-2.5">
                <button type="submit" disabled={creating} className="ds-btn-primary flex-1">
                  {creating ? 'Creating...' : 'Create account'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setNewTempPassword('');
                  }}
                  className="ds-btn-outline flex-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Right column: Editor password + My admin password */}
        <div className="lg:col-span-6 flex flex-col gap-5">
          {/* Editor password card */}
          <form onSubmit={handlePasswordUpdate} className="ds-card space-y-4">
            <h2 className="text-[18px] font-bold text-[var(--ink)]">Editor password</h2>

            <div>
              <label htmlFor="ed-pw-curr" className="ds-label">
                Current password
              </label>
              <input
                id="ed-pw-curr"
                type="password"
                autoComplete="current-password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                placeholder="••••••••"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="ed-pw-new" className="ds-label">
                New password
              </label>
              <input
                id="ed-pw-new"
                type="password"
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="••••••••"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="ed-pw-confirm" className="ds-label">
                Confirm new password
              </label>
              <input
                id="ed-pw-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="••••••••"
                className="ds-input"
              />
            </div>

            {pwFeedback && (
              <p
                className={`text-[13px] font-medium ${
                  pwFeedback.ok ? 'text-[var(--primary)]' : 'text-[#9E2424]'
                }`}
              >
                {pwFeedback.msg}
              </p>
            )}

            <button type="submit" className="ds-btn-primary w-full">
              Update password
            </button>

            <p className="text-[12px] text-[var(--muted)] leading-relaxed">
              Only the Owner can change this. The Site Editor re-locks after 15 minutes.
            </p>
          </form>

          {/* My admin login password */}
          <form onSubmit={handleMyPasswordUpdate} className="ds-card space-y-4">
            <h2 className="text-[18px] font-bold text-[var(--ink)]">My admin password</h2>

            <div>
              <label htmlFor="my-pw-curr" className="ds-label">
                Current password
              </label>
              <input
                id="my-pw-curr"
                type="password"
                autoComplete="current-password"
                value={myOldPw}
                onChange={(e) => setMyOldPw(e.target.value)}
                placeholder="••••••••"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="my-pw-new" className="ds-label">
                New password
              </label>
              <input
                id="my-pw-new"
                type="password"
                autoComplete="new-password"
                value={myNewPw}
                onChange={(e) => setMyNewPw(e.target.value)}
                placeholder="At least 8 characters"
                className="ds-input"
              />
            </div>

            <div>
              <label htmlFor="my-pw-confirm" className="ds-label">
                Confirm new password
              </label>
              <input
                id="my-pw-confirm"
                type="password"
                autoComplete="new-password"
                value={myConfirmPw}
                onChange={(e) => setMyConfirmPw(e.target.value)}
                placeholder="At least 8 characters"
                className="ds-input"
              />
            </div>

            {myPwFeedback && (
              <p
                className={`text-[13px] font-medium ${
                  myPwFeedback.ok ? 'text-[var(--primary)]' : 'text-[#9E2424]'
                }`}
              >
                {myPwFeedback.msg}
              </p>
            )}

            <button type="submit" className="ds-btn-outline w-full">
              Change my password
            </button>
          </form>
        </div>
      </div>

      {/* Audit log */}
      <section className="ds-card">
        <h2 className="text-[18px] font-bold text-[var(--ink)] mb-4">Audit log</h2>
        {auditFeedback && (
          <div className="mb-3 px-4 py-2.5 rounded-[10px] bg-[#DFEFE9] text-[#165B4A] text-[13px] font-medium">
            {auditFeedback}
          </div>
        )}
        <div className="divide-y divide-[var(--card-border)]">
          {auditLog.map((entry) => (
            <div
              key={entry.id}
              className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
            >
              <div className="text-[14px] text-[var(--ink)]">{entry.action_summary}</div>
              <button
                type="button"
                disabled={entry.reverted}
                onClick={() => handleRevert(entry.id, entry.action_summary)}
                className="min-h-[40px] px-2 text-[14px] font-semibold text-[var(--primary)] hover:underline disabled:text-[var(--muted)] disabled:no-underline cursor-pointer shrink-0"
              >
                {entry.reverted ? 'Reverted' : 'Revert'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </AdminLayout>
  );
}
