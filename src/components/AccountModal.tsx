import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Cloud,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  ACCOUNT_COLORS,
  type TrackerAccount,
} from '../types/tracker';
import { getAccountInitials, validateAccountName } from '../utils/trackerLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  localAccounts: TrackerAccount[];
  cloudAccount: TrackerAccount | null;
  activeAccountId: string;
  authBusy: boolean;
  syncingCloud: boolean;
  onSwitchAccount: (account: TrackerAccount) => void;
  onCreateLocalAccount: (name: string, color: string) => Promise<void>;
  onUpdateLocalAccount: (account: TrackerAccount, newName: string, newColor: string) => Promise<void>;
  onDeleteLocalAccount: (account: TrackerAccount) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onCopyLocalToCloud: () => Promise<void>;
}

export function AccountModal({
  open,
  onClose,
  localAccounts,
  cloudAccount,
  activeAccountId,
  authBusy,
  syncingCloud,
  onSwitchAccount,
  onCreateLocalAccount,
  onUpdateLocalAccount,
  onDeleteLocalAccount,
  onSignInGoogle,
  onSignOutGoogle,
  onCopyLocalToCloud,
}: AccountModalProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(ACCOUNT_COLORS[1]);
  const [createError, setCreateError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingColor, setEditingColor] = useState<string>(ACCOUNT_COLORS[0]);
  const [editError, setEditError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TrackerAccount | null>(null);
  const [confirmCopyCloud, setConfirmCopyCloud] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleteTarget && !confirmCopyCloud) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, deleteTarget, confirmCopyCloud]);

  useEffect(() => {
    if (!open) {
      setNewName('');
      setCreateError('');
      setEditingId(null);
      setEditError('');
    }
  }, [open]);

  if (!open) return null;

  const existingNames = localAccounts.map((a) => a.name);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateAccountName(newName, existingNames);
    if (!check.valid) {
      setCreateError(check.error || 'Invalid account name.');
      return;
    }
    setCreateError('');
    await onCreateLocalAccount(check.name, newColor);
    setNewName('');
    // Rotate color suggestion for the next person
    const nextIdx = (ACCOUNT_COLORS.indexOf(newColor as (typeof ACCOUNT_COLORS)[number]) + 1) % ACCOUNT_COLORS.length;
    setNewColor(ACCOUNT_COLORS[nextIdx]);
  };

  const handleStartEdit = (account: TrackerAccount) => {
    setEditingId(account.id);
    setEditingName(account.name);
    setEditingColor(account.color);
    setEditError('');
  };

  const handleSaveEdit = async (account: TrackerAccount) => {
    const check = validateAccountName(editingName, existingNames, account.name);
    if (!check.valid) {
      setEditError(check.error || 'Invalid name.');
      return;
    }
    setEditError('');
    await onUpdateLocalAccount(account, check.name, editingColor);
    setEditingId(null);
  };

  const isLocalActive = localAccounts.some((a) => a.id === activeAccountId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accounts-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#141715] border border-[#dcdfd9] dark:border-[#2a2f2c] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#eaede8] dark:border-[#202522] sticky top-0 bg-white dark:bg-[#141715] z-10">
          <div>
            <h2 id="accounts-modal-title" className="text-base font-semibold">
              Accounts & profiles
            </h2>
            <p className="text-xs text-[#616763] dark:text-[#969d98]">
              Each person keeps separate habits, Sundays, topics, and journals.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close accounts dialog"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#616763] dark:text-[#969d98] hover:bg-[#f2f4f1] dark:hover:bg-[#1f2421] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Local Accounts List */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#616763] dark:text-[#969d98]">
                This device ({localAccounts.length})
              </h3>
            </div>

            <ul className="divide-y divide-[#eaede8] dark:divide-[#202522] rounded-xl border border-[#e0e3de] dark:border-[#242926] overflow-hidden">
              {localAccounts.map((acc) => {
                const isActive = acc.id === activeAccountId;
                const isEditing = editingId === acc.id;

                return (
                  <li
                    key={acc.id}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors ${
                      isActive
                        ? 'bg-[#eff7f2] dark:bg-[#16251c]'
                        : 'bg-white dark:bg-[#141715] hover:bg-[#f6f8f5] dark:hover:bg-[#191d1b]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            maxLength={40}
                            autoFocus
                            aria-label="Edit account name"
                            className="flex-1 px-2.5 py-1.5 rounded-lg text-sm bg-white dark:bg-[#0e100f] border border-[#c8cdc6] dark:border-[#323935] text-[#151716] dark:text-[#eceeea]"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(acc);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(acc)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#256348] text-white cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2 py-1.5 rounded-lg text-xs text-[#616763] dark:text-[#969d98] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#616763] dark:text-[#969d98]">Color:</span>
                          <div className="flex items-center gap-1.5">
                            {ACCOUNT_COLORS.map((color) => (
                              <button
                                key={color}
                                type="button"
                                onClick={() => setEditingColor(color)}
                                aria-label={`Set color ${color}`}
                                aria-pressed={editingColor === color}
                                className={`w-4.5 h-4.5 rounded-full cursor-pointer transition-transform ${
                                  editingColor === color
                                    ? 'ring-2 ring-offset-2 ring-[#256348] dark:ring-[#4ade80] dark:ring-offset-[#16251c] scale-110'
                                    : 'opacity-75 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: color }}
                              />
                            ))}
                          </div>
                        </div>
                        {editError && (
                          <p className="text-xs text-[#b42318] dark:text-[#f97066]">{editError}</p>
                        )}
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onSwitchAccount(acc);
                            onClose();
                          }}
                          className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer py-0.5"
                        >
                          <span
                            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{ backgroundColor: acc.color }}
                          >
                            {getAccountInitials(acc.name)}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium truncate">{acc.name}</span>
                            <span className="block text-[11px] text-[#616763] dark:text-[#969d98]">
                              Local account{isActive ? ' · Active' : ''}
                            </span>
                          </span>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {isActive && (
                            <Check
                              className="w-4 h-4 text-[#16a34a] dark:text-[#4ade80] mr-1"
                              aria-label="Active account"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => handleStartEdit(acc)}
                            aria-label={`Rename ${acc.name}`}
                            className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-[#616763] dark:text-[#969d98] hover:bg-[#e8ebe6] dark:hover:bg-[#232925] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {localAccounts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(acc)}
                              aria-label={`Delete ${acc.name}`}
                              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-[#616763] dark:text-[#969d98] hover:text-[#b42318] dark:hover:text-[#f97066] hover:bg-[#fdecec] dark:hover:bg-[#2a1716] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Add New Person Form */}
          <form
            onSubmit={handleCreateSubmit}
            className="rounded-xl bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#e0e3de] dark:border-[#242926] p-4 space-y-3"
          >
            <div className="text-sm font-medium">Add another person</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (createError) setCreateError('');
                }}
                maxLength={40}
                placeholder="Person's name (e.g., Alex, Priya)"
                aria-label="New account name"
                className="flex-1 px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#141715] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] placeholder:text-[#868c88]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#256348] hover:bg-[#1f533c] text-white whitespace-nowrap cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Create account
              </button>
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <span className="text-xs text-[#616763] dark:text-[#969d98]">Color:</span>
              <div className="flex items-center gap-1.5">
                {ACCOUNT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewColor(color)}
                    aria-label={`Select color ${color}`}
                    aria-pressed={newColor === color}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      newColor === color ? 'ring-2 ring-offset-2 ring-[#256348] dark:ring-[#4ade80] dark:ring-offset-[#0e100f] scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            {createError && (
              <p role="alert" className="text-xs text-[#b42318] dark:text-[#f97066]">
                {createError}
              </p>
            )}
          </form>

          {/* Cloud Account (Google Sign-In) */}
          <section className="space-y-2.5 pt-2 border-t border-[#eaede8] dark:border-[#202522]">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#256348] dark:text-[#4ade80]" />
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#616763] dark:text-[#969d98]">
                Cloud sync account
              </h3>
            </div>

            {cloudAccount ? (
              <div className="rounded-xl border border-[#e0e3de] dark:border-[#242926] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchAccount(cloudAccount);
                      onClose();
                    }}
                    className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer"
                  >
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: cloudAccount.color }}
                    >
                      {getAccountInitials(cloudAccount.name)}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium truncate">
                        {cloudAccount.name}
                      </span>
                      <span className="block text-[11px] text-[#616763] dark:text-[#969d98] truncate">
                        {cloudAccount.email || 'Google account'} · Cloud
                        {activeAccountId === cloudAccount.id ? ' · Active' : ''}
                      </span>
                    </span>
                  </button>
                  {activeAccountId === cloudAccount.id && (
                    <Check
                      className="w-4 h-4 text-[#16a34a] dark:text-[#4ade80] shrink-0"
                      aria-label="Active cloud account"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#eaede8] dark:border-[#202522]">
                  {isLocalActive && (
                    <button
                      type="button"
                      disabled={syncingCloud}
                      onClick={() => setConfirmCopyCloud(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#256348] hover:bg-[#1f533c] disabled:opacity-50 text-white cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      {syncingCloud ? 'Uploading…' : 'Upload current local profile'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignOutGoogle}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] hover:bg-[#f0f2ef] dark:hover:bg-[#1c211e] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#e0e3de] dark:border-[#242926] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs text-[#616763] dark:text-[#969d98] leading-relaxed">
                  Optional: sign in with Google to keep a private, synced account across devices.
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignInGoogle}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#256348] hover:bg-[#1f533c] disabled:opacity-50 text-white whitespace-nowrap cursor-pointer transition-colors"
                >
                  {authBusy ? 'Signing in…' : 'Sign in with Google'}
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name ?? ''}"?`}
        description="This permanently removes this person's habits, daily records, Sunday reviews, topics, and journal entries from this browser. Other accounts are not affected."
        confirmLabel="Delete account"
        danger
        onConfirm={async () => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (target) await onDeleteLocalAccount(target);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={confirmCopyCloud}
        title="Upload local profile to Google account?"
        description="Records from the currently active local profile will be uploaded and merged into your signed-in Google cloud account. Your local copy stays safe on this device."
        confirmLabel="Upload to cloud"
        danger={false}
        onConfirm={async () => {
          setConfirmCopyCloud(false);
          await onCopyLocalToCloud();
        }}
        onCancel={() => setConfirmCopyCloud(false)}
      />
    </div>
  );
}
