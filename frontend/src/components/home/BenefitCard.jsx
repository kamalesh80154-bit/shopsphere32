
function BenefitCard({ benefit }) {
  const Icon = benefit.icon;

  return (
    <article className="group flex flex-col items-center text-center bg-white border border-slate-200 rounded-2xl p-8 shadow-sm hover:shadow-lg motion-safe:hover:-translate-y-1.5 transition-all duration-300">
      {/* Benefit Icon */}
      <div
        className="w-20 h-20 rounded-full flex items-center justify-center mb-6 motion-safe:group-hover:scale-110 transition-transform duration-300"
        style={{
          backgroundColor: benefit.background,
          color: benefit.iconColor,
        }}
      >
        <Icon size={36} strokeWidth={1.8} />
      </div>

      {/* Benefit Title */}
      <h3 className="text-lg font-bold text-slate-900 mb-2">{benefit.title}</h3>

      {/* Benefit Description */}
      <p className="text-sm text-slate-500 leading-relaxed">{benefit.description}</p>
    </article>
  );
}

export default BenefitCard;
