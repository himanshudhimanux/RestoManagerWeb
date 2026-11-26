import { itemOptions } from './orderUi';

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Prints a Kitchen Order Ticket sized for 80 mm thermal printers using the
 * browser print dialog (any printer installed on the device works).
 * All customer-entered text is HTML-escaped.
 */
export function printKot(order, restaurantName) {
  const time = new Date(order.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const items = order.items
    .filter((i) => i.status !== 'cancelled')
    .map((item) => {
      const options = itemOptions(item);
      return `
        <tr><td class="qty">${item.quantity} ×</td><td><strong>${escapeHtml(item.name)}</strong>
          ${options ? `<div class="sub">${escapeHtml(options)}</div>` : ''}
          ${item.instructions ? `<div class="note">» ${escapeHtml(item.instructions)}</div>` : ''}
        </td></tr>`;
    })
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>KOT #${order.orderNumber}</title>
    <style>
      @page { size: 80mm auto; margin: 4mm; }
      * { box-sizing: border-box; }
      body { font-family: 'Courier New', monospace; font-size: 13px; color: #000; margin: 0; width: 72mm; }
      h1 { font-size: 15px; text-align: center; margin: 0 0 2px; }
      .center { text-align: center; }
      .big { font-size: 20px; font-weight: bold; }
      hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
      table { width: 100%; border-collapse: collapse; }
      td { vertical-align: top; padding: 3px 0; }
      .qty { width: 34px; font-weight: bold; }
      .sub { font-size: 12px; }
      .note { font-size: 12px; font-weight: bold; }
      .row { display: flex; justify-content: space-between; }
    </style></head><body>
      <h1>${escapeHtml(restaurantName)}</h1>
      <div class="center">KITCHEN ORDER TICKET</div>
      <hr>
      <div class="row"><span class="big">#${order.orderNumber}</span><span class="big">Table ${escapeHtml(order.tableNumber)}</span></div>
      <div class="row"><span>${escapeHtml(order.customer?.name || '')}</span><span>${escapeHtml(time)}</span></div>
      <hr>
      <table>${items}</table>
      ${order.instructions ? `<hr><div class="note">ORDER NOTE: ${escapeHtml(order.instructions)}</div>` : ''}
      <hr>
      <div class="center sub">Printed ${escapeHtml(new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }))}</div>
    </body></html>`;

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  frame.contentWindow.focus();
  frame.contentWindow.print();
  setTimeout(() => frame.remove(), 1000);
}
