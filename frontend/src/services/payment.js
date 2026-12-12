import { ecommerceApi as api, apiRequest } from './api';
export async function pay(orderId, session) {
  if (!session?.keyId)
    session = (await apiRequest('/payments/create-order', { method: 'POST', body: { orderId } }))
      .data;
  if (!session.keyId?.startsWith('rzp_test_')) throw Error('Razorpay test checkout is unavailable');
  if (!window.Razorpay)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = resolve;
      script.onerror = () => reject(Error('Payment window unavailable. Retry from your orders.'));
      document.head.append(script);
    });
  return new Promise((resolve, reject) => {
    let done = false;
    const checkout = new window.Razorpay({
      name: 'ShopSphere',
      key: session.keyId,
      amount: session.amountPaise,
      currency: 'INR',
      order_id: session.providerOrderId,
      retry: { enabled: false },
      modal: {
        ondismiss: () => {
          if (!done) {
            done = true;
            resolve('Payment cancelled. Check the order before retrying.');
          }
        },
      },
      handler: async (result) => {
        if (done) return;
        done = true;
        try {
          await api.checkout.verifyPayment({
            orderId,
            razorpayOrderId: session.providerOrderId,
            razorpaySignature: result.razorpay_signature,
            razorpayPaymentId: result.razorpay_payment_id,
          });
          resolve('Payment verification completed');
        } catch (e) {
          reject(e);
        }
      },
    });
    checkout.on('payment.failed', async () => {
      if (done) return;
      done = true;
      try {
        await api.checkout.failPayment({
          orderId,
          razorpayOrderId: session.providerOrderId,
          reason: 'Gateway reported failure',
        });
        resolve('Payment failed');
      } catch (e) {
        reject(e);
      }
    });
    checkout.open();
  });
}
