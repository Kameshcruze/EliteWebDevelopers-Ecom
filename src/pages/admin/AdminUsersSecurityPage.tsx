import React, { useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { PlaceholderBox } from '../../components/ui/PlaceholderBox';
import { useStore } from '../../context/StoreContext';
import type { UserRole } from '../../types';

export function AdminUsersSecurityPage() {
  const { team, auditLog, inviteTeamMember, changeEditorPassword, revertAuditEntry } = useStore();

  const [showInvite, setShowInvite] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('staff');

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwFeedback, setPwFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [auditFeedback, setAuditFeedback] = useState<string | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    await inviteTeamMember(inviteEmail, inviteName, inviteRole);
    setInviteName('');
    setInviteEmail('');
    setInviteRole('staff');
    setShowInvite(false);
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

  const roleBadge = (role: UserRole) => {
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
          <div className="flex flex-col gap-3 mb-4">
            {team.map((member) => {
              const badge = roleBadge(member.role);
              return (
                <div
                  key={member.id}
                  className="border border-[var(--card-border)] rounded-[14px] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlaceholderBox
                      src={member.avatar_url}
                      alt={member.full_name}
                      label=""
                      roundedClass="rounded-[10px]"
                      className="w-[44px] h-[44px] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-[var(--ink)] truncate">
                        {member.full_name}
                      </div>
                      <div className="text-[13px] text-[var(--muted)] truncate">
                        {member.email}
                      </div>
                    </div>
                  </div>
                  <span className={badge.cls}>{badge.label}</span>
                </div>
              );
            })}
          </div>

          {!showInvite ? (
            <button
              type="button"
              onClick={() => setShowInvite(true)}
              className="ds-btn-outline w-full"
            >
              Invite user
            </button>
          ) : (
            <form
              onSubmit={handleInvite}
              className="border border-[var(--card-border)] rounded-[14px] p-4 space-y-3"
            >
              <div>
                <label htmlFor="inv-name" className="ds-label">
                  Full name
                </label>
                <input
                  id="inv-name"
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="[Name]"
                  className="ds-input"
                />
              </div>
              <div>
                <label htmlFor="inv-email" className="ds-label">
                  Email
                </label>
                <input
                  id="inv-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="[email]"
                  className="ds-input"
                />
              </div>
              <div>
                <label htmlFor="inv-role" className="ds-label">
                  Role
                </label>
                <select
                  id="inv-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="ds-input"
                >
                  <option value="editor">Editor (Site Editor only)</option>
                  <option value="staff">Staff (Orders and Products)</option>
                  <option value="owner">Owner (Full access)</option>
                </select>
              </div>
              <div className="flex gap-2.5">
                <button type="submit" className="ds-btn-primary flex-1">
                  Send invite
                </button>
                <button
                  type="button"
                  onClick={() => setShowInvite(false)}
                  className="ds-btn-outline flex-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Editor password card */}
        <form onSubmit={handlePasswordUpdate} className="lg:col-span-6 ds-card space-y-4">
          <h2 className="text-[18px] font-bold text-[var(--ink)]">Editor password</h2>

          <div>
            <label htmlFor="ed-pw-curr" className="ds-label">
              Current password
            </label>
            <input
              id="ed-pw-curr"
              type="password"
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
