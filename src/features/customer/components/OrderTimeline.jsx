import { Check, XCircle } from 'lucide-react';

const STEPS = [
  { status: 'new', label: 'Order Received' },
  { status: 'accepted', label: 'Accepted' },
  { status: 'preparing', label: 'Preparing' },
  { status: 'ready', label: 'Ready' },
  { status: 'served', label: 'Served' },
];

const timeOf = (history, status) => {
  const event = history.find((h) => h.status === status);
  return event ? new Date(event.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : null;
};

/** Vertical progress tracker (DESIGN.md §12). */
export default function OrderTimeline({ status, history = [] }) {
  if (status === 'cancelled') {
    return (
      <div className="rm-timeline-cancelled" role="status">
        <XCircle size={20} aria-hidden="true" />
        <div>
          <div className="fw-semibold">Order cancelled</div>
          <div className="rm-text-sm">Please speak to a staff member if you have questions.</div>
        </div>
      </div>
    );
  }

  // "completed" means everything is done, so all steps are complete.
  const currentIndex = status === 'completed' ? STEPS.length - 1 : STEPS.findIndex((s) => s.status === status);

  return (
    <ol className="rm-timeline">
      {STEPS.map((step, index) => {
        const state = index < currentIndex || status === 'completed' ? 'done' : index === currentIndex ? 'current' : 'todo';
        const time = timeOf(history, step.status);
        return (
          <li key={step.status} className={`rm-timeline-step is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="rm-timeline-dot" aria-hidden="true">
              {state !== 'todo' && <Check size={13} strokeWidth={3} />}
            </span>
            <span className="rm-timeline-label">{step.label}</span>
            {time && state !== 'todo' && <span className="rm-timeline-time">{time}</span>}
          </li>
        );
      })}
    </ol>
  );
}
