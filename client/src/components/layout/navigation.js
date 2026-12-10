import {
  ArrowLeftRight,
  Boxes,
  ClipboardCheck,
  FileText,
  FolderTree,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react';

// access: 'all' | 'manage' (admin + gestionnaire) | 'admin'
export const navigation = [
  {
    title: null,
    items: [{ to: '/', label: 'Tableau de bord', icon: LayoutDashboard, access: 'all' }],
  },
  {
    title: 'Catalogue',
    items: [
      { to: '/products', label: 'Articles', icon: Package, access: 'all' },
      { to: '/categories', label: 'Familles', icon: FolderTree, access: 'all' },
    ],
  },
  {
    title: 'Stock',
    items: [
      { to: '/stock', label: 'Niveaux de stock', icon: Boxes, access: 'all' },
      { to: '/movements', label: 'Mouvements', icon: ArrowLeftRight, access: 'all' },
      { to: '/transfers', label: 'Transferts', icon: Truck, access: 'all' },
      { to: '/inventory', label: 'Inventaires', icon: ClipboardCheck, access: 'all' },
    ],
  },
  {
    title: 'Approvisionnement',
    items: [
      { to: '/suppliers', label: 'Fournisseurs', icon: Users, access: 'all' },
      { to: '/purchase-orders', label: 'Commandes', icon: ShoppingCart, access: 'all' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { to: '/warehouses', label: 'Dépôts', icon: Warehouse, access: 'all' },
      { to: '/reports', label: 'Rapports PDF', icon: FileText, access: 'manage' },
      { to: '/users', label: 'Utilisateurs', icon: Users, access: 'admin' },
    ],
  },
];

export function hasAccess(access, user) {
  if (access === 'admin') return user?.role === 'ADMIN';
  if (access === 'manage') return user?.role === 'ADMIN' || user?.role === 'GESTIONNAIRE_STOCK';
  return Boolean(user);
}
