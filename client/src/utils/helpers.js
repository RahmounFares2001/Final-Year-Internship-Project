// The backend rejects unknown or empty query/body values, so we strip them first.
export function clean(values) {
  const result = {};
  Object.entries(values).forEach(([key, value]) => {
    if (value === '' || value === undefined || value === null) return;
    result[key] = value;
  });
  return result;
}

// Nest returns either a string or an array of validation messages
export function getErrorMessage(error) {
  const message = error.response?.data?.message;
  if (Array.isArray(message)) return message.join(' • ');
  if (message) return message;
  if (error.code === 'ERR_NETWORK') return 'Impossible de joindre le serveur.';
  return 'Une erreur est survenue.';
}

export function formatCurrency(value) {
  const amount = Number(value ?? 0);
  return `${new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)} DZD`;
}

export function formatNumber(value) {
  return new Intl.NumberFormat('fr-FR').format(Number(value ?? 0));
}

export function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('fr-FR');
}

export function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function fullName(user) {
  if (!user) return '-';
  return `${user.firstName} ${user.lastName}`;
}

// Value for <input type="date"> (yyyy-mm-dd)
export function toDateInput(date) {
  return date.toISOString().slice(0, 10);
}

export function splitSerials(text) {
  return text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
