import { Component, type ReactNode } from 'react';

/**
 * Catches a failed lazy chunk (e.g. after a deploy the old hashed file is gone) and shows a reload prompt
 * instead of blanking the whole app.
 */
export class ChunkBoundary extends Component<{ fallback: (reload: () => void) => ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback(() => location.reload()) : this.props.children;
  }
}
