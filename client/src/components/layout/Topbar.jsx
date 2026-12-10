import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/constants';
import { fullName } from '../../utils/helpers';
import Badge from '../ui/Badge';

export default function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
      <button
        type="button"
        onClick={onMenuClick}
        className="rounded p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
        aria-label="Ouvrir le menu"
      >
        <Menu size={20} />
      </button>
      <div className="hidden lg:block" />

      <div className="flex items-center gap-3">
        <Link
          to="/profile"
          className="flex items-center gap-2 rounded-md px-2 py-1 text-sm text-gray-700 hover:bg-gray-100"
        >
          <User size={18} />
          <span className="hidden sm:inline">{fullName(user)}</span>
          <Badge tone="blue">{ROLE_LABELS[user?.role]}</Badge>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
        >
          <LogOut size={16} />
          <span className="hidden sm:inline">Déconnexion</span>
        </button>
      </div>
    </header>
  );
}
