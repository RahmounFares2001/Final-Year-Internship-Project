import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from './Form';

// Waits for the user to stop typing before calling onChange
export default function SearchInput({ value, onChange, placeholder = 'Rechercher…' }) {
  const [text, setText] = useState(value ?? '');

  useEffect(() => {
    const timer = setTimeout(() => {
      if (text !== (value ?? '')) onChange(text);
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <div className="relative">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
      <Input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        className="pl-9"
      />
    </div>
  );
}
