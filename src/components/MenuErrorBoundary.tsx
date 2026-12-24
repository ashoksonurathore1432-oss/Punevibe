import React from 'react';
import { AlertTriangle, LayoutList, RefreshCw } from 'lucide-react';

interface MenuErrorBoundaryProps {
  children: React.ReactNode;
  onFallbackToList?: () => void;
}

interface MenuErrorBoundaryState {
  hasError: boolean;
}

export class MenuErrorBoundary extends React.Component<
  MenuErrorBoundaryProps,
  MenuErrorBoundaryState
> {
  constructor(props: MenuErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): MenuErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('3D Menu render error caught by boundary:', error);
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-[#C9A25E]/30 bg-[#1B1714] px-6 py-14 text-center max-w-xl mx-auto">
          <AlertTriangle className="w-10 h-10 text-[#DFBF83] mx-auto mb-3" strokeWidth={1.6} />
          <h2 className="font-serif text-2xl font-semibold text-[#F5EFE6]">
            3D Menu View Unavailable
          </h2>
          <p className="text-sm text-[#C8B9A6] mt-2 leading-relaxed">
            Your browser had trouble displaying the 3D menu animation. You can browse the complete menu and order smoothly in Quick List view, or try reloading the 3D book.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {this.props.onFallbackToList && (
              <button
                type="button"
                onClick={this.props.onFallbackToList}
                className="inline-flex items-center gap-2 rounded-lg bg-[#C9A25E] px-5 py-2.5 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] transition-colors"
              >
                <LayoutList className="w-4 h-4" />
                Open Full Menu List
              </button>
            )}
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-2 rounded-lg border border-[#C9A25E]/35 bg-[#141210] px-5 py-2.5 text-sm font-medium text-[#DFBF83] hover:bg-[#241E19] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Retry 3D Book
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
