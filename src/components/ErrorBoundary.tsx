import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: 24,
          fontFamily: 'system-ui, sans-serif',
          textAlign: 'center',
          color: '#333',
        }}>
          <h2>Произошла ошибка</h2>
          <pre style={{
            fontSize: 12,
            color: '#c62828',
            whiteSpace: 'pre-wrap',
            maxWidth: 600,
            margin: '0 auto',
          }}>
            {this.state.error?.message}
          </pre>
          <p style={{ fontSize: 14, color: '#666', marginTop: 16 }}>
            Проверьте консоль браузера (F12) для деталей
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
