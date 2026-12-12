
import {
  Link,
  useSearchParams
} from 'react-router-dom';

import {
  Construction,
  ArrowLeft
} from 'lucide-react';

import {
  motion,
  useReducedMotion
} from 'motion/react';

import { categoryLinks } from '../data/navigationData';

function ComingSoonPage({ title }) {

  const [searchParams] = useSearchParams();

  const reduceMotion = useReducedMotion();

  const category = searchParams.get('category');
  const search = searchParams.get('search');
  const deals = searchParams.get('deals');

  const categoryName = categoryLinks.find(
    (item) => item.slug === category
  )?.name || category;

  return (
    <section className="min-h-[65vh] flex items-center justify-center px-4 py-16">

      <motion.div
        initial={{
          opacity: reduceMotion ? 1 : 0,
          y: reduceMotion ? 0 : 20
        }}
        animate={{
          opacity: 1,
          y: 0
        }}
        transition={{
          duration: reduceMotion ? 0 : 0.4
        }}
        className="max-w-xl w-full bg-white border border-slate-200 rounded-3xl shadow-sm p-8 md:p-12 text-center"
      >

        <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">

          <Construction
            size={44}
            className="text-blue-600"
          />

        </div>

        <span className="inline-block bg-orange-100 text-orange-700 text-xs font-bold px-4 py-2 rounded-full mb-5">
          UNDER DEVELOPMENT
        </span>

        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4">
          {title}
        </h1>

        <p className="text-slate-500 mb-6">
          We're working on this section to bring you
          a better shopping experience.
        </p>

        {(category || search || deals === 'true') && (

          <div className="bg-slate-50 rounded-xl p-5 mb-6 text-left space-y-2">

            <h3 className="font-bold text-slate-900">
              Navigation Details
            </h3>

            {category && (
              <p className="text-sm text-slate-600">
                Category: {categoryName}
              </p>
            )}

            {search && (
              <p className="text-sm text-slate-600">
                Search keyword: {search}
              </p>
            )}

            {deals === 'true' && (
              <p className="text-sm text-slate-600">
                Filter: Exclusive Deals
              </p>
            )}

          </div>

        )}

        <Link
          to="/"
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-xl font-semibold transition-colors"
          style={{ color: '#FFFFFF' }}
        >

          <ArrowLeft size={19} />

          Back to Homepage

        </Link>

      </motion.div>

    </section>
  );
}

export default ComingSoonPage;
