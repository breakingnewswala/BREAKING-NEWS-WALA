import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface BrandConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const BrandConfirmModal: React.FC<BrandConfirmModalProps> = ({
  isOpen,
  title = 'पुष्टि करें — ब्रेकिंग न्यूज़ वाला',
  message,
  confirmLabel = 'हाँ, हटाएं',
  cancelLabel = 'रद्द करें',
  destructive = true,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
      >
        {/* Brand Tri-color Ribbon */}
        <div className="w-full flex h-1.5">
          <div className="flex-1 bg-[#ED1727]" />
          <div className="flex-1 bg-[#FDE900]" />
          <div className="flex-1 bg-[#344FD6]" />
        </div>

        {/* Branded Header */}
        <div className="px-4 py-3 bg-slate-950 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/brand/bnw-logo-transparent.png"
              alt="BNW"
              className="h-6 w-auto object-contain shrink-0"
            />
            <span className="text-xs font-black text-amber-300 truncate">{title}</span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="बंद करें"
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Centered Message Body */}
        <div className="p-5 text-center space-y-3">
          <div
            className={`mx-auto w-12 h-12 rounded-2xl flex items-center justify-center ${
              destructive
                ? 'bg-red-50 text-[#ED1727] border border-red-200'
                : 'bg-amber-50 text-amber-600 border border-amber-200'
            }`}
          >
            {destructive ? (
              <Trash2 className="w-6 h-6" />
            ) : (
              <AlertTriangle className="w-6 h-6" />
            )}
          </div>
          <p className="text-sm font-bold text-slate-800 leading-relaxed">{message}</p>
        </div>

        {/* Centered Action Buttons */}
        <div className="px-5 pb-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black cursor-pointer transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-5 py-2.5 rounded-xl text-white text-xs font-black shadow-md cursor-pointer transition-colors ${
              destructive
                ? 'bg-[#ED1727] hover:bg-red-700'
                : 'bg-[#344FD6] hover:bg-blue-700'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
