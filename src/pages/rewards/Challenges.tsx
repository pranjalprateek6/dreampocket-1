import type { ChallengeView, MembershipView } from '@shared/types';
import { PageHeader, Section } from '@/components/common/Page';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { ChallengeCard } from '@/components/rewards/ChallengeCard';
import { useResource } from '@/hooks/useResource';

export function Challenges() {
  const challenges = useResource<ChallengeView[]>('/challenges');
  const membership = useResource<MembershipView>('/membership');
  const isPlus = membership.data?.plan.id === 'plus';
  return (
    <>
      <PageHeader title="Saving challenges" back={{ to: '/rewards', label: 'Rewards' }} description="Join one, save as usual, and progress is tracked for you." />
      <Resource resource={challenges} skeleton={<div className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-48" /><Skeleton className="h-48" /></div>}>
        {(list) => {
          const groups = [
            { title: 'In progress', items: list.filter((c) => c.enrolment?.status === 'active') },
            { title: 'Ready to join', items: list.filter((c) => !c.enrolment || c.enrolment.status === 'expired') },
            { title: 'Complete', items: list.filter((c) => c.enrolment?.status === 'completed') },
          ].filter((g) => g.items.length > 0);
          if (groups.length === 0) return <EmptyState object="target" title="No challenges right now">New ones will appear here when they start.</EmptyState>;
          return (
            <div className="grid gap-16">
              {groups.map((g) => (
                <Section key={g.title} title={g.title}>
                  <ul className="grid gap-x-24 lg:grid-cols-2">{g.items.map((c) => <li key={c.id} className="border-t border-line py-7"><ChallengeCard challenge={c} isPlus={isPlus} /></li>)}</ul>
                </Section>
              ))}
            </div>
          );
        }}
      </Resource>
    </>
  );
}
