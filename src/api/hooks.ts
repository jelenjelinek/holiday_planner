import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ParticipantPatch } from '../../shared/schema';
import type { EmployeeRow, Kitchen, Me, Overview, Participant, ShoppingRow, Trip } from '../../shared/types';
import { api, ApiError } from './client';

const noRetryOnAuth = (n: number, e: unknown) => !(e instanceof ApiError && [401, 403].includes(e.status)) && n < 2;

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/me'), retry: noRetryOnAuth });
export const useTrip = () => useQuery({ queryKey: ['trip'], queryFn: () => api<Trip>('/trip') });
export const useMyParticipant = () => useQuery({ queryKey: ['participant'], queryFn: () => api<Participant>('/me/participant') });

export function useSaveParticipant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: ParticipantPatch) => api<Participant>('/me/participant', { method: 'PATCH', body: patch }),
    onSuccess: (p) => qc.setQueryData(['participant'], p),
  });
}

export function useSubmit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Participant>('/me/submit', { method: 'POST' }),
    onSuccess: (p) => qc.setQueryData(['participant'], p),
  });
}

export function useStartOver() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Participant>('/me/participant', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries(),
  });
}

export const useOverview = () => useQuery({ queryKey: ['m', 'overview'], queryFn: () => api<Overview>('/manager/overview') });
export const useKitchen = () => useQuery({ queryKey: ['m', 'kitchen'], queryFn: () => api<Kitchen>('/manager/kitchen') });
export const useShopping = () => useQuery({ queryKey: ['m', 'shopping'], queryFn: () => api<ShoppingRow[]>('/manager/shopping') });
export const useEmployees = () => useQuery({ queryKey: ['m', 'employees'], queryFn: () => api<EmployeeRow[]>('/manager/employees') });

export function useImportEmployees() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (employees: { email: string; firstName: string; lastName: string }[]) =>
      api<{ imported: number; skipped: number; deactivated: number }>('/manager/employees/import', { method: 'POST', body: { employees } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['m'] }),
  });
}

export function useUpdateTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: { registrationOpens?: string; registrationCloses?: string; registrationOverride?: 'open' | 'closed' | null }) =>
      api('/manager/trip', { method: 'PATCH', body: patch }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trip'] }),
  });
}

export async function logout(accessMode: boolean) {
  const r = await api<{ accessLogout: string | null }>('/auth/logout', { method: 'POST' });
  window.location.href = accessMode && r.accessLogout ? r.accessLogout : import.meta.env.BASE_URL;
}
