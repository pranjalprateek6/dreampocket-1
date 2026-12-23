import { Route, Routes } from 'react-router';
import { AdminShell } from '@/components/admin/AdminShell';
import { ButtonLink } from '@/components/common/Button';
import { EmptyState } from '@/components/common/States';
import { AdminCashbackPage } from './Cashback';
import { AdminChallenges } from './Challenges';
import { AdminGoals } from './Goals';
import { AdminMembership } from './Membership';
import { AdminOffers } from './Offers';
import { AdminHome } from './Overview';
import { AdminRewards } from './Rewards';
import { AdminTransactions } from './Transactions';
import { AdminUsers } from './Users';

/** Loaded only for administrators. The API checks the role again on every request. */
export default function AdminApp() {
  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route index element={<AdminHome />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="goals" element={<AdminGoals />} />
        <Route path="transactions" element={<AdminTransactions />} />
        <Route path="cashback" element={<AdminCashbackPage />} />
        <Route path="offers" element={<AdminOffers />} />
        <Route path="rewards" element={<AdminRewards />} />
        <Route path="challenges" element={<AdminChallenges />} />
        <Route path="membership" element={<AdminMembership />} />
        <Route path="*" element={<EmptyState object="suitcase" title="This page does not exist" action={<ButtonLink to="/admin">Go to Overview</ButtonLink>}>The address may have a typo.</EmptyState>} />
      </Route>
    </Routes>
  );
}
