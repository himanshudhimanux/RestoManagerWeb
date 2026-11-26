const loaded = new Map();

/** Loads an external script once (e.g. Razorpay Checkout, which must come from Razorpay's CDN). */
export default function loadScript(src) {
  if (!loaded.has(src)) {
    loaded.set(
      src,
      new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = resolve;
        script.onerror = () => {
          loaded.delete(src);
          reject(new Error('Could not load the payment window. Check your connection and try again.'));
        };
        document.body.appendChild(script);
      }),
    );
  }
  return loaded.get(src);
}
