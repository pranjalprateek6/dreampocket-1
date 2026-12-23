import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { auth } from '@/services/customer';
import type { ApiError } from '@/services/http';

export function useDemoLogin() {
  const { signedIn } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const enter = useCallback(async () => {
    setBusy(true);
    try {
      signedIn(await auth.demo());
      navigate('/home', { replace: true });
    } catch (error) {
      toast.error((error as ApiError).message);
      setBusy(false);
    }
  }, [navigate, signedIn]);
  return { enter, busy };
}
