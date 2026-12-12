
import BenefitCard from './BenefitCard';
import benefitData from '../../data/benefitData';

function CustomerBenefits() {
  return (
    <section className="max-w-7xl mx-auto px-4 py-16 [content-visibility:auto] [contain-intrinsic-size:auto_420px]">

      {/* Section Heading */}
      <div className="text-center mb-12">

        <span className="text-xs font-bold tracking-widest uppercase text-blue-600">
          The ShopSphere Advantage
        </span>

        <h2 className="text-2xl md:text-4xl font-extrabold text-slate-900 mt-3">
          Why Shop with ShopSphere?
        </h2>

        <p className="text-slate-500 mt-3">
          A better shopping experience, every time.
        </p>

      </div>

      {/* Customer Benefits Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

        {benefitData.map((benefit, index) => (
          <BenefitCard
            key={benefit.id}
            benefit={benefit}
            index={index}
          />
        ))}

      </div>

    </section>
  );
}

export default CustomerBenefits;
