import React, { useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';

const BUILD_CHECK_INTERVAL_MS = 60 * 1000; // 1 minuto

async function clearBrowserCachesAndReload() {
  try {
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map((name) => caches.delete(name)));
    }
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.update().catch(() => undefined)));
    }
  } catch (err) {
    console.debug('[AppUpdate] Falha ao limpar caches:', err);
  }
  window.location.reload();
}

/**
 * Detecta automaticamente novos deploys (via Service Worker e /version.json),
 * limpa os caches do navegador/PWA e recarrega a aplicação sem exigir Ctrl+Shift+R.
 */
export const AppUpdateNotifier: React.FC = () => {
  const { toast } = useToast();
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const triggerAutoUpdate = async (updater?: (reloadPage?: boolean) => Promise<void>) => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;

      toast({
        title: 'Atualizando sistema...',
        description: 'Uma nova versão foi publicada. Aplicando atualização automaticamente.',
        duration: 4000,
      });

      if (updater) {
        try {
          if ('caches' in window) {
            const cacheNames = await caches.keys();
            await Promise.all(cacheNames.map((name) => caches.delete(name)));
          }
          await updater(true);
          return;
        } catch {
          // fallback para reload completo abaixo
        }
      }
      await clearBrowserCachesAndReload();
    };

    const checkDeployedVersion = async () => {
      if (import.meta.env.DEV || reloadingRef.current) return;
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        if (data?.buildId && typeof __APP_BUILD_ID__ === 'string' && data.buildId !== __APP_BUILD_ID__) {
          await triggerAutoUpdate();
        }
      } catch {
        // ignora erros transitórios de rede
      }
    };

    const registerPWA = async () => {
      if (!('serviceWorker' in navigator)) return;
      try {
        const { registerSW } = await import('virtual:pwa-register');
        const updater = registerSW({
          immediate: true,
          onNeedRefresh() {
            void triggerAutoUpdate(updater);
          },
          onRegistered(registration) {
            if (import.meta.env.DEV) return;
            if (registration?.update) {
              setInterval(() => {
                registration.update().catch((err: unknown) => {
                  console.debug('[PWA] Falha silenciosa ao verificar atualização do SW:', err);
                });
              }, 2 * 60 * 1000);
            }
          },
          onRegisterError(error) {
            console.warn('[PWA] Erro ao registrar Service Worker:', error);
          },
        });
      } catch (err) {
        if (import.meta.env.DEV) {
          console.debug('[PWA] registerSW não disponível em dev');
        } else {
          console.warn('[PWA] Falha ao carregar módulo do Service Worker:', err);
        }
      }
    };

    void registerPWA();
    void checkDeployedVersion();

    const versionInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkDeployedVersion();
      }
    }, BUILD_CHECK_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkDeployedVersion();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(versionInterval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [toast]);

  return null;
};
