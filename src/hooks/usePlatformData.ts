import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { useAuth } from '@/contexts/AuthContext';

type Actor = { userId: string; userName: string };

interface ApiDataContextType {
  invoices: any[];
  offers: any[];
  consents: any[];
  signatories: any[];
  packages: any[];
  payments: any[];
  organisations: any[];
  activityLogs: any[];
  optIns: any[];
  assignments: any[];
  programs: any[];
  escrowLegs: any[];
  buyerVerifications: any[];
  wallet: any | null;
  walletTxs: any[];
  notifications: any[];
  loading: boolean;
  error: Error | null;
  refetchAll: () => void;

  listInvoice: (data: any, actor?: Actor) => Promise<any>;
  postBuyerIOU: (data: any, actor?: Actor) => Promise<any>;
  postSupplierInvoice: (data: any) => Promise<any>;
  respondToOptIn: (
    optInId: string,
    accept: boolean,
    declineReason?: string,
    actor?: Actor,
    extras?: { listedAmount?: number; otp?: string },
  ) => Promise<any>;
  respondToBuyerVerification: (
    id: string,
    accept: boolean,
    reason?: string,
    extras?: {
      bankStandingOrderRef?: string;
      standingOrderBank?: string;
      otp?: string;
      rejectPreset?: string;
      rejectDetail?: string;
    },
  ) => Promise<any>;
  updateInvoiceStatus: (invoiceId: string, status: string, actor?: Actor) => void;
  makeOffer: (offer: any, actor?: Actor) => Promise<any>;
  respondToOffer: (offerId: string, accept: boolean, otp?: string) => Promise<any>;
  requestConsent: (consent: any, actor?: Actor) => Promise<any>;
  signConsent: (consentId: string, approve: boolean, actor?: Actor, otp?: string, reason?: string) => Promise<any>;
  requestConsentOtp: (consentId: string) => Promise<any>;
  createPackage: (pkg: any, actor?: Actor) => Promise<any>;
  updatePackageStatus: (packageId: string, status: string, actor?: Actor) => Promise<any>;
  confirmPayment: (paymentId: string, actor?: Actor) => void;
  releaseEscrow: (legId: string, actor?: Actor) => Promise<any>;
  collectEscrow: (legId: string, actor?: Actor) => Promise<any>;
  addActivityLog: (log: any) => void;
  creditRisk: any | null;
}

function mapInvoice(inv: any) {
  return {
    ...inv,
    amount: Number(inv.faceValue ?? inv.amount ?? 0),
    listedAmount: inv.listedAmount != null ? Number(inv.listedAmount) : undefined,
    supplierId: inv.supplierOrgId,
    buyerId: inv.buyerOrgId,
    supplierName: inv.supplierName,
    buyerName: inv.buyerName,
    origin: inv.origin,
    sourcePlatformOrgId: inv.sourcePlatformOrgId || null,
  };
}

export function usePlatformData() {
  const { isAuthenticated, user } = useAuth();
  const qc = useQueryClient();
  const enabled = isAuthenticated;

  const invoicesQ = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => (await api.get('/invoices')).data.data,
    enabled,
  });
  const orgsQ = useQuery({
    queryKey: ['organisations'],
    queryFn: async () => (await api.get('/organisations')).data.data,
    enabled,
  });
  const optInsQ = useQuery({
    queryKey: ['opt-ins'],
    queryFn: async () => (await api.get('/opt-ins')).data.data,
    enabled,
  });
  const verificationsQ = useQuery({
    queryKey: ['buyer-verifications'],
    queryFn: async () => (await api.get('/buyer-verifications')).data.data,
    enabled,
  });
  const assignmentsQ = useQuery({
    queryKey: ['assignments'],
    queryFn: async () => (await api.get('/assignments')).data.data,
    enabled,
  });
  const offersQ = useQuery({
    queryKey: ['offers'],
    queryFn: async () => (await api.get('/offers')).data.data,
    enabled,
  });
  const consentsQ = useQuery({
    queryKey: ['consents'],
    queryFn: async () => (await api.get('/consents')).data.data,
    enabled,
  });
  const escrowQ = useQuery({
    queryKey: ['escrow'],
    queryFn: async () => (await api.get('/escrow')).data.data,
    enabled: enabled && (user?.role === 'spv' || user?.role === 'admin'),
  });
  const packagesQ = useQuery({
    queryKey: ['packages'],
    queryFn: async () => (await api.get('/packages')).data.data,
    enabled: enabled && (user?.role === 'spv' || user?.role === 'admin'),
  });
  const programmesQ = useQuery({
    queryKey: ['programmes'],
    queryFn: async () => (await api.get('/programmes')).data.data,
    enabled,
  });
  const walletEnabled = import.meta.env.VITE_ENABLE_WALLET === 'true';
  const walletQ = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await api.get('/wallets/me')).data,
    enabled: enabled && walletEnabled && user?.role !== 'admin',
  });
  const notifQ = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data.data,
    enabled,
  });
  const auditQ = useQuery({
    queryKey: ['audit'],
    queryFn: async () => (await api.get('/admin/audit')).data.data,
    enabled: enabled && user?.role === 'admin',
  });
  const paymentsQ = useQuery({
    queryKey: ['payment-updates'],
    queryFn: async () => (await api.get('/payment-updates')).data.data,
    enabled,
  });
  const creditRiskQ = useQuery({
    queryKey: ['credit-risk', user?.organisationId],
    queryFn: async () => (await api.get(`/buyers/${user!.organisationId}/credit-risk`)).data,
    enabled: enabled && !!user?.organisationId && (user.role === 'buyer' || user.role === 'spv' || user.role === 'admin'),
  });
  const signatoriesQ = useQuery({
    queryKey: ['signatories'],
    queryFn: async () => (await api.get('/signatories')).data.data,
    enabled: enabled && user?.role !== 'admin',
  });

  const orgMap = Object.fromEntries((orgsQ.data || []).map((o: any) => [o.id, o.name]));

  const invoices = (invoicesQ.data || []).map((inv: any) => ({
    ...mapInvoice(inv),
    supplierName: orgMap[inv.supplierOrgId] || inv.supplierOrgId,
    buyerName: orgMap[inv.buyerOrgId] || inv.buyerOrgId,
    sourcePlatformName: inv.sourcePlatformOrgId
      ? (orgMap[inv.sourcePlatformOrgId] || inv.sourcePlatformOrgId)
      : null,
  }));

  /** Prefer targeted invalidation — full-cache refresh made OTP confirms feel stuck. */
  const invalidateKeys = (...keys: string[]) => {
    for (const key of keys) {
      void qc.invalidateQueries({ queryKey: [key] });
    }
  };

  const invalidate = () => {
    invalidateKeys(
      'invoices',
      'organisations',
      'opt-ins',
      'buyer-verifications',
      'assignments',
      'offers',
      'consents',
      'escrow',
      'packages',
      'programmes',
      'wallet',
      'notifications',
      'audit',
      'payment-updates',
      'signatories',
    );
    if (user?.organisationId) {
      void qc.invalidateQueries({ queryKey: ['credit-risk', user.organisationId] });
    }
  };

  const postBuyerIOU = useCallback(async (data: any) => {
    const { data: inv } = await api.post('/invoices', {
      supplierOrgId: data.supplierId || data.supplierOrgId,
      invoiceNumber: data.invoiceNumber,
      poReference: data.poReference,
      faceValue: data.amount || data.faceValue,
      currency: data.currency || 'KES',
      issueDate: data.issueDate,
      dueDate: data.dueDate,
      description: data.description,
      supportingDocs: data.supportingDocs || data.documents || undefined,
      commitmentToPay: data.commitmentToPay ?? true,
      bankStandingOrderRef: data.bankStandingOrderRef,
      standingOrderBank: data.standingOrderBank,
    });
    invalidateKeys('invoices', 'notifications', 'opt-ins', 'buyer-verifications', 'audit');
    return inv;
  }, [qc, user?.organisationId]);

  const postSupplierInvoice = useCallback(async (data: any) => {
    const { data: inv } = await api.post('/invoices', {
      buyerOrgId: data.buyerId || data.buyerOrgId,
      invoiceNumber: data.invoiceNumber,
      faceValue: data.amount || data.faceValue,
      listedAmount: data.listedAmount,
      currency: data.currency || 'KES',
      issueDate: data.issueDate,
      dueDate: data.dueDate,
      description: data.description,
      supportingDocs: data.supportingDocs || data.documents || undefined,
      commitmentToPay: data.commitmentToPay,
      bankStandingOrderRef: data.bankStandingOrderRef,
    });
    invalidateKeys('invoices', 'notifications', 'opt-ins', 'buyer-verifications', 'audit');
    return inv;
  }, [qc, user?.organisationId]);

  const listInvoice = postSupplierInvoice;

  const respondToOptIn = useCallback(async (
    optInId: string,
    accept: boolean,
    declineReason?: string,
    _actor?: Actor,
    extras?: { listedAmount?: number; otp?: string },
  ) => {
    const { data } = await api.post(`/opt-ins/${optInId}/respond`, {
      accept,
      declineReason,
      listedAmount: extras?.listedAmount,
      otp: extras?.otp,
    });
    invalidateKeys('opt-ins', 'invoices', 'assignments', 'offers', 'consents', 'notifications', 'audit');
    return data;
  }, [qc]);

  const respondToBuyerVerification = useCallback(async (
    id: string,
    accept: boolean,
    rejectReason?: string,
    extras?: {
      bankStandingOrderRef?: string;
      standingOrderBank?: string;
      otp?: string;
      rejectPreset?: string;
      rejectDetail?: string;
    },
  ) => {
    const { data } = await api.post(`/buyer-verifications/${id}/respond`, {
      accept,
      rejectReason,
      rejectPreset: extras?.rejectPreset,
      rejectDetail: extras?.rejectDetail,
      bankStandingOrderRef: extras?.bankStandingOrderRef,
      standingOrderBank: extras?.standingOrderBank,
      otp: extras?.otp,
    });
    invalidateKeys('buyer-verifications', 'invoices', 'assignments', 'opt-ins', 'notifications', 'audit');
    return data;
  }, [qc]);

  const makeOffer = useCallback(async (offer: any) => {
    const body: Record<string, unknown> = { invoiceId: offer.invoiceId };
    const rate = Number(offer.discountRate);
    const bps = Number(offer.discountRateBps);
    // Never send NaN/null — JSON null fails zod .optional() and caused SPV "Offer failed"
    if (Number.isFinite(bps) && bps > 0) body.discountRateBps = Math.round(bps);
    else if (Number.isFinite(rate) && rate > 0) body.discountRate = rate;
    const { data } = await api.post('/offers', body);
    invalidateKeys('offers', 'invoices', 'notifications', 'audit');
    return data;
  }, [qc]);

  const respondToOffer = useCallback(async (offerId: string, accept: boolean, otp?: string) => {
    const { data } = await api.post(`/offers/${offerId}/respond`, { accept, otp });
    invalidateKeys('offers', 'invoices', 'assignments', 'consents', 'opt-ins', 'notifications', 'audit');
    return data;
  }, [qc]);

  const signConsent = useCallback(async (consentId: string, approve: boolean, _actor?: Actor, otp?: string, reason?: string) => {
    if (!approve) {
      const { data } = await api.post(`/consents/${consentId}/decline`, { reason });
      invalidateKeys('consents', 'invoices', 'assignments', 'notifications', 'audit');
      return data;
    }
    const code = otp;
    if (!code) throw new Error('OTP required');
    const { data } = await api.post(`/consents/${consentId}/confirm-sign`, { otp: code });
    invalidateKeys('consents', 'invoices', 'assignments', 'escrow', 'notifications', 'audit');
    return data;
  }, [qc]);

  const requestConsentOtp = useCallback(async (consentId: string) => {
    const { data } = await api.post(`/consents/${consentId}/request-otp`);
    return data;
  }, []);

  const requestConsent = useCallback(async (consent: any) => {
    const { data } = await api.post('/consents', { invoiceId: consent.invoiceId });
    invalidateKeys('consents', 'invoices', 'notifications', 'audit');
    return data;
  }, [qc]);

  const updateInvoiceStatus = useCallback(async (invoiceId: string, status: string) => {
    // Buyer "verify" on register page maps to buyer-verification accept when applicable
    if (status === 'verified') {
      const verifications = (qc.getQueryData(['buyer-verifications']) as any[]) || [];
      const pending = verifications.find((v: any) => v.invoiceId === invoiceId && v.status === 'pending');
      if (pending) {
        await api.post(`/buyer-verifications/${pending.id}/respond`, { accept: true });
        invalidateKeys('buyer-verifications', 'invoices', 'assignments', 'notifications', 'audit');
        return;
      }
    }
    throw new Error(`Status update '${status}' is not supported for invoice ${invoiceId}`);
  }, [qc]);

  const confirmPayment = useCallback((_paymentId: string) => {
    // Payments arrive via AfyaX webhook; portal confirms by refreshing payment-updates
    invalidateKeys('payment-updates', 'invoices', 'escrow', 'notifications');
  }, [qc]);

  const createPackage = useCallback(async (pkg: any) => {
    let assignmentIds = pkg.assignmentIds || [];
    if ((!assignmentIds.length) && pkg.invoiceIds?.length) {
      let asgns = (qc.getQueryData(['assignments']) as any[]) || [];
      if (!asgns.length) {
        const { data } = await api.get('/assignments');
        asgns = data.data || [];
      }
      assignmentIds = asgns.filter((a: any) => pkg.invoiceIds.includes(a.invoiceId)).map((a: any) => a.id);
    }
    if (!assignmentIds.length) throw new Error('No assignments to package');
    const { data } = await api.post('/packages', {
      packageRef: pkg.name || pkg.packageRef || `PKG-${Date.now()}`,
      assignmentIds,
    });
    invalidateKeys('packages', 'assignments', 'invoices', 'notifications', 'audit');
    return data;
  }, [qc]);

  const updatePackageStatus = useCallback(async (packageId: string, status: string) => {
    const { data } = await api.patch(`/packages/${packageId}/status`, { status });
    invalidateKeys('packages', 'assignments', 'invoices', 'notifications', 'audit');
    return data;
  }, [qc]);

  const releaseEscrow = useCallback(async (legId: string) => {
    const { data } = await api.post(`/escrow/${legId}/release`);
    invalidateKeys('escrow', 'invoices', 'wallet', 'payment-updates', 'notifications', 'audit');
    return data;
  }, [qc]);

  const collectEscrow = useCallback(async (legId: string) => {
    const { data } = await api.post(`/escrow/${legId}/collect`);
    invalidateKeys('escrow', 'invoices', 'wallet', 'payment-updates', 'notifications', 'audit');
    return data;
  }, [qc]);

  const value: ApiDataContextType = {
    invoices,
    offers: (offersQ.data || []).map((o: any) => {
      const inv = invoices.find((i: any) => i.id === o.invoiceId);
      const supplierOrgId = o.supplierOrgId || inv?.supplierId || inv?.supplierOrgId || null;
      return {
        ...o,
        discountRate: o.discountRate != null ? Number(o.discountRate) : (o.discountRateBps || 0) / 100,
        offerPrice: o.offerPrice != null ? Number(o.offerPrice) : Number(o.purchasePrice),
        faceValue: Number(o.faceValue),
        supplierId: supplierOrgId,
        supplierOrgId,
        supplierName: o.supplierName || inv?.supplierName || orgMap[supplierOrgId || ''] || '',
        buyerId: o.buyerOrgId || inv?.buyerId || inv?.buyerOrgId,
        buyerName: o.buyerName || inv?.buyerName || orgMap[inv?.buyerOrgId] || '',
        spvName: o.spvName || orgMap[o.spvOrgId] || '',
        iouRegistryId: o.iouRegistryId || inv?.iouRegistryId || '',
        tenor: o.tenorDays || 90,
      };
    }),
    consents: (consentsQ.data || []).map((c: any) => {
      const inv = invoices.find((i: any) => i.id === c.invoiceId);
      return {
        ...c,
        buyerId: c.buyerOrgId,
        amount: Number(inv?.amount || c.amount || 0),
        buyerName: orgMap[c.buyerOrgId] || '',
        supplierName: inv?.supplierName || '',
        iouRegistryId: inv?.iouRegistryId || '',
        requestedAt: c.createdAt,
        signatoryId: c.signatoryId || null,
        signedAt: c.signedAt || null,
      };
    }),
    signatories: (signatoriesQ.data || []).map((sig: any) => ({
      ...sig,
      orgId: sig.orgId,
    })),
    packages: (packagesQ.data || []).map((p: any) => ({
      ...p,
      name: p.packageRef,
      totalFaceValue: Number(p.totalFaceValue || 0),
      weightedAvgDiscount: (p.weightedAvgDiscountBps || 0) / 100,
      weightedAvgTenor: p.weightedAvgTenor || 0,
      invoiceIds: p.invoiceIds || [],
      nseReference: p.nseReference,
    })),
    payments: (paymentsQ.data || []).map((p: any) => {
      const inv = invoices.find((i: any) => i.id === p.invoiceId);
      return {
        id: p.id,
        invoiceId: p.invoiceId,
        buyerId: inv?.buyerId || inv?.buyerOrgId,
        supplierId: inv?.supplierId || inv?.supplierOrgId,
        amount: Number(p.amountPaid),
        outstandingBalance: Number(p.outstandingBalance),
        status: Number(p.outstandingBalance) <= 0 ? 'paid' : 'partial',
        dueDate: p.nextDueDate || p.receivedAt,
        paidAt: p.receivedAt,
        method: p.paymentMethod,
        reference: p.afyaxReference,
        iouRegistryId: inv?.iouRegistryId || '',
      };
    }),
    organisations: (orgsQ.data || []).map((o: any) => ({
      ...o,
      type: o.orgType,
      registrationNumber: o.registrationNo,
    })),
    activityLogs: (auditQ.data || []).map((a: any) => ({
      id: a.id,
      userId: a.actorId,
      userName: a.actorEmail || 'system',
      action: a.action,
      entityType: a.resourceType,
      entityId: a.resourceId,
      details: JSON.stringify(a.details || {}),
      timestamp: a.createdAt,
      ipAddress: a.ipAddress || null,
    })),
    optIns: (optInsQ.data || []).map((o: any) => {
      const inv = invoices.find((i: any) => i.id === o.invoiceId);
      return {
        ...o,
        supplierId: o.supplierOrgId,
        supplierName: orgMap[o.supplierOrgId] || '',
        buyerName: inv?.buyerName || '',
        amount: inv?.amount || 0,
        issueDate: inv?.issueDate || '',
        dueDate: inv?.dueDate || '',
        iouRegistryId: inv?.iouRegistryId || '',
        notifiedAt: o.createdAt,
      };
    }),
    assignments: (assignmentsQ.data || []).map((a: any) => ({
      ...a,
      amount: Number(a.faceValue),
      supplierName: orgMap[a.supplierOrgId] || '',
      buyerName: orgMap[a.buyerOrgId] || '',
      spvName: orgMap[a.spvOrgId] || 'IOU Exchange Capital SPV',
      triggeredBy: (a.assignmentType === 'opt_in_auto' || a.assignmentType === 'standard_confirmation')
        ? 'supplier_opt_in'
        : 'consent_signed',
      createdAt: a.assignedAt,
      iouRegistryId: invoices.find((i: any) => i.id === a.invoiceId)?.iouRegistryId || '',
    })),
    programs: (programmesQ.data || []).map((p: any) => ({
      ...p,
      maxFacility: Number(p.maxFacility ?? p.maxExposure ?? 0),
      utilised: Number(p.utilised || 0),
      discountMin: (p.discountBandMinBps || 0) / 100,
      discountMax: (p.discountBandMaxBps || 0) / 100,
      buyerSublimit: p.buyerSublimit != null ? Number(p.buyerSublimit) : null,
      effectiveFrom: p.effectiveFrom || null,
      expiresAt: p.expiresAt || null,
      buyerName: p.buyerOrgId ? orgMap[p.buyerOrgId] : 'Open market',
    })),
    escrowLegs: (escrowQ.data || []).map((e: any) => {
      const asgn = (assignmentsQ.data || []).find((a: any) => a.id === e.assignmentId);
      const inv = invoices.find((i: any) => i.id === asgn?.invoiceId);
      const isDisburse = String(e.legType || '').includes('disbursement');
      const counterparty = isDisburse
        ? (orgMap[asgn?.supplierOrgId] || inv?.supplierName || 'Supplier')
        : (orgMap[asgn?.buyerOrgId] || inv?.buyerName || 'Buyer');
      return {
        ...e,
        type: isDisburse ? 'disbursement' : e.legType?.includes('collection') ? 'collection' : e.legType,
        amount: Number(e.amount),
        counterparty,
        invoiceId: asgn?.invoiceId,
        iouRegistryId: inv?.iouRegistryId || '',
        dueDate: e.createdAt,
        paidAt: e.executedAt,
        installmentCount: e.installmentCount ?? 0,
        installmentsPaid: e.installmentsPaid != null ? Number(e.installmentsPaid) : 0,
        installmentsDue: e.installmentsDue != null ? Number(e.installmentsDue) : 0,
        installmentsRemaining: e.installmentsRemaining != null ? Number(e.installmentsRemaining) : 0,
        nextInstallmentDue: e.nextInstallmentDue || null,
        nextInstallmentAmount: e.nextInstallmentAmount != null ? Number(e.nextInstallmentAmount) : null,
      };
    }),
    buyerVerifications: verificationsQ.data || [],
    wallet: walletQ.data?.wallet || null,
    walletTxs: walletQ.data?.transactions || [],
    notifications: notifQ.data || [],
    loading:
      invoicesQ.isLoading ||
      orgsQ.isLoading ||
      optInsQ.isLoading ||
      consentsQ.isLoading ||
      verificationsQ.isLoading ||
      offersQ.isLoading ||
      (user?.role !== 'admin' && signatoriesQ.isLoading),
    error: (invoicesQ.error || orgsQ.error || optInsQ.error || consentsQ.error || verificationsQ.error) as Error | null,
    refetchAll: invalidate,
    listInvoice,
    postBuyerIOU,
    postSupplierInvoice,
    respondToOptIn,
    respondToBuyerVerification,
    updateInvoiceStatus,
    makeOffer,
    respondToOffer,
    requestConsent,
    requestConsentOtp,
    signConsent,
    createPackage,
    updatePackageStatus,
    confirmPayment,
    releaseEscrow,
    collectEscrow,
    addActivityLog: () => undefined,
    creditRisk: creditRiskQ.data || null,
  };

  return value;
}

/** Alias for portal pages — react-query backed, no Context provider */
export function useData() {
  return usePlatformData();
}
