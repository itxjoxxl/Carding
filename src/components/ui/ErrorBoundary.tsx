import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export default class ErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  constructor(props: React.PropsWithChildren) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[ErrorBoundary] render error', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-felt flex flex-col items-center justify-center px-6 text-center text-white">
          <div className="text-5xl mb-4">🛠️</div>
          <h1 className="text-2xl font-bold font-ui mb-2">Something went wrong</h1>
          <p className="text-white/60 font-ui mb-5 max-w-sm">
            A screen crashed while rendering. Reload the page to recover.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-5 py-3 rounded-2xl bg-yellow-500 text-yellow-900 font-bold font-ui"
          >
            Reload App
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
