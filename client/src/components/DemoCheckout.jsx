import { useState } from 'react';
import Modal from './Modal';
import { demoPay } from '../api/payments';
import { getErrorMessage } from '../api/axios';
import { formatPrice } from '../utils/format';

// Stand-in for Razorpay's popup when the server runs in demo payment mode.
// "Pay" asks the server's demo gateway for a signed payment response, which is
// then verified by the same /payments/verify endpoint real payments use.
export default function DemoCheckout({ order, onPaid, onClose }) {
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');

  async function handlePay() {
    setPaying(true);
    setError('');
    try {
      const response = await demoPay(order.orderId);
      await onPaid(response);
    } catch (err) {
      setError(getErrorMessage(err, 'Payment failed'));
      setPaying(false);
    }
  }

  return (
    <Modal title="Demo checkout" onClose={paying ? () => {} : onClose}>
      <div className="space-y-4">
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Demo payment mode - no real money is charged. Add Razorpay test keys in
          <code className="mx-1">server/.env</code>to use the real Razorpay checkout.
        </div>

        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">You are buying</p>
            <p className="font-semibold text-gray-900">{order.courseTitle}</p>
            <p className="mt-1 font-mono text-xs text-gray-400">{order.orderId}</p>
          </div>
          <p className="text-2xl font-bold text-gray-900">{formatPrice(order.amountInPaise)}</p>
        </div>

        <div className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600">
          💳 Demo card •••• 4111
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={paying} onClick={handlePay}>
            {paying ? 'Processing payment...' : `Pay ${formatPrice(order.amountInPaise)}`}
          </button>
          <button className="btn-secondary" disabled={paying} onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}
