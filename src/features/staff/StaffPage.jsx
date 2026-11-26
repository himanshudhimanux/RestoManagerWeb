import { useEffect, useState } from 'react';
import { Copy, KeyRound, MailPlus, MoreVertical, Pencil, Power, UserCog, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import ImageUploader from '../../components/common/ImageUploader';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { staffApi } from '../../api/people.api';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors, validateEmail, validateMobile, validateRequired } from '../../utils/validators';
import { ROLE_LABELS, getInitials } from '../../utils/roles';
import { imageUrl } from '../../utils/image';
import { timeAgo } from '../../utils/time';

const MANAGEABLE = {
  owner: ['manager', 'cashier', 'waiter', 'kitchen_staff'],
  manager: ['cashier', 'waiter', 'kitchen_staff'],
};

// What each role can do (shown as "Permissions"; access is enforced by the server per role).
const ROLE_PERMISSIONS = {
  manager: 'Everything except subscription: menu, tables, orders, billing, discounts, staff (except managers), reports, settings.',
  cashier: 'Orders, billing & payments, preset discounts, customers.',
  waiter: 'Orders (accept, serve), tables & occupancy. Customer phone numbers are hidden.',
  kitchen_staff: 'Kitchen display: accept, prepare and mark orders ready. Customer phone numbers are hidden.',
};

const ROLE_TONE = { owner: 'primary', manager: 'info', cashier: 'success', waiter: 'neutral', kitchen_staff: 'warning' };

function ShareLinkDialog({ share, onClose }) {
  if (!share) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share.link);
      toast.success('Link copied');
    } catch {
      toast.error('Copy failed. Select the link and copy it manually.');
    }
  };
  return (
    <Modal show onClose={onClose} title={share.title} footer={<button type="button" className="btn btn-primary" onClick={onClose}>Done</button>}>
      <p className="rm-text-muted">
        Email is not set up on this server, so send this private link to <strong>{share.name}</strong> yourself (WhatsApp, SMS…).
        {share.purpose === 'invite' ? ' It expires in 7 days.' : ' It expires in 1 hour.'}
      </p>
      <div className="rm-copy-field">
        <input className="form-control" value={share.link} readOnly onFocus={(e) => e.target.select()} aria-label="Set-password link" />
        <button type="button" className="btn btn-light btn-icon" onClick={copy} aria-label="Copy link"><Copy size={16} /></button>
      </div>
    </Modal>
  );
}

function StaffFormModal({ staff, actorRole, onClose, onSaved, onShare }) {
  const show = staff !== undefined;
  const isEdit = Boolean(staff);
  const roles = MANAGEABLE[actorRole] || [];
  const [values, setValues] = useState({});
  const [current, setCurrent] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    setCurrent(staff);
    setValues(staff ? { name: staff.name, email: staff.email, mobile: staff.mobile || '', role: staff.role } : { name: '', email: '', mobile: '', role: roles[roles.length - 1] || 'waiter' });
    setErrors({});
  }, [show, staff]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!show) return null;
  const set = (patch) => setValues((v) => ({ ...v, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const validation = compactErrors({
      name: validateRequired(values.name, 'Name', { min: 2, max: 80 }),
      email: isEdit ? '' : validateEmail(values.email),
      mobile: values.mobile.trim() ? validateMobile(values.mobile) : '',
    });
    setErrors(validation);
    if (Object.keys(validation).length) return;

    setSaving(true);
    try {
      if (isEdit) {
        const saved = await staffApi.update(staff._id, { name: values.name.trim(), mobile: values.mobile.trim(), role: values.role });
        toast.success('Staff member updated');
        onSaved(saved);
      } else {
        const result = await staffApi.invite({ name: values.name.trim(), email: values.email.trim(), mobile: values.mobile.trim(), role: values.role });
        toast.success(result.message);
        onSaved(result.staff);
        if (result.link) onShare({ title: 'Share the invite link', name: result.staff.name, link: result.link, purpose: 'invite' });
      }
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      show
      onClose={onClose}
      preventClose={saving}
      size="lg"
      title={isEdit ? `Edit ${staff.name}` : 'Add staff member'}
      subtitle={isEdit ? staff.email : 'They will receive a link to set their own password.'}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
          <LoadingButton type="submit" form="staff-form" loading={saving}>{isEdit ? 'Save changes' : 'Send invite'}</LoadingButton>
        </>
      }
    >
      <div className="row g-4">
        <div className="col-12 col-md-7">
          <form id="staff-form" onSubmit={submit} noValidate>
            <FormInput label="Full name" name="name" value={values.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} maxLength={80} required />
            {!isEdit && (
              <FormInput label="Email" name="email" type="email" value={values.email} onChange={(e) => set({ email: e.target.value })} error={errors.email} hint="Used to sign in." required />
            )}
            <FormInput
              label="Mobile (optional)"
              name="mobile"
              type="tel"
              inputMode="numeric"
              prefix="+91"
              value={values.mobile}
              onChange={(e) => set({ mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              error={errors.mobile}
            />
            <FormInput as="select" label="Role" name="role" value={values.role} onChange={(e) => set({ role: e.target.value })} error={errors.role}>
              {roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </FormInput>
            <div className="rm-permissions">
              <div className="fw-semibold mb-1">Permissions</div>
              <div className="rm-text-sm">{ROLE_PERMISSIONS[values.role]}</div>
            </div>
          </form>
        </div>
        <div className="col-12 col-md-5">
          <ImageUploader
            label="Profile photo"
            value={current?.avatarUrl}
            aspect="1 / 1"
            previewWidth={240}
            disabled={!isEdit}
            disabledMessage="Add a photo after sending the invite"
            onUpload={async (file) => { const s = await staffApi.uploadAvatar(staff._id, file); setCurrent(s); onSaved(s, { keepOpen: true }); }}
            onRemove={async () => { const s = await staffApi.removeAvatar(staff._id); setCurrent(s); onSaved(s, { keepOpen: true }); }}
          />
        </div>
      </div>
    </Modal>
  );
}

export default function StaffPage() {
  const { user } = useAuth();
  const { data: staff, setData, loading, error, reload } = useFetch(() => staffApi.list(), []);
  const [editing, setEditing] = useState(undefined);
  const [share, setShare] = useState(null);
  const [toggle, setToggle] = useState(null);
  const [busy, setBusy] = useState(false);
  const manageable = MANAGEABLE[user.role] || [];
  const canManage = (s) => s._id !== user._id && manageable.includes(s.role);

  const upsert = (s) => setData((list) => (list.some((x) => x._id === s._id) ? list.map((x) => (x._id === s._id ? s : x)) : [...list, s]));

  const linkAction = async (member, action) => {
    try {
      const result = action === 'invite' ? await staffApi.resendInvite(member._id) : await staffApi.passwordReset(member._id);
      toast.success(result.message);
      if (result.link) {
        setShare({
          title: action === 'invite' ? 'Share the invite link' : 'Share the password reset link',
          name: member.name,
          link: result.link,
          purpose: member.invitePending ? 'invite' : 'reset',
        });
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const confirmToggle = async () => {
    setBusy(true);
    try {
      const next = toggle.status === 'active' ? 'inactive' : 'active';
      upsert(await staffApi.update(toggle._id, { status: next }));
      toast.success(next === 'active' ? `${toggle.name} can sign in again` : `${toggle.name} has been deactivated and signed out`);
      setToggle(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (loading && !staff) body = <div className="p-3"><LoadingSkeleton rows={4} height={56} /></div>;
  else if (error) body = <ErrorState error={error} onRetry={reload} />;
  else if (staff.length <= 1) {
    body = (
      <EmptyState
        icon={UserCog}
        title="Add your team"
        description="Invite managers, cashiers, waiters and kitchen staff. Each person signs in with their own account."
        action={<button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><UserPlus size={16} aria-hidden="true" /> Add staff</button>}
      />
    );
  } else {
    body = (
      <div className="table-responsive">
        <table className="table rm-table">
          <thead><tr><th>Employee</th><th>Role</th><th>Mobile</th><th>Email</th><th>Status</th><th>Last sign-in</th><th className="text-end">Actions</th></tr></thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s._id}>
                <td>
                  <div className="d-flex align-items-center gap-2">
                    {s.avatarUrl ? (
                      <img className="rm-avatar" src={imageUrl(s.avatarUrl, { width: 72, height: 72 })} alt="" style={{ objectFit: 'cover' }} />
                    ) : (
                      <span className="rm-avatar" aria-hidden="true">{getInitials(s.name)}</span>
                    )}
                    <span className="rm-cell-title">{s.name}{s._id === user._id && <span className="rm-text-muted fw-normal"> (you)</span>}</span>
                  </div>
                </td>
                <td><StatusBadge status={s.role} label={ROLE_LABELS[s.role]} tone={ROLE_TONE[s.role]} /></td>
                <td>{s.mobile || <span className="rm-text-muted">—</span>}</td>
                <td className="text-break">{s.email}</td>
                <td>
                  {s.status === 'inactive' ? <StatusBadge status="inactive" /> : s.invitePending ? <StatusBadge status="pending" label="Invite pending" /> : <StatusBadge status="active" />}
                </td>
                <td className="rm-text-sm">{s.lastLoginAt ? timeAgo(s.lastLoginAt) : <span className="rm-text-muted">Never</span>}</td>
                <td>
                  {canManage(s) && (
                    <div className="d-flex justify-content-end gap-2">
                      <button type="button" className="btn btn-light btn-icon" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}><Pencil size={16} /></button>
                      <div className="dropdown">
                        <button type="button" className="btn btn-light btn-icon" data-bs-toggle="dropdown" aria-expanded="false" aria-label={`More actions for ${s.name}`}><MoreVertical size={16} /></button>
                        <ul className="dropdown-menu dropdown-menu-end">
                          {s.status === 'active' && s.invitePending && (
                            <li><button type="button" className="dropdown-item" onClick={() => linkAction(s, 'invite')}><MailPlus size={15} aria-hidden="true" /> Resend invite</button></li>
                          )}
                          {s.status === 'active' && !s.invitePending && (
                            <li><button type="button" className="dropdown-item" onClick={() => linkAction(s, 'reset')}><KeyRound size={15} aria-hidden="true" /> Send password reset</button></li>
                          )}
                          <li>
                            <button type="button" className={`dropdown-item${s.status === 'active' ? ' text-danger' : ''}`} onClick={() => setToggle(s)}>
                              <Power size={15} aria-hidden="true" /> {s.status === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
                          </li>
                        </ul>
                      </div>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Staff Management"
        subtitle="Give each team member their own sign-in with the right access."
        actions={staff?.length > 1 && <button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><UserPlus size={16} aria-hidden="true" /> Add staff</button>}
      />
      <div className="card rm-table-card"><div className="card-body">{body}</div></div>

      <StaffFormModal
        staff={editing}
        actorRole={user.role}
        onClose={() => setEditing(undefined)}
        onSaved={(s, opts) => { upsert(s); if (!opts?.keepOpen) setEditing(undefined); }}
        onShare={setShare}
      />
      <ShareLinkDialog share={share} onClose={() => setShare(null)} />
      <ConfirmDialog
        show={Boolean(toggle)}
        title={toggle?.status === 'active' ? `Deactivate ${toggle?.name}?` : `Activate ${toggle?.name}?`}
        message={toggle?.status === 'active' ? 'They will be signed out immediately and cannot sign in until reactivated.' : 'They will be able to sign in again.'}
        confirmLabel={toggle?.status === 'active' ? 'Deactivate' : 'Activate'}
        variant={toggle?.status === 'active' ? 'danger' : 'primary'}
        loading={busy}
        onConfirm={confirmToggle}
        onCancel={() => setToggle(null)}
      />
    </>
  );
}
