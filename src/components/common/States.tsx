import type { ReactNode } from 'react';
import type { ApiError } from '@/services/http';
import { cn } from '@/lib/cn';
import { objectImage, type ObjectName } from '@/lib/objects';
import { Button } from './Button';

export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden className={cn('animate-[shimmer_1.6s_ease-in-out_infinite] rounded-[28px] bg-surface', className)} />
);

/** Nothing here yet, so the object is still bare plaster. */
export function EmptyState({ object = 'target', title, children, action, className }: { object?: ObjectName; title: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-x-10 gap-y-5 py-6 text-center sm:flex-row sm:text-left', className)}>
      <img src={objectImage(object, 'blank')} alt="" loading="lazy" className="-my-4 size-44 shrink-0 dark-plaster" />
      <div className="grid max-w-[44ch] justify-items-center gap-2 sm:justify-items-start">
        <h3 className="firm text-title">{title}</h3>
        <p className="text-muted">{children}</p>
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

/** Shows a resource in whichever state it is in. Data already on screen survives a failed refresh. */
export function Resource<T>({ resource, skeleton, children }: { resource: { data?: T; error?: ApiError; retry: () => void }; skeleton: ReactNode; children: (data: T) => ReactNode }) {
  const { data, error, retry } = resource;
  if (data !== undefined) {
    return (
      <>
        {error && (
          <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-control bg-surface px-5 py-3 text-label">
            <span>This may be out of date. {error.message}</span>
            <Button size="sm" variant="secondary" onClick={retry}>Try again</Button>
          </div>
        )}
        {children(data)}
      </>
    );
  }
  if (error) {
    return (
      <EmptyState object="lifebuoy" title={error.status === 404 ? 'Nothing here' : 'This did not load'} action={error.status !== 404 && <Button variant="secondary" onClick={retry}>Try again</Button>}>
        {error.message}
      </EmptyState>
    );
  }
  return <div aria-busy="true" aria-label="Loading">{skeleton}</div>;
}
