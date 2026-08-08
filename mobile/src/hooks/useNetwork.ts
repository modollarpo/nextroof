import { useEffect, useCallback } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { useOfflineStore } from '@/stores/offlineStore';

export function useNetwork() {
  const setOnline = useOfflineStore(s => s.setOnline);
  const syncQueue = useOfflineStore(s => s.syncQueue);
  const isOnline = useOfflineStore(s => s.isOnline);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state: NetInfoState) => {
      const online = state.isConnected && state.isInternetReachable !== false;
      setOnline(online);
    });
    return () => unsub();
  }, [setOnline]);

  const sync = useCallback(() => {
    if (isOnline) syncQueue();
  }, [isOnline, syncQueue]);

  useEffect(() => {
    if (isOnline) syncQueue();
  }, [isOnline, syncQueue]);

  return { isOnline, sync };
}
