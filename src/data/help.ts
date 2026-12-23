export interface HelpTopic {
  question: string;
  answer: string;
  link?: { to: string; label: string };
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    question: 'Is any of this money real?',
    answer: 'No. Every balance, payment, refund, cashback and subscription is a simulation. No bank account is connected and no real money is held or moved.',
  },
  {
    question: 'What does unallocated mean?',
    answer: 'It is money in your wallet that is not in a pocket yet. Your wallet balance is always the total of your pockets plus the unallocated amount.',
    link: { to: '/pockets', label: 'Open pockets' },
  },
  {
    question: 'What happens when a payment is pending?',
    answer: 'Nothing leaves your pocket until the payment succeeds. Open it in History to approve or decline it. If you have spent the money in the meantime, the payment fails and tells you why.',
    link: { to: '/history', label: 'Open history' },
  },
  {
    question: 'How do refunds work?',
    answer: 'Open a successful payment in History and choose the refund button. The full amount returns to the pocket it came from. Cashback, DreamCoins and unused vouchers from that purchase are taken back.',
    link: { to: '/history', label: 'Open history' },
  },
  {
    question: 'How do I earn DreamCoins?',
    answer: 'Reach 10%, 25%, 50%, 75% and 100% of a goal, finish challenges, save several days in a row, or make demo purchases. Each milestone pays once per goal. DreamCoins are points, not money.',
    link: { to: '/rewards', label: 'Open rewards' },
  },
  {
    question: 'What happens to my goals if Plus ends?',
    answer: 'You keep all of them, and you can go on saving into each one. The Free limit applies only when you add a goal or resume a paused one.',
    link: { to: '/profile/membership', label: 'Open membership' },
  },
  {
    question: 'I forgot my password. Can I reset it?',
    answer: 'Not in this prototype. Resetting a password needs an email service, and DreamPocket uses none. You can create another account, or explore the demo account.',
  },
];
