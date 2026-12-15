import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    // Keep error visible in console for diagnostics while presenting a clean recovery screen
    console.error('LudoCrown boundary caught error:', error);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl bg-[#111111] border border-white/[0.1] p-7 text-center space-y-5 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-[#1A0D10] border border-rose-500/25 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-medium text-white">
                Something went wrong
              </h1>
              <p className="font-body text-sm text-[#A1A1AA] leading-relaxed">
                {this.state.message}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white font-ui font-medium text-xs sm:text-sm transition-colors cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
