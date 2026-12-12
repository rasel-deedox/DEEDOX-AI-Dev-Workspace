import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface WorkspaceErrorBoundaryProps {
  moduleName: string;
  children: React.ReactNode;
}

interface WorkspaceErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class WorkspaceErrorBoundary extends React.Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  constructor(props: WorkspaceErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error) {
    console.error(`[DEEDOX ErrorBoundary:${this.props.moduleName}]`, error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full w-full flex items-center justify-center p-6 bg-[#030305] text-[#EDEDED]">
          <div className="max-w-md w-full rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-3">
            <div className="flex items-center gap-2.5 text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold">{this.props.moduleName} encountered an issue</span>
            </div>
            <p className="text-[11px] font-mono text-[#8A8F98] break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="px-3 py-1.5 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recover Module</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
