import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import Logo from './Logo';
import { hasAccess, navigation } from './navigation';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({ onNavigate }) {
  const { user } = useAuth();

  return (
    <aside className="flex h-full w-64 flex-col border-r border-gray-200 bg-white">
      <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
        <Logo />
        <div className="leading-tight">
          <p className="text-sm font-bold text-brand-800">Algérie Télécom</p>
          <p className="text-xs text-gray-500">Gestion de stock</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {navigation.map((group, index) => {
          const items = group.items.filter((item) => hasAccess(item.access, user));
          if (items.length === 0) return null;
          return (
            <div key={group.title ?? index} className="mb-4">
              {group.title && (
                <p className="mb-1 px-3 text-xs font-semibold uppercase text-gray-400">
                  {group.title}
                </p>
              )}
              {items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium',
                      isActive
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
                    )
                  }
                >
                  <Icon size={18} />
                  {label}
                </NavLink>
              ))}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
