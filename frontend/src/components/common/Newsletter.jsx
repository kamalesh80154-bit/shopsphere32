
import { useState } from 'react';
import { Mail, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

function Newsletter() {

  const [email, setEmail] = useState('');

  function handleSubscribe(event) {

    event.preventDefault();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
      toast.error('Please enter a valid email address');
      return;
    }

    toast.success('Email validated successfully!', {
      description: 'Newsletter subscription will be available soon.'
    });

    setEmail('');
  }

  return (
    <section className="relative overflow-hidden bg-blue-600 rounded-3xl p-8 md:p-12">

      {/* Decorative Background */}
      <div
        aria-hidden="true"
        className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white opacity-10 pointer-events-none"
      />

      <div className="relative grid grid-cols-1 lg:grid-cols-2 items-center gap-8">

        {/* Newsletter Content */}
        <div>

          <div className="flex items-center gap-3 mb-4">
            <Mail size={32} className="text-white" />

            <span className="text-blue-100 text-sm font-bold tracking-widest uppercase">
              ShopSphere Newsletter
            </span>
          </div>

          <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-3">
            Stay in the Loop
          </h2>

          <p className="text-blue-100">
            Get exclusive offers, new arrivals and exciting
            shopping updates delivered to your inbox.
          </p>

        </div>

        {/* Subscription Form */}
        <form
          onSubmit={handleSubscribe}
          noValidate
          className="flex flex-col sm:flex-row gap-3"
        >

          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email address"
            aria-label="Newsletter email address"
            autoComplete="email"
            required
            className="w-full min-w-0 flex-1 bg-white text-slate-900 rounded-xl px-5 py-4 outline-none focus:ring-4 focus:ring-blue-300"
          />

          <button
            type="submit"
            className="flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-bold px-6 py-4 rounded-xl transition-colors"
          >
            Subscribe
            <ArrowRight size={18} />
          </button>

        </form>

      </div>

    </section>
  );
}

export default Newsletter;
