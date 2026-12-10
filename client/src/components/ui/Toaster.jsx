import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import clsx from 'clsx';
import { dismissToast, subscribe } from '../../utils/toast';

export default function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(() => subscribe(setItems), []);

  return (
    <div className="fixed right-4 top-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className={clsx(
            'flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm shadow-md',
            item.type === 'success'
              ? 'border-accent-500 bg-accent-50 text-accent-700'
              : 'border-red-300 bg-red-50 text-red-700',
          )}
        >
          <span>{item.message}</span>
          <button type="button" onClick={() => dismissToast(item.id)} aria-label="Fermer">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
