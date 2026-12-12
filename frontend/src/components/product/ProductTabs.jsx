import Reviews from './Reviews';

import { useState } from 'react';

import { FileText, ListChecks, Star, CheckCircle2, MessageSquare } from 'lucide-react';

import { motion, AnimatePresence, useReducedMotion } from 'motion/react';

function ProductTabs({ product, details }) {
  const [activeTab, setActiveTab] = useState('description');

  const reduceMotion = useReducedMotion();

  // Available product tabs
  const tabs = [
    {
      id: 'description',
      label: 'Description',
      icon: FileText,
    },
    {
      id: 'specifications',
      label: 'Specifications',
      icon: ListChecks,
    },
    {
      id: 'reviews',
      label: 'Reviews',
      icon: Star,
    },
  ];

  // Product specifications
  const specifications = Object.entries(details?.specifications || {});

  // Keyboard navigation between tabs
  function handleTabKeyDown(event, index) {
    let nextIndex;

    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    } else {
      return;
    }

    event.preventDefault();

    setActiveTab(tabs[nextIndex].id);

    document.getElementById(`product-tab-${tabs[nextIndex].id}`)?.focus();
  }

  return (
    <section className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden mt-12">
      {/* Section Heading */}
      <div className="px-5 md:px-8 pt-8">
        <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">Product Details</h2>

        <p className="text-slate-500 mt-2">Everything you need to know about this product.</p>
      </div>

      {/* Tab Navigation */}
      <div
        role="tablist"
        aria-label="Product information"
        className="flex overflow-x-auto border-b border-slate-200 mt-6 px-3 md:px-8"
      >
        {tabs.map((tab, index) => {
          const Icon = tab.icon;

          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              id={`product-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`product-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`relative shrink-0 flex items-center justify-center gap-2 px-4 md:px-7 py-4 font-semibold whitespace-nowrap transition-colors ${
                isActive ? 'text-blue-600' : 'text-slate-500 hover:text-blue-600'
              }`}
            >
              <Icon size={19} />

              {tab.label}

              {tab.id === 'reviews' && (
                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
                  {product.reviews}
                </span>
              )}

              {isActive && (
                <motion.div
                  layoutId={reduceMotion ? undefined : 'product-tab-indicator'}
                  className="absolute bottom-0 left-0 right-0 h-1 bg-blue-600 rounded-t-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Animated Tab Content */}
      <div className="p-5 md:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            id={`product-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`product-tab-${activeTab}`}
            tabIndex={0}
            initial={{
              opacity: 0,
              y: reduceMotion ? 0 : 10,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            exit={{
              opacity: 0,
              y: reduceMotion ? 0 : -10,
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.25,
            }}
          >
            {/* Description Tab */}
            {activeTab === 'description' && (
              <div>
                <h3 className="text-xl font-bold text-slate-900 mb-4">Product Overview</h3>

                <p className="text-slate-600 leading-relaxed mb-8">
                  {details?.description || product.description || 'No description provided.'}
                </p>

                {details?.features?.length > 0 && (
                  <>
                    <h3 className="text-xl font-bold text-slate-900 mb-5">Key Features</h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {details.features.map((feature, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-xl p-4"
                        >
                          <CheckCircle2 size={22} className="text-green-600 shrink-0" />

                          <span className="text-slate-700 font-medium">{feature}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Specifications Tab */}
            {activeTab === 'specifications' && (
              <div>
                <h3 className="text-xl font-bold text-slate-900 mb-5">Technical Specifications</h3>

                {specifications.length > 0 ? (
                  <div className="border border-slate-200 rounded-2xl overflow-hidden">
                    <table className="w-full text-sm">
                      <tbody>
                        {specifications.map(([name, value], index) => (
                          <tr
                            key={name}
                            className={`border-b last:border-b-0 border-slate-200 ${
                              index % 2 === 0 ? 'bg-slate-50' : 'bg-white'
                            }`}
                          >
                            <th
                              scope="row"
                              className="w-2/5 text-left align-top px-4 md:px-6 py-4 font-semibold text-slate-800"
                            >
                              {name}
                            </th>

                            <td className="px-4 md:px-6 py-4 text-slate-600 break-words">
                              {value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-slate-500">No specifications provided.</p>
                )}
              </div>
            )}

            {/* Reviews Tab */}
            {activeTab === 'reviews' && (
              <div>
                <h3 className="text-xl font-bold text-slate-900 mb-6">
                  Customer Ratings & Reviews
                </h3>

                {/* Rating Summary */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 text-center">
                  <p className="text-5xl font-extrabold text-slate-900">
                    {product.rating}

                    <span className="text-xl text-slate-400">/5</span>
                  </p>

                  <div
                    aria-label={`Rated ${product.rating} out of 5`}
                    className="flex items-center justify-center gap-1 mt-4"
                  >
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        size={25}
                        aria-hidden="true"
                        className={
                          index < Math.round(product.rating)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }
                      />
                    ))}
                  </div>

                  <p className="text-slate-600 mt-3">{product.reviews} reviews</p>

                  <p className="text-xs text-slate-500 mt-2">Demo rating information</p>
                </div>

                {/* Customer Reviews Placeholder */}
                <div className="flex flex-col items-center justify-center text-center py-12">
                  <div className="w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center mb-5">
                    <MessageSquare size={36} className="text-blue-600" />
                  </div>

                  <h4 className="text-xl font-bold text-slate-900 mb-2">Customer reviews</h4>

                  <Reviews id={product.id} />
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

export default ProductTabs;
