import { useEffect, useState } from 'react';
import { Copy, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import FormInput from '../../components/common/FormInput';
import SwitchInput from '../../components/common/SwitchInput';
import LoadingButton from '../../components/common/LoadingButton';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { platformApi } from '../../api/platform.api';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { ROLES, ROLE_LABELS } from '../../utils/roles';
import { timeAgo } from '../../utils/time';
import { compactErrors, validateEmail, validateRequired } from '../../utils/validators';

function AdminsSection() {
  const { user } = useAuth();
  const { data: admins, setData, loading, error, reload } = useFetch(() => platformApi.admins(), []);
  const [inviting, setInviting] = useState(false);
  const [values, setValues] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [link, setLink] = useState(null);

  const invite = async (e) => {
    e.preventDefault();
    const v = compactErrors({ name: validateRequired(values.name, 'Name', { min: 2, max: 80 }), email: validateEmail(values.email) });
    setErrors(v);
    if (Object.keys(v).length) return;
    setSaving(true);
    try {
      const res = await platformApi.inviteAdmin({ name: values.name.trim(), email: values.email.trim() });
      toast.success(res.message);
      setData((list) => [...list, res.admin]);
      setInviting(false);
      setValues({ name: '', email: '' });
      if (res.link) setLink(res.link);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (admin) => {
    try {
      const updated = await platformApi.updateAdmin(admin._id, { status: admin.status === 'active' ? 'inactive' : 'active' });
      setData((list) => list.map((a) => (a._id === updated._id ? updated : a)));
      toast.success('Admin updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="card rm-table-card mt-4" style={{ maxWidth: 900 }}>
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center p-3">
          <div>
            <h2 className="rm-card-title mb-1">Platform admins</h2>
            <p className="rm-text-muted rm-text-sm mb-0">Support Admins can view restaurants and use audited support views, but cannot change plans, pricing, suspensions or settings.</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setInviting(true)}><UserPlus size={15} aria-hidden="true" /> Invite</button>
        </div>
        {loading && !admins ? <div className="p-3"><LoadingSkeleton rows={2} /></div> : error ? <ErrorState error={error} onRetry={reload} /> : (
          <div className="table-responsive">
            <table className="table rm-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a._id}>
                    <td className="rm-cell-title">{a.name}{a._id === user._id && <span className="rm-text-muted fw-normal"> (you)</span>}</td>
                    <td className="text-break">{a.email}</td>
                    <td>{ROLE_LABELS[a.role]}</td>
                    <td>{a.status === 'inactive' ? <StatusBadge status="inactive" /> : a.invitePending ? <StatusBadge status="pending" label="Invite pending" /> : <StatusBadge status="active" />}</td>
                    <td className="rm-text-sm">{a.lastLoginAt ? timeAgo(a.lastLoginAt) : 'Never'}</td>
                    <td className="text-end">{a.role === ROLES.SUPPORT_ADMIN && <button type="button" className="btn btn-light btn-sm" onClick={() => toggle(a)}>{a.status === 'active' ? 'Deactivate' : 'Activate'}</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Modal show={inviting} onClose={() => setInviting(false)} preventClose={saving} title="Invite a Support Admin"
        footer={<><button type="button" className="btn btn-light" onClick={() => setInviting(false)} disabled={saving}>Cancel</button><LoadingButton type="submit" form="admin-form" loading={saving}>Send invite</LoadingButton></>}>
        <form id="admin-form" onSubmit={invite} noValidate>
          <FormInput label="Name" name="name" value={values.name} onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))} error={errors.name} required />
          <FormInput label="Email" name="email" type="email" value={values.email} onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))} error={errors.email} className="mb-0" required />
        </form>
      </Modal>
      <Modal show={Boolean(link)} onClose={() => setLink(null)} title="Share the invite link" footer={<button type="button" className="btn btn-primary" onClick={() => setLink(null)}>Done</button>}>
        <p className="rm-text-muted">Email is not configured, so send this private link yourself. It expires in 7 days.</p>
        <div className="rm-copy-field">
          <input className="form-control" value={link || ''} readOnly onFocus={(e) => e.target.select()} aria-label="Invite link" />
          <button type="button" className="btn btn-light btn-icon" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success('Copied'))} aria-label="Copy link"><Copy size={16} /></button>
        </div>
      </Modal>
    </div>
  );
}

export default function PlatformSettingsPage() {
  const { user } = useAuth();
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const { data, loading, error, reload } = useFetch(() => Promise.all([platformApi.settings(), platformApi.plans()]), []);
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    const [s] = data;
    setValues({ trialDays: String(s.trialDays), graceDays: String(s.graceDays), defaultPlanId: s.defaultPlanId || '', allowSignups: s.allowSignups, supportEmail: s.supportEmail || '' });
  }, [data]);

  if (loading && !values) return <LoadingSkeleton rows={5} />;
  if (error) return <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>;
  if (!values) return null;
  const plans = data[1];

  const save = async (e) => {
    e.preventDefault();
    const next = {};
    const trial = Number(values.trialDays);
    const grace = Number(values.graceDays);
    if (!Number.isInteger(trial) || trial < 0 || trial > 90) next.trialDays = '0–90 days';
    if (!Number.isInteger(grace) || grace < 0 || grace > 30) next.graceDays = '0–30 days';
    if (values.supportEmail && validateEmail(values.supportEmail)) next.supportEmail = 'Enter a valid email';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await platformApi.updateSettings({ trialDays: trial, graceDays: grace, defaultPlanId: values.defaultPlanId || null, allowSignups: values.allowSignups, supportEmail: values.supportEmail.trim() });
      toast.success('Platform settings saved');
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Platform Settings" subtitle="Trials, renewals and signups for all restaurants." />
      <form className="card" onSubmit={save} noValidate style={{ maxWidth: 900 }}>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-6 col-md-3"><FormInput label="Free trial (days)" name="trialDays" type="number" min="0" max="90" value={values.trialDays} onChange={(e) => setValues((v) => ({ ...v, trialDays: e.target.value }))} error={errors.trialDays} disabled={!isSuper} className="" /></div>
            <div className="col-6 col-md-3"><FormInput label="Grace period (days)" name="graceDays" type="number" min="0" max="30" value={values.graceDays} onChange={(e) => setValues((v) => ({ ...v, graceDays: e.target.value }))} error={errors.graceDays} hint="After a paid period ends" disabled={!isSuper} className="" /></div>
            <div className="col-12 col-md-6">
              <FormInput as="select" label="Default plan for new trials" name="defaultPlanId" value={values.defaultPlanId} onChange={(e) => setValues((v) => ({ ...v, defaultPlanId: e.target.value }))} error={errors.defaultPlanId} hint="Its limits apply during the trial. None = no limits." disabled={!isSuper} className="">
                <option value="">None</option>
                {plans.filter((p) => p.isActive).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </FormInput>
            </div>
            <div className="col-12 col-md-6"><FormInput label="Support email" name="supportEmail" type="email" value={values.supportEmail} onChange={(e) => setValues((v) => ({ ...v, supportEmail: e.target.value }))} error={errors.supportEmail} hint="Shown to restaurants on their subscription page." disabled={!isSuper} className="" /></div>
            <div className="col-12 col-md-6 d-flex align-items-end">
              <SwitchInput label="Allow new restaurant signups" checked={values.allowSignups} onChange={(allowSignups) => setValues((v) => ({ ...v, allowSignups }))} disabled={!isSuper} className="mb-2" />
            </div>
          </div>
        </div>
        {isSuper && <div className="card-footer bg-transparent d-flex justify-content-end py-3"><LoadingButton type="submit" loading={saving}>Save settings</LoadingButton></div>}
      </form>
      {isSuper && <AdminsSection />}
    </>
  );
}
