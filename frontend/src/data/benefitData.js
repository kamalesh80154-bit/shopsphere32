import { Truck, ShieldCheck, RefreshCw, Headset } from 'lucide-react';

const benefitData = [
  {
    id: 1,
    title: 'Delivery',
    description: 'Rates shown in your cart',
    icon: Truck,
    background: '#DBEAFE',
    iconColor: '#2563EB',
  },
  {
    id: 2,
    title: 'Secure Payments',
    description: 'Safe and protected transactions',
    icon: ShieldCheck,
    background: '#DCFCE7',
    iconColor: '#16A34A',
  },
  {
    id: 3,
    title: 'Order tracking',
    description: 'Follow shipment updates',
    icon: RefreshCw,
    background: '#FFEDD5',
    iconColor: '#EA580C',
  },
  {
    id: 4,
    title: 'Saved addresses',
    description: 'Manage delivery details',
    icon: Headset,
    background: '#EDE9FE',
    iconColor: '#7C3AED',
  },
];

export default benefitData;
