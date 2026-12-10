// Tiny toast store: no animation, no dependency.
let toasts = [];
let nextId = 1;
const listeners = new Set();

function emit() {
  listeners.forEach((listener) => listener(toasts));
}

function remove(id) {
  toasts = toasts.filter((item) => item.id !== id);
  emit();
}

function add(type, message) {
  const id = nextId++;
  toasts = [...toasts, { id, type, message }];
  emit();
  setTimeout(() => remove(id), 4500);
}

export const toast = {
  success: (message) => add('success', message),
  error: (message) => add('error', message),
};

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export { remove as dismissToast };
