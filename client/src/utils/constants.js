export const ROLES = {
  ADMIN: 'ADMIN',
  GESTIONNAIRE_STOCK: 'GESTIONNAIRE_STOCK',
  MAGASINIER: 'MAGASINIER',
};

export const ROLE_LABELS = {
  ADMIN: 'Administrateur',
  GESTIONNAIRE_STOCK: 'Gestionnaire de stock',
  MAGASINIER: 'Magasinier',
};

// Each map is { value: { label, tone } } so selects and badges share one source
export const WAREHOUSE_TYPES = {
  CENTRAL: { label: 'Dépôt central', tone: 'blue' },
  SECONDAIRE: { label: 'Dépôt secondaire', tone: 'gray' },
  AGENCE_REGIONALE: { label: 'Agence régionale', tone: 'green' },
};

export const MOVEMENT_TYPES = {
  ENTRY: { label: 'Entrée', tone: 'green' },
  EXIT: { label: 'Sortie', tone: 'blue' },
  RETURN: { label: 'Retour', tone: 'amber' },
  DISPOSAL: { label: 'Mise au rebut', tone: 'red' },
  DOWNGRADE: { label: 'Déclassement', tone: 'red' },
  TRANSFER_OUT: { label: 'Transfert sortant', tone: 'gray' },
  TRANSFER_IN: { label: 'Transfert entrant', tone: 'gray' },
  ADJUSTMENT: { label: 'Ajustement', tone: 'amber' },
};

export const APPROVAL_STATUS = {
  NOT_REQUIRED: { label: 'Non requise', tone: 'gray' },
  PENDING: { label: 'En attente', tone: 'amber' },
  APPROVED: { label: 'Approuvée', tone: 'green' },
  REJECTED: { label: 'Rejetée', tone: 'red' },
};

export const TRANSFER_STATUS = {
  EN_COURS: { label: 'En cours', tone: 'amber' },
  RECEPTIONNE: { label: 'Réceptionné', tone: 'green' },
};

export const PURCHASE_ORDER_STATUS = {
  EN_ATTENTE: { label: 'En attente', tone: 'amber' },
  PARTIELLE: { label: 'Partielle', tone: 'blue' },
  COMPLETE: { label: 'Complète', tone: 'green' },
};

export const REPLENISHMENT_STATUS = {
  EN_ATTENTE: { label: 'En attente', tone: 'amber' },
  APPROUVEE: { label: 'Approuvée', tone: 'blue' },
  COMMANDEE: { label: 'Commandée', tone: 'green' },
  REJETEE: { label: 'Rejetée', tone: 'red' },
};

export const INVENTORY_TYPES = {
  GENERAL: { label: 'Général', tone: 'blue' },
  CATEGORY: { label: 'Par catégorie', tone: 'gray' },
};

export const INVENTORY_STATUS = {
  BROUILLON: { label: 'Brouillon', tone: 'gray' },
  EN_COURS: { label: 'En cours', tone: 'amber' },
  TERMINE: { label: 'Terminé', tone: 'blue' },
  VALIDE: { label: 'Validé', tone: 'green' },
};

export const SERIAL_STATUS = {
  IN_STOCK: { label: 'En stock', tone: 'green' },
  IN_TRANSIT: { label: 'En transit', tone: 'amber' },
  ISSUED: { label: 'Sorti', tone: 'blue' },
  DEFECTIVE: { label: 'Défectueux', tone: 'red' },
  DISPOSED: { label: 'Mis au rebut', tone: 'gray' },
};

export const ALERT_LEVELS = {
  OUT_OF_STOCK: { label: 'Rupture', tone: 'red' },
  CRITICAL: { label: 'Seuil critique', tone: 'amber' },
  LOW_SAFETY: { label: 'Stock de sécurité', tone: 'amber' },
  OK: { label: 'Normal', tone: 'green' },
};

export const DESTINATION_TYPES = {
  DEPARTMENT: 'Service interne',
  AGENCY: 'Agence commerciale',
  TECHNICAL_TEAM: 'Équipe technique',
};

// Turns one of the maps above into <option> data
export function toOptions(map) {
  return Object.entries(map).map(([value, item]) => ({
    value,
    label: typeof item === 'string' ? item : item.label,
  }));
}

export const canManage = (user) =>
  user?.role === ROLES.ADMIN || user?.role === ROLES.GESTIONNAIRE_STOCK;

export const isAdmin = (user) => user?.role === ROLES.ADMIN;
