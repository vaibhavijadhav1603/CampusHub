import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { createOrder, verifyPayment } from '../api/payments';
import { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { loadRazorpay } from '../utils/loadRazorpay';
import { formatPrice } from '../utils/format';
import DemoCheckout from './DemoCheckout';

// Flow: our server creates an order -> a checkout collects the payment ->
// our server verifies the signature and enrolls the student.
// The checkout is Razorpay's popup, or our DemoCheckout when the server is in demo mode.
export default function BuyButton({ course }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [demoOrder, setDemoOrder] = useState(null);

  // Same for both checkouts: verify on our server, then go to the course.
  async function handlePaid(response) {
    await verifyPayment(response);
    queryClient.invalidateQueries({ queryKey: ['course', course.slug] });
    queryClient.invalidateQueries({ queryKey: ['my-enrollments'] });
    toast.success('Payment successful - welcome to the course!');
    navigate(`/learn/${course.slug}`);
  }

  function openRazorpay(order) {
    const checkout = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amountInPaise,
      currency: order.currency,
      name: 'CampusHub',
      description: order.courseTitle,
      prefill: { name: user.name, email: user.email },
      theme: { color: '#4f46e5' },
      handler: async (response) => {
        try {
          await handlePaid(response);
        } catch (err) {
          toast.error(getErrorMessage(err, 'Payment could not be verified'));
        } finally {
          setBusy(false);
        }
      },
      modal: { ondismiss: () => setBusy(false) },
    });

    checkout.on('payment.failed', (res) => {
      toast.error(res.error?.description || 'Payment failed');
      setBusy(false);
    });
    checkout.open();
  }

  async function handleBuy() {
    setBusy(true);
    try {
      const order = await createOrder(course.id);
      if (order.mode === 'demo') {
        setDemoOrder(order);
        return;
      }
      await loadRazorpay();
      openRazorpay(order);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <button className="btn-primary w-full" disabled={busy} onClick={handleBuy}>
        {busy ? 'Processing...' : `Buy now for ${formatPrice(course.priceInPaise)}`}
      </button>
      {demoOrder && (
        <DemoCheckout
          order={demoOrder}
          onPaid={handlePaid}
          onClose={() => {
            setDemoOrder(null);
            setBusy(false);
          }}
        />
      )}
    </>
  );
}
