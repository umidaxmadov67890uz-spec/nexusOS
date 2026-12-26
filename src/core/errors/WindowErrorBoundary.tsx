import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';

interface WindowErrorBoundaryProps {
  appTitle: string;
  onCloseWindow?: () => void;
  children: ReactNode;
}

interface WindowErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Isolates runtime crashes inside an individual Nexus OS window
 * so the rest of the desktop environment stays functional.
 */
export class WindowErrorBoundary extends Component<WindowErrorBoundaryProps, WindowErrorBoundaryState> {
  public state: WindowErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): WindowErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Noma’lum ilova xatoligi',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[Nexus OS] Error inside "${this.props.appTitle}":`, error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center"
        style={{ backgroundColor: 'var(--nx-bg-elevated)', color: 'var(--nx-text-primary)' }}
      >
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full"
          style={{ backgroundColor: 'rgba(220, 38, 38, 0.12)', color: 'var(--nx-danger)' }}
        >
          <AlertTriangle size={24} aria-hidden="true" />
        </div>
        <div className="max-w-sm space-y-1">
          <h2 className="text-base font-semibold">{this.props.appTitle} ilovasida xatolik yuz berdi</h2>
          <p className="text-xs break-words" style={{ color: 'var(--nx-text-secondary)' }}>
            {this.state.errorMessage}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--nx-accent)',
              color: 'var(--nx-accent-contrast)',
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Qayta yuklash
          </button>
          {this.props.onCloseWindow && (
            <button
              type="button"
              onClick={this.props.onCloseWindow}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--nx-bg-subtle)',
                color: 'var(--nx-text-primary)',
              }}
            >
              <X size={14} aria-hidden="true" />
              Oynani yopish
            </button>
          )}
        </div>
      </div>
    );
  }
}
