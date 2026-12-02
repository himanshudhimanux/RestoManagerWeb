import { useState } from 'react';
import toast from 'react-hot-toast';
import FormInput from '../../components/common/FormInput';
import SwitchInput from '../../components/common/SwitchInput';
import LoadingButton from '../../components/common/LoadingButton';
import { restaurantApi } from '../../api/restaurant.api';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';

export const GST_RATES = [0, 5, 12, 18, 28];

/** Card + save button shared by the settings sections. */
function SettingsCard({ title, description, saving, onSubmit, children }) {
  return (
    <form className="card" onSubmit={onSubmit} noValidate style={{ maxWidth: 760 }}>
      <div className="card-body">
        <h2 className="rm-card-title mb-1">{title}</h2>
        {description && <p className="rm-text-muted mb-4">{description}</p>}
        {children}
      </div>
      <div className="card-footer bg-transparent d-flex justify-content-end py-3">
        <LoadingButton type="submit" loading={saving} loadingText="Saving...">Save changes</LoadingButton>
      </div>
    </form>
  );
}

/** Saves one settings section and reports field errors keyed without the section prefix. */
function useSectionSave(onSaved) {
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const save = async (payload) => {
    if (saving) return;
    setSaving(true);
    setErrors({});
    try {
      onSaved(await restaurantApi.updateSettings(payload));
      toast.success('Settings saved');
    } catch (err) {
      setErrors(Object.fromEntries(Object.entries(getFieldErrors(err)).map(([k, m]) => [k.split('.').pop(), m])));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return { saving, errors, setErrors, save };
}

export function TaxSettings({ settings, onSaved }) {
  const [tax, setTax] = useState(settings.tax);
  const [service, setService] = useState({
    enabled: settings.serviceCharge.enabled,
    percent: String(settings.serviceCharge.rateBasisPoints / 100),
  });
  const { saving, errors, setErrors, save } = useSectionSave(onSaved);

  const handleSubmit = (e) => {
    e.preventDefault();
    const percent = Number(service.percent);
    if (service.percent === '' || Number.isNaN(percent) || percent < 0 || percent > 50) {
      setErrors({ rateBasisPoints: 'Enter a percentage between 0 and 50' });
      return;
    }
    save({
      tax,
      serviceCharge: { enabled: service.enabled, rateBasisPoints: Math.round(percent * 100) },
    });
  };

  return (
    <SettingsCard
      title="Tax & GST"
      description="Used to calculate customer bills. Changes apply to new orders only."
      saving={saving}
      onSubmit={handleSubmit}
    >
      <SwitchInput
        label="Charge GST"
        description="Turn off if your restaurant is not GST-registered."
        checked={tax.gstEnabled}
        onChange={(gstEnabled) => setTax((t) => ({ ...t, gstEnabled }))}
      />
      <SwitchInput
        label="Menu prices include GST"
        description="When on, GST is calculated from within the menu price instead of being added on top."
        checked={tax.pricesIncludeGst}
        onChange={(pricesIncludeGst) => setTax((t) => ({ ...t, pricesIncludeGst }))}
        disabled={!tax.gstEnabled}
      />
      <div style={{ maxWidth: 280 }}>
        <FormInput
          as="select"
          label="Default GST rate"
          name="defaultGstRate"
          value={tax.defaultGstRate}
          onChange={(e) => setTax((t) => ({ ...t, defaultGstRate: Number(e.target.value) }))}
          error={errors.defaultGstRate}
          hint="Applied to new products. Each product can override it."
          disabled={!tax.gstEnabled}
        >
          {GST_RATES.map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
        </FormInput>
      </div>

      <hr className="my-4" />
      <h3 className="rm-card-title mb-3">Service charge</h3>
      <SwitchInput
        label="Add service charge"
        description="Shown to customers as a separate line on the bill."
        checked={service.enabled}
        onChange={(enabled) => setService((s) => ({ ...s, enabled }))}
      />
      <div style={{ maxWidth: 200 }}>
        <FormInput
          label="Service charge rate (%)"
          name="servicePercent"
          type="number"
          inputMode="decimal"
          min="0"
          max="50"
          step="0.01"
          value={service.percent}
          onChange={(e) => setService((s) => ({ ...s, percent: e.target.value }))}
          error={errors.rateBasisPoints}
          disabled={!service.enabled}
          className=""
        />
      </div>
    </SettingsCard>
  );
}

export function OrderSettings({ settings, onSaved }) {
  const [order, setOrder] = useState({ autoAcceptOrders: settings.order.autoAcceptOrders });
  const { saving, save } = useSectionSave(onSaved);

  return (
    <SettingsCard
      title="Order Settings"
      description="How new customer orders are handled."
      saving={saving}
      onSubmit={(e) => { e.preventDefault(); save({ order }); }}
    >
      <SwitchInput
        label="Auto-accept new orders"
        description="Orders go straight to the kitchen without staff accepting them first."
        checked={order.autoAcceptOrders}
        onChange={(autoAcceptOrders) => setOrder({ autoAcceptOrders })}
        className="mb-0"
      />
    </SettingsCard>
  );
}

export function PaymentSettings({ settings, capabilities, onSaved }) {
  const [payment, setPayment] = useState({
    onlineEnabled: settings.payment.onlineEnabled,
    payAtCounterEnabled: settings.payment.payAtCounterEnabled,
  });
  const { saving, errors, save } = useSectionSave(onSaved);
  const onlineAvailable = Boolean(capabilities?.onlinePayments);

  return (
    <SettingsCard
      title="Payment Settings"
      description="How customers can pay their bill."
      saving={saving}
      onSubmit={(e) => { e.preventDefault(); save({ payment }); }}
    >
      <SwitchInput
        label="Pay at the counter"
        description="Cash or UPI collected by your staff."
        checked={payment.payAtCounterEnabled}
        onChange={(payAtCounterEnabled) => setPayment((p) => ({ ...p, payAtCounterEnabled }))}
      />
      <SwitchInput
        label="Online payment (Razorpay)"
        description={
          onlineAvailable
            ? 'Customers can pay the bill from their phone with UPI, cards or netbanking.'
            : 'Not available yet: Razorpay keys are not configured on the server.'
        }
        checked={payment.onlineEnabled}
        disabled={!onlineAvailable && !payment.onlineEnabled}
        onChange={(onlineEnabled) => setPayment((p) => ({ ...p, onlineEnabled }))}
        className="mb-0"
      />
      {(errors.payAtCounterEnabled || errors.onlineEnabled) && (
        <div className="text-danger rm-text-sm mt-2" role="alert">{errors.payAtCounterEnabled || errors.onlineEnabled}</div>
      )}
    </SettingsCard>
  );
}

export function InvoiceSettings({ settings, onSaved }) {
  const [invoice, setInvoice] = useState({ prefix: settings.invoice.prefix, footerNote: settings.invoice.footerNote });
  const { saving, errors, setErrors, save } = useSectionSave(onSaved);

  const handleSubmit = (e) => {
    e.preventDefault();
    const prefix = invoice.prefix.trim().toUpperCase();
    if (!/^[A-Z0-9]{1,5}$/.test(prefix)) {
      setErrors({ prefix: 'Use 1-5 letters or numbers' });
      return;
    }
    save({ invoice: { prefix, footerNote: invoice.footerNote.trim() } });
  };

  return (
    <SettingsCard title="Invoice Settings" description="Shown on printed and PDF invoices." saving={saving} onSubmit={handleSubmit}>
      <div style={{ maxWidth: 240 }}>
        <FormInput
          label="Invoice number prefix"
          name="prefix"
          value={invoice.prefix}
          onChange={(e) => setInvoice((i) => ({ ...i, prefix: e.target.value.toUpperCase() }))}
          error={errors.prefix}
          maxLength={5}
          hint={`Invoice numbers look like ${(invoice.prefix || 'INV').toUpperCase()}-2627-00001 (prefix, financial year, number).`}
        />
      </div>
      <FormInput
        as="textarea"
        label="Footer note"
        name="footerNote"
        value={invoice.footerNote}
        onChange={(e) => setInvoice((i) => ({ ...i, footerNote: e.target.value }))}
        error={errors.footerNote}
        maxLength={300}
        hint={`${invoice.footerNote.length}/300 characters`}
        className="mb-0"
      />
    </SettingsCard>
  );
}

export function NotificationSettings({ settings, onSaved }) {
  const [notifications, setNotifications] = useState({ newOrderSound: settings.notifications.newOrderSound });
  const { saving, save } = useSectionSave(onSaved);

  return (
    <SettingsCard
      title="Notification Settings"
      description="Alerts for staff using the dashboard and kitchen display."
      saving={saving}
      onSubmit={(e) => { e.preventDefault(); save({ notifications }); }}
    >
      <SwitchInput
        label="Play a sound for new orders and bill requests"
        description="Plays on the dashboard and kitchen display. Click &quot;Enable alerts&quot; in the bell once per device so the browser allows sound and desktop notifications."
        checked={notifications.newOrderSound}
        onChange={(newOrderSound) => setNotifications({ newOrderSound })}
        className="mb-0"
      />
    </SettingsCard>
  );
}
