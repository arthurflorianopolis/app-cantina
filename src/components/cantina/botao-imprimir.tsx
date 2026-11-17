"use client";

export function BotaoImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print rounded-xl bg-ifsc px-4 py-2.5 text-sm font-semibold text-white"
    >
      Imprimir lista
    </button>
  );
}
