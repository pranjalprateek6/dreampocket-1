import { Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { applyTheme, shownTheme } from '@/lib/theme';
import { account } from '@/services/customer';
import type { ApiError } from '@/services/http';

const hidden = { opacity: 0, scale: 0.25, filter: 'blur(4px)' };
const shown = { opacity: 1, scale: 1, filter: 'blur(0px)' };

/** Switches at once, then saves the choice to the account. */
export function ThemeToggle() {
  const { user, setUser } = useAuth();
  const [theme, setTheme] = useState(shownTheme);
  const next = theme === 'dark' ? 'light' : 'dark';
  const Icon = theme === 'dark' ? Sun : Moon;

  const change = async () => {
    applyTheme(next);
    setTheme(next);
    try {
      setUser(await account.updateProfile({ theme: next }));
    } catch (error) {
      applyTheme(user!.theme);
      setTheme(shownTheme());
      toast.error((error as ApiError).message);
    }
  };

  return (
    <button type="button" aria-label={`Use the ${next} theme`} title={`Use the ${next} theme`} onClick={change} className="grid size-11 place-items-center rounded-full text-ink transition-[background-color,scale] duration-150 hover:bg-raised active:scale-[0.96]">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={theme} initial={hidden} animate={shown} exit={hidden} transition={{ type: 'spring', duration: 0.3, bounce: 0 }}>
          <Icon size={22} aria-hidden />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
