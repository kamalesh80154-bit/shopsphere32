export function toPaise(rupees) {
  if (rupees === null || rupees === undefined || Number.isNaN(Number(rupees))) {
    throw new TypeError(`Invalid monetary amount: ${rupees}`);
  }
  return Math.round(Number(rupees) * 100);
}

export function toRupees(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

export function calculateBps(amountPaise, bps) {
  const base = Number(amountPaise || 0);
  const rate = Number(bps || 0);
  return Math.round((base * rate) / 10000);
}

export function formatMoney(paise, currency = "INR") {
  const amountPaise = Math.trunc(Number(paise || 0));
  return {
    amountPaise,
    amount: toRupees(amountPaise),
    currency,
  };
}
