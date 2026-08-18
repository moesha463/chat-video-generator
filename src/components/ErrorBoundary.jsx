import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled render error:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="h-screen w-screen flex items-center justify-center bg-[#0b0b0d] text-white p-6">
          <div className="max-w-md text-center space-y-4">
            <AlertTriangle size={36} className="mx-auto text-amber-400" />
            <h1 className="text-lg font-semibold">Что-то пошло не так</h1>
            <p className="text-sm text-white/50">
              Приложение столкнулось с неожиданной ошибкой. Сценарий и настройки не сохраняются между
              перезагрузками — если это важно, сначала попробуйте экспортировать сценарий в JSON.
            </p>
            <button
              onClick={this.handleReload}
              className="bg-accent hover:bg-accent/80 transition-colors rounded-xl px-5 py-2.5 text-sm font-medium"
            >
              Перезагрузить страницу
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
