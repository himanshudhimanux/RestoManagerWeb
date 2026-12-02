import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { isAudioUnlocked, notificationPermission, playChime, requestNotificationPermission, unlockAudio } from '../../../utils/sound';

/**
 * "Alert me when my order is ready": unlocks sound on this phone and asks for
 * notification permission (needed while the browser is in the background).
 * Hidden once both are set up.
 */
export default function ReadyAlertOptIn() {
  const [, rerender] = useState(0);
  const permission = notificationPermission();
  const needsPermission = permission === 'default';
  if (isAudioUnlocked() && !needsPermission) return null;

  const enable = async () => {
    await unlockAudio();
    playChime();
    await requestNotificationPermission();
    rerender((n) => n + 1);
  };

  return (
    <section className="rm-cust-card d-flex align-items-center gap-3">
      <span className="rm-pay-icon" aria-hidden="true"><BellRing size={20} /></span>
      <div className="flex-grow-1 min-w-0">
        <div className="fw-semibold">Get alerted when it&apos;s ready</div>
        <div className="rm-text-sm rm-text-muted">Sound, vibration and a notification on this phone.</div>
      </div>
      <button type="button" className="btn btn-primary btn-sm flex-shrink-0" onClick={enable}>Turn on</button>
    </section>
  );
}
