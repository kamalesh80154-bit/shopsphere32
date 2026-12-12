import { startTransition, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';
export default function useRemote(path, load = apiRequest) {
  const [version, retry] = useState(0);
  const [result, set] = useState({});
  useEffect(() => {
    if (!path) return;
    let active = true;
    Promise.resolve()
      .then(() => (active ? load(path) : {}))
      .then(
        ({ data, pagination }) => {
          if (active) startTransition(() => set({ path, version, data, pagination }));
        },
        (error) => {
          if (active) startTransition(() => set({ path, version, error }));
        },
      );
    return () => {
      active = false;
    };
  }, [path, version, load]);
  return {
    ...(result.path === path && version === result.version ? result : { loading: Boolean(path) }),
    retry: () => retry((v) => v + 1),
  };
}
