"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { initialNotifications } from "@/lib/demo-data";
import type { NotificationItem } from "@/lib/types";

type ToastTone = "success" | "info" | "error";
type ToastItem = { id: number; title: string; description?: string; tone: ToastTone };
const ToastContext = createContext<{ toast: (title: string, description?: string, tone?: ToastTone) => void }>({ toast: () => {} });
const NotificationContext = createContext<{ notifications: NotificationItem[]; markRead: (id: string) => void; markAllRead: () => void; removeNotification: (id: string) => void }>({ notifications: [], markRead: () => {}, markAllRead: () => {}, removeNotification: () => {} });

export function Providers({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [showNetworkNotice, setShowNetworkNotice] = useState(false);

  useEffect(() => {
    const updateNetwork = () => {
      const online = navigator.onLine;
      setIsOnline(online);
      setShowNetworkNotice(!online);
    };
    updateNetwork();
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);

    // Register the lightweight cache worker only in production-capable browsers.
    if ("serviceWorker" in navigator) {
      const registerWorker = () => navigator.serviceWorker.register("/sw.js").catch(() => {
        // The site remains usable when service workers are unavailable.
      });
      if (document.readyState === "complete") void registerWorker();
      else window.addEventListener("load", registerWorker, { once: true });
    }
    return () => {
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, []);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const markRead = useCallback((id: string) => setNotifications(items => items.map(item => item.id === id ? { ...item, read: true } : item)), []);
  const markAllRead = useCallback(() => setNotifications(items => items.map(item => ({ ...item, read: true }))), []);
  const removeNotification = useCallback((id: string) => setNotifications(items => items.filter(item => item.id !== id)), []);
  const dismiss = useCallback((id: number) => setToasts(items => items.filter(item => item.id !== id)), []);
  const toast = useCallback((title: string, description?: string, tone: ToastTone = "info") => {
    const id = Date.now() + Math.random();
    setToasts(items => [...items, { id, title, description, tone }]);
    window.setTimeout(() => dismiss(id), 5200);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ toast }}>
      <NotificationContext.Provider value={{ notifications, markRead, markAllRead, removeNotification }}>
        {showNetworkNotice && <div className="network-status" role="status" aria-live="polite">
          <span className="network-status-dot" />
          <span>{isOnline ? "Connection restored" : "You're offline. Previously visited pages and cached assets may still be available."}</span>
          {isOnline && <button type="button" onClick={() => setShowNetworkNotice(false)} aria-label="Dismiss connection notice">Dismiss</button>}
        </div>}
        {children}
      </NotificationContext.Provider>
      <div className="toast-stack" role="region" aria-label="Notifications">
        {toasts.map(item => <div key={item.id} className="toast-card" role="status">
          <span className={`toast-icon toast-${item.tone}`}>{item.tone === "success" ? <CheckCircle2 size={19} /> : item.tone === "error" ? <XCircle size={19} /> : <Info size={19} />}</span>
          <span className="min-w-0 flex-1"><strong className="block text-sm font-semibold">{item.title}</strong>{item.description && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{item.description}</span>}</span>
          <button type="button" className="icon-btn !h-7 !w-7 shrink-0" aria-label="Dismiss notification" onClick={() => dismiss(item.id)}><X size={15} /></button>
        </div>)}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
export const useNotificationCenter = () => useContext(NotificationContext);
export function useDemoAction() {
  const { toast } = useToast();
  return (action: string) => toast(`${action} is a preview`, "This frontend demo does not connect to a live account or save changes remotely.", "info");
}
