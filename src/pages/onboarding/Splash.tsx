import { LogoMark } from '@/components/common/Logo';

/** The pocket fills once while the session loads. */
export function Splash() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center px-6">
      <div className="grid justify-items-center text-center">
        <LogoMark size={148} animated />
        <p className="loud mt-9 text-page">DreamPocket</p>
        <p className="mt-4 text-title text-muted">Save for what matters. Spend with purpose.</p>
        <span className="sr-only">Loading DreamPocket</span>
      </div>
    </div>
  );
}
