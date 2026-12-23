import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/common/Page';
import { PaintedObject } from '@/components/objects/DreamObject';
import { HELP_TOPICS } from '@/data/help';

export function Help() {
  return (
    <div className="mx-auto max-w-[860px]">
      <PageHeader title="Help and support" back={{ to: '/profile', label: 'Profile' }} />
      <div className="divide-y divide-line border-y border-line">
        {HELP_TOPICS.map((topic) => (
          <details key={topic.question} className="group">
            <summary className="flex min-h-[76px] list-none items-center justify-between gap-6 rounded-control py-4 text-title font-[650] [&::-webkit-details-marker]:hidden">
              {topic.question}
              <ChevronDown size={22} className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
            </summary>
            <div className="max-w-[64ch] pb-7 text-muted">
              <p>{topic.answer}</p>
              {topic.link && <Link to={topic.link.to} className="mt-4 inline-block font-[650] text-ink underline decoration-field-line hover:decoration-ink">{topic.link.label}</Link>}
            </div>
          </details>
        ))}
      </div>
      <p className="mt-9 max-w-[64ch] text-muted">This is a prototype, so there is no support team behind it. If something looks wrong in the demo account, resetting the demo data from your profile puts it right.</p>
    </div>
  );
}

const ABOUT = [
  { title: 'What it is', text: 'DreamPocket keeps the money for each goal in a pocket of its own. When you buy something, you choose the pocket it comes from, so one dream never pays for another.', object: 'house', tone: 'plum' },
  { title: 'What it is not', text: 'It is not a bank, a wallet or a payment service. Balances, payments, refunds, cashback, vouchers and subscriptions are all simulated. DreamPocket holds no funds, connects to no bank and asks for no PAN, Aadhaar or KYC.', object: 'lifebuoy', tone: 'sky' },
  { title: 'How it is built', text: 'Entirely with free and open-source software, including React, Express and PostgreSQL. The objects were modelled and rendered for this app. Brand names in Deals are examples only and imply no partnership.', object: 'camera', tone: 'coral' },
] as const;

export function About() {
  return (
    <>
      <PageHeader title="About DreamPocket" back={{ to: '/profile', label: 'Profile' }} description="Save for what matters. Spend with purpose." />
      <div className="bleed">
        {ABOUT.map(({ title, text, object, tone }, i) => (
          <section key={title} data-tone={tone} className="field">
            <div className={`mx-auto grid max-w-[1320px] items-center gap-x-12 px-5 pt-10 sm:grid-cols-2 sm:px-8 sm:py-6 lg:px-12 ${i % 2 ? 'sm:[&>span]:order-first' : ''}`}>
              <div><h2 className="loud text-page">{title}</h2><p className="mt-5 max-w-[46ch] text-body lg:text-title lg:leading-snug">{text}</p></div>
              <PaintedObject name={object} className="mx-auto w-[min(100%,480px)]" />
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
