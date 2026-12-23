import { useState } from 'react';

/** The latest value that was not null, so a closing sheet keeps its contents while it slides away. */
export function useLast<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
