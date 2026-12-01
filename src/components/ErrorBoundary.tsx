import React from 'react';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let details = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message);
      if (parsed && parsed.error) {
        details = `${parsed.error} (${parsed.operationType} -> ${parsed.path || 'unknown'})`;
      }
    } catch {
      // Plain text message
    }

    return (
      <div className="min-h-screen bg-[#FAFAFB] text-[#111113] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <h1 className="text-xl font-bold text-[#111113]">Pink Box Ain Zerga — تنبيه النظام</h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            حدث خطأ أثناء الاتصال بقاعدة بيانات Cloud Firestore ({FIREBASE_PROJECT_ID}).
          </p>
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-xs font-mono text-zinc-700 break-all">
            {details}
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full min-h-[44px] bg-[#111113] text-white rounded-xl text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            إعادة تحميل الصفحة / Recharger
          </button>
        </div>
      </div>
    );
  }
}
