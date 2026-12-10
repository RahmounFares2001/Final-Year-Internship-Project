import { useCallback, useEffect, useState } from 'react';
import { toast } from '../utils/toast';
import { getErrorMessage } from '../utils/helpers';

// Loads data once (and again on reload()). Used for detail pages and dropdown data.
export function useFetch(fetcher, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetcher()
      .then((result) => active && setData(result))
      .catch((error) => active && toast.error(getErrorMessage(error)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, reload };
}

// Paginated list with filters. Changing a filter goes back to page 1.
export function usePaginatedList(fetcher, initialFilters = {}) {
  const [filters, setFilters] = useState({ page: 1, limit: 10, ...initialFilters });
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetcher(filters)
      .then((response) => active && setResult({ data: response.data, meta: response.meta }))
      .catch((error) => active && toast.error(getErrorMessage(error)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, tick]);

  const setFilter = useCallback((name, value) => {
    setFilters((current) => ({ ...current, [name]: value, page: 1 }));
  }, []);

  const setPage = useCallback((page) => {
    setFilters((current) => ({ ...current, page }));
  }, []);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  return { items: result.data, meta: result.meta, loading, filters, setFilter, setPage, reload };
}
