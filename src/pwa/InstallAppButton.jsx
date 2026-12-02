import { useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { canPromptInstall, isIos, isStandalone, promptInstall, subscribeInstall } from './pwa';

/**
 * "Install app" action. Uses the browser's install prompt where available
 * (Chrome, Edge, Android); on iPhone / iPad explains "Add to Home Screen".
 * Renders nothing when already installed or when installing isn't possible.
 * @param {'dropdown'|'icon'} variant
 */
export default function InstallAppButton({ variant = 'dropdown' }) {
  const canPrompt = useSyncExternalStore(subscribeInstall, canPromptInstall, () => false);
  if (isStandalone() || (!canPrompt && !isIos())) return null;

  const install = async () => {
    if (canPrompt) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') toast.success('RestoManager installed');
      return;
    }
    toast('To install: tap the Share button, then "Add to Home Screen".', { id: 'ios-install', duration: 8000 });
  };

  if (variant === 'icon') {
    return (
      <button type="button" className="btn btn-light btn-icon" onClick={install} aria-label="Install app" title="Install app">
        <Download size={18} />
      </button>
    );
  }
  return (
    <button type="button" className="dropdown-item" onClick={install}>
      <Download size={16} aria-hidden="true" /> Install app
    </button>
  );
}
