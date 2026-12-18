// Loads Razorpay's Checkout.js only when someone actually clicks "Buy".
let promise = null;

export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = resolve;
      script.onerror = () => {
        promise = null;
        reject(new Error('Could not load Razorpay. Check your internet connection.'));
      };
      document.body.appendChild(script);
    });
  }
  return promise;
}
