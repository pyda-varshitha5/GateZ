import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorText: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorText: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorText: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error): void {
    console.error('GateZ UI ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F7FC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6E1F2] rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#FDECEC] text-[#C03E3E] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#242234] mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-[#777486] mb-6 leading-relaxed">
              We hit an unexpected issue while loading this screen. Your saved progress remains safe in Firebase.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload GateZ
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
