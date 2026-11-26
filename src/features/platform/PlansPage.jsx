import { useEffect, useState } from 'react';
import { Layers, Pencil, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import SwitchInput from '../../components/common/SwitchInput';
import LoadingButton from '../../components/common/LoadingButton';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { platformApi } from '../../api/platform.api';
import { formatINR, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { ROLES } from '../../utils/roles';

const toLimit = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

function PlanFormModal({ plan, onClose, onSaved }) {
  const show = plan !== undefined;
  const [v, setV] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    setV({
      name: plan?.name || '',
      code: plan?.code || '',
      description: plan?.description || '',
      priceMonthly: plan ? paiseToRupees(plan.priceMonthly) : '',
      priceYearly: plan ? paiseToRupees(plan.priceYearly) : '',
      maxTables: plan?.limits?.maxTables ?? '',
      maxProducts: plan?.limits?.maxProducts ?? '',
      maxStaff: plan?.limits?.maxStaff ?? '',
      onlinePayments: plan?.features?.onlinePayments ?? true,
      reports: plan?.features?.reports ?? true,
      isActive: plan?.isActive ?? true,
      sortOrder: plan?.sortOrder ?? 0,
    });
    setErrors({});
  }, [show, plan]);

  if (!show) return null;
  const set = (patch) => setV((x) => ({ ...x, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const priceMonthly = rupeesToPaise(v.priceMonthly);
    const priceYearly = rupeesToPaise(v.priceYearly);
    const next = {};
    if (v.name.trim().length < 2) next.name = 'Name is required';
    if (!/^[a-z0-9-]{2,30}$/.test(v.code.trim())) next.code = 'Use 2-30 lowercase letters, numbers or "-"';
    if (priceMonthly === null) next.priceMonthly = 'Enter a price (0 for free)';
    if (priceYearly === null) next.priceYearly = 'Enter a price (0 for free)';
    ['maxTables', 'maxProducts', 'maxStaff'].forEach((k) => {
      if (v[k] !== '' && (!Number.isInteger(Number(v[k])) || Number(v[k]) < 1)) next[k] = 'Whole number ≥ 1, or empty for unlimited';
    });
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload = {
      name: v.name.trim(),
      code: v.code.trim(),
      description: v.description.trim(),
      priceMonthly,
      priceYearly,
      limits: { maxTables: toLimit(v.maxTables), maxProducts: toLimit(v.maxProducts), maxStaff: toLimit(v.maxStaff) },
      features: { onlinePayments: v.onlinePayments, reports: v.reports },
      isActive: v.isActive,
      sortOrder: Number(v.sortOrder) || 0,
    };
    setSaving(true);
    try {
      const saved = plan ? await platformApi.updatePlan(plan._id, payload) : await platformApi.createPlan(payload);
      toast.success(plan ? 'Plan updated' : 'Plan created');
      onSaved(saved);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show onClose={onClose} preventClose={saving} size="lg" title={plan ? `Edit ${plan.name}` : 'New plan'}
      subtitle="Prices are GST-inclusive. Changes apply to new purchases and renewals; current paid periods keep their terms."
      footer={<><button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button><LoadingButton type="submit" form="plan-form" loading={saving}>{plan ? 'Save' : 'Create plan'}</LoadingButton></>}>
      <form id="plan-form" onSubmit={submit} noValidate>
        <div className="row g-3">
          <div className="col-12 col-md-6"><FormInput label="Name" name="name" value={v.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} className="" required /></div>
          <div className="col-12 col-md-6"><FormInput label="Code" name="code" value={v.code} onChange={(e) => set({ code: e.target.value.toLowerCase() })} error={errors.code} hint="Internal identifier, e.g. starter" className="" required /></div>
          <div className="col-12"><FormInput as="textarea" label="Description" name="description" value={v.description} onChange={(e) => set({ description: e.target.value })} rows={2} maxLength={300} className="" /></div>
          <div className="col-6"><FormInput label="Monthly price" name="priceMonthly" prefix="₹" inputMode="decimal" value={v.priceMonthly} onChange={(e) => set({ priceMonthly: e.target.value })} error={errors.priceMonthly} className="" required /></div>
          <div className="col-6"><FormInput label="Yearly price" name="priceYearly" prefix="₹" inputMode="decimal" value={v.priceYearly} onChange={(e) => set({ priceYearly: e.target.value })} error={errors.priceYearly} className="" required /></div>
          <div className="col-4"><FormInput label="Max tables" name="maxTables" type="number" min="1" placeholder="Unlimited" value={v.maxTables} onChange={(e) => set({ maxTables: e.target.value })} error={errors.maxTables} className="" /></div>
          <div className="col-4"><FormInput label="Max products" name="maxProducts" type="number" min="1" placeholder="Unlimited" value={v.maxProducts} onChange={(e) => set({ maxProducts: e.target.value })} error={errors.maxProducts} className="" /></div>
          <div className="col-4"><FormInput label="Max staff" name="maxStaff" type="number" min="1" placeholder="Unlimited" value={v.maxStaff} onChange={(e) => set({ maxStaff: e.target.value })} error={errors.maxStaff} className="" /></div>
          <div className="col-12 col-md-6">
            <SwitchInput label="Online payments" checked={v.onlinePayments} onChange={(onlinePayments) => set({ onlinePayments })} />
            <SwitchInput label="Reports" checked={v.reports} onChange={(reports) => set({ reports })} className="mb-0" />
          </div>
          <div className="col-12 col-md-6">
            <SwitchInput label="Available for purchase" checked={v.isActive} onChange={(isActive) => set({ isActive })} />
            <FormInput label="Display order" name="sortOrder" type="number" min="0" value={v.sortOrder} onChange={(e) => set({ sortOrder: e.target.value })} className="mb-0" />
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default function PlansPage() {
  const { user } = useAuth();
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const { data: plans, setData, loading, error, reload } = useFetch(() => platformApi.plans(), []);
  const [editing, setEditing] = useState(undefined);

  let body;
  if (loading && !plans) body = <div className="p-3"><LoadingSkeleton rows={3} /></div>;
  else if (error) body = <ErrorState error={error} onRetry={reload} />;
  else if (!plans.length) {
    body = <EmptyState icon={Layers} title="No plans yet" description="Create plans that restaurants can subscribe to. Set one as the default trial plan in Settings." action={isSuper && <button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><Plus size={16} aria-hidden="true" /> New plan</button>} />;
  } else {
    body = (
      <div className="table-responsive">
        <table className="table rm-table">
          <thead><tr><th>Plan</th><th>Monthly</th><th>Yearly</th><th>Limits (tables / products / staff)</th><th>Features</th><th>Status</th>{isSuper && <th className="text-end">Actions</th>}</tr></thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p._id}>
                <td><span className="rm-cell-title">{p.name}</span><div className="rm-text-sm rm-text-muted">{p.code}</div></td>
                <td>{formatINR(p.priceMonthly)}</td>
                <td>{formatINR(p.priceYearly)}</td>
                <td>{[p.limits?.maxTables, p.limits?.maxProducts, p.limits?.maxStaff].map((l) => l ?? '∞').join(' / ')}</td>
                <td className="rm-text-sm">{[p.features?.onlinePayments !== false && 'Online payments', p.features?.reports !== false && 'Reports'].filter(Boolean).join(', ') || '—'}</td>
                <td><StatusBadge status={p.isActive ? 'active' : 'inactive'} label={p.isActive ? 'Available' : 'Hidden'} /></td>
                {isSuper && <td className="text-end"><button type="button" className="btn btn-light btn-icon" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil size={16} /></button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Plans" subtitle="Subscription plans offered to restaurants." actions={isSuper && plans?.length > 0 && <button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><Plus size={16} aria-hidden="true" /> New plan</button>} />
      <div className="card rm-table-card"><div className="card-body">{body}</div></div>
      <PlanFormModal plan={editing} onClose={() => setEditing(undefined)} onSaved={(saved) => {
        setData((list) => (list.some((p) => p._id === saved._id) ? list.map((p) => (p._id === saved._id ? saved : p)) : [...list, saved]));
        setEditing(undefined);
      }} />
    </>
  );
}
