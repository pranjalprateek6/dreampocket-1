import { Component, type ReactNode } from 'react';
import { Button } from './Button';
import { Logo } from './Logo';

/** The last line of defence: a fault in one screen shows a way out, not a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="mx-auto grid min-h-dvh max-w-md content-center justify-items-start gap-7 px-6">
        <Logo />
        <div className="grid gap-3">
          <h1 className="firm text-figure">This screen stopped working</h1>
          <p className="text-muted">Your balances are saved on the server. Reload to carry on from where you were.</p>
        </div>
        <Button onClick={() => window.location.reload()}>Reload DreamPocket</Button>
      </main>
    );
  }
}
