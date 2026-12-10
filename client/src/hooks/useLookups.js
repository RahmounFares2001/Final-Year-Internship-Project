import { categoriesService, productsService } from '../services/catalog.service';
import { suppliersService, warehousesService } from '../services/partners.service';
import { useFetch } from './useData';

// Dropdown data shared by many forms. The API caps page size at 100.
export function useWarehouses() {
  const { data } = useFetch(() => warehousesService.list({ limit: 100 }));
  const warehouses = data?.data ?? [];
  const options = warehouses.map((w) => ({ value: w.id, label: `${w.code} – ${w.name}` }));
  return { warehouses, options };
}

export function useSuppliers() {
  const { data } = useFetch(() => suppliersService.list({ limit: 100 }));
  const suppliers = data?.data ?? [];
  const options = suppliers.map((s) => ({ value: s.id, label: `${s.code} – ${s.name}` }));
  return { suppliers, options };
}

export function useProducts() {
  const { data } = useFetch(() => productsService.list({ limit: 100 }));
  const products = data?.data ?? [];
  const options = products.map((p) => ({ value: p.id, label: `${p.reference} – ${p.name}` }));
  return { products, options };
}

// Categories come as a tree; we flatten it and indent subfamilies
export function useCategories() {
  const { data, reload } = useFetch(() => categoriesService.tree());
  const flat = [];
  const walk = (nodes, depth) => {
    nodes.forEach((node) => {
      flat.push({
        value: node.id,
        label: `${'— '.repeat(depth)}${node.name}`,
        depth,
      });
      walk(node.children ?? [], depth + 1);
    });
  };
  walk(data ?? [], 0);
  return { options: flat, reload };
}
