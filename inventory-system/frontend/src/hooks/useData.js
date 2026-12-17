import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../utils/api';

export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/analytics/dashboard')).data
  });

export const useLeadFunnel = () =>
  useQuery({
    queryKey: ['lead-funnel'],
    queryFn: async () => (await api.get('/analytics/lead-funnel')).data
  });

export const useInventoryHealth = () =>
  useQuery({
    queryKey: ['inventory-health'],
    queryFn: async () => (await api.get('/analytics/inventory-health')).data
  });

export const useProducts = (params = {}) =>
  useQuery({
    queryKey: ['products', params],
    queryFn: async () => (await api.get('/products', { params })).data
  });

export const useCreateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/products', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

export const useUpdateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => api.put(`/products/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

export const useDeleteProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.delete(`/products/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

export const useInventory = (locationId = '') =>
  useQuery({
    queryKey: ['inventory', locationId],
    queryFn: async () =>
      (await api.get('/inventory', { params: locationId ? { locationId } : {} })).data
  });

export const useLowStock = () =>
  useQuery({
    queryKey: ['low-stock'],
    queryFn: async () => (await api.get('/inventory/low-stock')).data
  });

export const useAdjustInventory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/inventory/adjust', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['low-stock'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

export const useSetRentalAllocation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.patch('/inventory/rental-allocation', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

export const useLeads = (params = {}) =>
  useQuery({
    queryKey: ['leads', params],
    queryFn: async () => (await api.get('/leads', { params })).data
  });

export const useCreateLead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/leads', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['lead-funnel'] });
    }
  });
};

export const useUpdateLeadStage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage }) => api.patch(`/leads/${id}/stage`, { stage }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['lead-funnel'] });
    }
  });
};

export const useAddLeadNote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, text }) => api.post(`/leads/${id}/note`, { text }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leads'] })
  });
};

export const usePurchaseOrders = (status = '') =>
  useQuery({
    queryKey: ['orders', status],
    queryFn: async () =>
      (await api.get('/orders', { params: status ? { status } : {} })).data
  });

export const usePOAutoSuggest = () =>
  useQuery({
    queryKey: ['po-auto-suggest'],
    queryFn: async () => (await api.get('/orders/auto-suggest')).data
  });

export const useCreatePO = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/orders', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

export const useUpdatePOStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, rentalAllocations }) => api.patch(`/orders/${id}/status`, { status, ...(rentalAllocations ? { rentalAllocations } : {}) }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['low-stock'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

// --- SRN / Device Tracking ---
export const useSRNDevices = (params = {}) =>
  useQuery({
    queryKey: ['srn-devices', params],
    queryFn: async () => (await api.get('/srn', { params })).data
  });

export const useCreateSRN = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/srn', payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['srn-devices'] })
  });
};

export const useTrackDevice = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/srn/${id}/track`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['srn-devices'] })
  });
};

// --- Customers & KYC ---
export const useCustomers = (params = {}) =>
  useQuery({
    queryKey: ['customers', params],
    queryFn: async () => (await api.get('/customers', { params })).data
  });

export const useCreateCustomer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/customers', payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] })
  });
};

export const useUpdateCustomerKYC = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/customers/${id}/kyc`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] })
  });
};

// --- Payments ---
export const usePayments = (status = '') =>
  useQuery({
    queryKey: ['payments', status],
    queryFn: async () => (await api.get('/payments', { params: status ? { status } : {} })).data
  });

export const useCreatePayment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/payments', payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments'] })
  });
};

export const useUpdatePaymentStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/payments/${id}/status`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments'] })
  });
};

// --- Agreements ---
export const useAgreements = (status = '') =>
  useQuery({
    queryKey: ['agreements', status],
    queryFn: async () => (await api.get('/agreements', { params: status ? { status } : {} })).data
  });

export const useCreateAgreement = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/agreements', payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agreements'] })
  });
};

export const useUpdateAgreementStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => api.patch(`/agreements/${id}/status`, { status }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agreements'] })
  });
};

// --- Maintenance History ---
export const useMaintenance = (params = {}) =>
  useQuery({
    queryKey: ['maintenance', params],
    queryFn: async () => (await api.get('/maintenance', { params })).data
  });

export const useCreateMaintenance = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/maintenance', payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['maintenance'] })
  });
};

export const useUpdateMaintenanceStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/maintenance/${id}/status`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['maintenance'] })
  });
};

// --- Sales & Rentals ---
export const useSales = (params = {}) =>
  useQuery({
    queryKey: ['sales', params],
    queryFn: async () => (await api.get('/sales', { params })).data
  });

export const useCreateSale = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.post('/sales', payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['ledger'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

export const useUpdateSaleStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => api.patch(`/sales/${id}/status`, payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['ledger'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
};

// --- Purchase & Sales Ledger ---
export const useLedger = () =>
  useQuery({
    queryKey: ['ledger'],
    queryFn: async () => (await api.get('/ledger')).data
  });
