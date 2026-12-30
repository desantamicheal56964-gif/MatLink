import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  Ban,
  Package,
  MapPin,
  Phone,
  Mail,
  Building2,
  ShieldCheck,
  MessageSquare,
  Send,
  AlertCircle,
  Loader2,
  User as UserIcon,
  Truck,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { PurchaseRequest, MaterialListing } from '../types';

interface RequestDetailsPageProps {
  requestId: string;
  onNavigate: (page: string, params?: any) => void;
}

const STATUS_META: Record<
  PurchaseRequest['status'],
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  pending: {
    label: 'Pending Seller Review',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: Clock,
  },
  accepted: {
    label: 'Accepted',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: CheckCircle2,
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    icon: XCircle,
  },
  cancelled: {
    label: 'Cancelled by Buyer',
    badgeClass: 'bg-gray-100 text-gray-700 border-gray-200',
    icon: Ban,
  },
};

export const RequestDetailsPage: React.FC<RequestDetailsPageProps> = ({
  requestId,
  onNavigate,
}) => {
  const { user } = useAuth();
  const [request, setRequest] = useState<PurchaseRequest | null>(null);
  const [material, setMaterial] = useState<MaterialListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Reject reason modal state
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Cancel confirmation state
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // In-platform message state
  const [messageText, setMessageText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageSentNotice, setMessageSentNotice] = useState<string | null>(null);

  const loadData = useCallback(
    async (silent = false) => {
      if (!requestId) {
        setError('Invalid request link.');
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const req = await db.getPurchaseRequestById(requestId, user?.id);
        if (!req) {
          setRequest(null);
          setError('Material request not found or has been removed.');
        } else {
          setRequest(req);
          const mat = await db.getMaterialById(req.material_id);
          setMaterial(mat);
        }
      } catch (err: any) {
        setRequest(null);
        setError(err?.message || 'Unable to load this material request.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [requestId, user?.id]
  );

  useEffect(() => {
    loadData(false);
    const unsub = db.subscribeToRequests(user?.id, () => loadData(true));
    return unsub;
  }, [loadData, user?.id]);

  const isSeller = Boolean(user && request && user.id === request.seller_id);
  const isBuyer = Boolean(user && request && user.id === request.buyer_id);

  const handleAccept = async () => {
    if (!user || !request || !isSeller || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const updated = await db.respondToPurchaseRequest(request.id, user.id, 'accept');
      setRequest(updated);
      setActionFeedback({
        type: 'success',
        text: 'Request accepted. The buyer has been notified and material quantity has been updated.',
      });
      await loadData(true);
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Could not accept request. Please try again.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !request || !isSeller || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const updated = await db.respondToPurchaseRequest(
        request.id,
        user.id,
        'reject',
        rejectReason.trim() || 'Unable to fulfill this request at the moment.'
      );
      setRequest(updated);
      setShowRejectModal(false);
      setRejectReason('');
      setActionFeedback({
        type: 'success',
        text: 'Request rejected and the buyer has been notified.',
      });
      await loadData(true);
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Could not reject request. Please try again.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!user || !request || !isBuyer || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const updated = await db.cancelPurchaseRequest(request.id, user.id);
      setRequest(updated);
      setShowCancelConfirm(false);
      setActionFeedback({
        type: 'success',
        text: 'Your request has been cancelled and the seller has been notified.',
      });
      await loadData(true);
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Could not cancel request. Please try again.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !request || !messageText.trim() || sendingMessage) return;
    const recipientId = isSeller ? request.buyer_id : request.seller_id;
    setSendingMessage(true);
    setMessageSentNotice(null);
    setActionFeedback(null);
    try {
      await db.sendInPlatformMessage({
        senderId: user.id,
        senderName: user.full_name || user.company_name || 'MatLink User',
        recipientId,
        requestId: request.id,
        materialId: request.material_id,
        materialTitle: request.material_title || 'Material Listing',
        text: messageText.trim(),
      });
      setMessageText('');
      setMessageSentNotice(
        `Message delivered to ${isSeller ? request.buyer_name || 'buyer' : request.seller_name || 'seller'}.`
      );
      setTimeout(() => setMessageSentNotice(null), 4000);
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Could not send message.',
      });
    } finally {
      setSendingMessage(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#7561A8] mx-auto" />
        <p className="text-sm text-[#8B8D98]">Loading request details...</p>
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="font-display font-bold text-xl text-[#252536]">Request Unavailable</h2>
        <p className="text-sm text-[#8B8D98]">{error || 'This request could not be displayed.'}</p>
        <button
          onClick={() => onNavigate('notifications')}
          className="px-5 py-2.5 rounded-xl bg-[#7561A8] hover:bg-[#51416F] text-white text-xs font-bold"
        >
          Back to Notifications
        </button>
      </div>
    );
  }

  const statusMeta = STATUS_META[request.status] || STATUS_META.pending;
  const StatusIcon = statusMeta.icon;
  const imgUrl = request.material_image || material?.images?.[0] || '';
  const showSellerPhone =
    isSeller || request.status === 'accepted' || request.status === 'completed';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Back Button */}
      <button
        onClick={() => onNavigate(isSeller ? 'seller' : 'buyer')}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#51416F] hover:text-[#7561A8]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {isSeller ? 'Seller Dashboard' : 'My Requests'}
      </button>

      {/* Feedback Banner */}
      {actionFeedback && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {actionFeedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{actionFeedback.text}</span>
        </div>
      )}

      {/* Main Header Card */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono text-[#8B8D98] bg-[#F1F2F5] px-2.5 py-1 rounded-lg">
              Request ID: {request.id.slice(0, 14)}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusMeta.badgeClass}`}
            >
              <StatusIcon className="w-3.5 h-3.5" />
              {statusMeta.label}
            </span>
          </div>
          <h1 className="font-display font-extrabold text-2xl text-[#252536]">
            {request.material_title || 'Material Request'}
          </h1>
          <p className="text-xs text-[#8B8D98] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Submitted on{' '}
            {new Date(request.created_at).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </p>
        </div>

        {/* Action Buttons for Seller / Buyer */}
        <div className="flex flex-wrap items-center gap-2.5">
          {isSeller && request.status === 'pending' && (
            <>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleAccept}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                {actionBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Accept Request
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setShowRejectModal(true)}
                className="px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-60 text-rose-700 text-xs font-bold flex items-center gap-1.5"
              >
                <XCircle className="w-4 h-4" />
                Reject Request
              </button>
            </>
          )}

          {isBuyer && request.status === 'pending' && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setShowCancelConfirm(true)}
              className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1.5"
            >
              <Ban className="w-4 h-4" />
              Cancel Request
            </button>
          )}
        </div>
      </div>

      {/* Status Timeline */}
      <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="space-y-1">
            <div className="w-7 h-7 rounded-full mx-auto bg-emerald-600 text-white flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="font-bold text-[#252536]">Submitted</p>
          </div>
          <div className="space-y-1">
            <div
              className={`w-7 h-7 rounded-full mx-auto flex items-center justify-center ${
                request.status === 'pending'
                  ? 'bg-amber-500 text-white'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              {request.status === 'pending' ? (
                <Clock className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </div>
            <p className="font-bold text-[#252536]">Seller Review</p>
          </div>
          <div className="space-y-1">
            <div
              className={`w-7 h-7 rounded-full mx-auto flex items-center justify-center ${
                request.status === 'accepted' || request.status === 'completed'
                  ? 'bg-emerald-600 text-white'
                  : request.status === 'rejected'
                  ? 'bg-rose-600 text-white'
                  : request.status === 'cancelled'
                  ? 'bg-gray-500 text-white'
                  : 'bg-gray-200 text-gray-500'
              }`}
            >
              {request.status === 'accepted' || request.status === 'completed' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : request.status === 'rejected' ? (
                <XCircle className="w-4 h-4" />
              ) : request.status === 'cancelled' ? (
                <Ban className="w-4 h-4" />
              ) : (
                <Clock className="w-4 h-4" />
              )}
            </div>
            <p className="font-bold text-[#252536]">
              {request.status === 'accepted' || request.status === 'completed'
                ? 'Accepted'
                : request.status === 'rejected'
                ? 'Rejected'
                : request.status === 'cancelled'
                ? 'Cancelled'
                : 'Decision'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Request Details & Material Summary */}
        <div className="lg:col-span-2 space-y-6">
          {/* Request Terms */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4">
            <h2 className="font-display font-bold text-base text-[#252536] border-b border-gray-100 pb-3">
              Request Summary
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#F1F2F5]/70 space-y-1">
                <span className="text-[#8B8D98] block">Requested Quantity</span>
                <p className="text-base font-extrabold text-[#252536]">
                  {request.requested_quantity} {request.unit}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F1F2F5]/70 space-y-1">
                <span className="text-[#8B8D98] block">Proposed Unit Price</span>
                <p className="text-base font-extrabold text-[#7561A8]">
                  ₹{Number(request.offered_price_per_unit).toLocaleString('en-IN')}/{request.unit}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-purple-50/70 space-y-1 col-span-2 sm:col-span-1">
                <span className="text-[#51416F] block">Total Amount</span>
                <p className="text-base font-extrabold text-[#51416F]">
                  ₹{Number(request.total_amount).toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div className="flex items-center gap-2 text-[#51416F]">
                <Truck className="w-4 h-4 text-[#7561A8] shrink-0" />
                <span>
                  Delivery: <strong>{request.delivery_preference}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 text-[#51416F]">
                <MessageSquare className="w-4 h-4 text-[#7561A8] shrink-0" />
                <span>
                  Contact Pref: <strong>{request.contact_preference || 'In-Platform Message'}</strong>
                </span>
              </div>
            </div>

            {request.message && (
              <div className="p-4 rounded-2xl bg-[#F1F2F5] space-y-1">
                <span className="text-[11px] font-bold text-[#51416F] uppercase tracking-wider">
                  Buyer&apos;s Message
                </span>
                <p className="text-sm text-[#252536] leading-relaxed whitespace-pre-line">
                  {request.message}
                </p>
              </div>
            )}

            {request.rejection_reason && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1">
                <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">
                  Seller&apos;s Rejection Note
                </span>
                <p className="text-sm text-rose-900">{request.rejection_reason}</p>
              </div>
            )}
          </div>

          {/* Material Snapshot */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="font-display font-bold text-base text-[#252536] flex items-center gap-2">
                <Package className="w-4 h-4 text-[#7561A8]" />
                Requested Material
              </h2>
              {material && !isSeller && (
                <button
                  onClick={() => onNavigate('material-details', { id: material.id })}
                  className="text-xs font-bold text-[#7561A8] hover:underline inline-flex items-center gap-1"
                >
                  View Material <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              {imgUrl ? (
                <img
                  src={imgUrl}
                  alt={request.material_title || 'Material'}
                  className="w-full sm:w-28 h-28 rounded-2xl object-cover bg-gray-100 shrink-0"
                />
              ) : (
                <div className="w-full sm:w-28 h-28 rounded-2xl bg-gray-100 flex items-center justify-center shrink-0">
                  <Package className="w-8 h-8 text-gray-300" />
                </div>
              )}

              <div className="space-y-1.5 text-xs">
                <p className="text-[11px] font-bold text-[#7561A8]">
                  {material?.category || request.material_category || 'Material'}
                  {material?.condition ? ` • ${material.condition}` : ''}
                </p>
                <h3 className="font-bold text-base text-[#252536]">
                  {material?.title || request.material_title}
                </h3>
                {(material?.location_name || request.material_location) && (
                  <p className="text-[#8B8D98] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {material?.location_name || request.material_location}
                  </p>
                )}
                {material && (
                  <p className="text-[#51416F]">
                    Listed Price: <strong>₹{material.selling_price.toLocaleString('en-IN')}/{material.unit}</strong>
                    {' · '}
                    Current Stock: <strong>{material.available_quantity} {material.unit}</strong>
                  </p>
                )}
                <p className="text-[11px] font-mono text-[#8B8D98]">
                  Material ID: {request.material_id}
                </p>
              </div>
            </div>
          </div>

          {/* In-Platform Message Box */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-3">
            <h2 className="font-display font-bold text-base text-[#252536] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#7561A8]" />
              Send Message to {isSeller ? 'Buyer' : 'Seller'}
            </h2>
            <p className="text-xs text-[#8B8D98]">
              Messages are delivered directly as an in-platform notification linked to this request.
            </p>
            {messageSentNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                {messageSentNotice}
              </div>
            )}
            <form onSubmit={handleSendMessage} className="space-y-3">
              <textarea
                rows={3}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder={
                  isSeller
                    ? 'Share pickup timings, site gate instructions, or price confirmation...'
                    : 'Ask about material loading, inspection visit, or transport...'
                }
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3.5 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
              <button
                type="submit"
                disabled={sendingMessage || !messageText.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#7561A8] hover:bg-[#51416F] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2"
              >
                {sendingMessage ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Send Message
              </button>
            </form>
          </div>
        </div>

        {/* Right: Buyer & Seller Profile Cards */}
        <div className="space-y-6">
          {/* Buyer Card */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B8D98]">
              Buyer Profile
            </span>
            <div className="flex items-center gap-3">
              {request.buyer_avatar_url ? (
                <img
                  src={request.buyer_avatar_url}
                  alt={request.buyer_name || 'Buyer'}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-[#7561A8]/20"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#7561A8]/10 text-[#7561A8] flex items-center justify-center shrink-0">
                  <UserIcon className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#252536] truncate">
                  {request.buyer_name || 'Registered Buyer'}
                </p>
                {request.buyer_company && (
                  <p className="text-xs text-[#51416F] truncate flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#8B8D98] shrink-0" />
                    {request.buyer_company}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-[#51416F] pt-2 border-t border-gray-100">
              {request.buyer_phone && (
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#7561A8]" />
                  <span>{request.buyer_phone}</span>
                </p>
              )}
              {request.buyer_email && (
                <p className="flex items-center gap-2 break-all">
                  <Mail className="w-3.5 h-3.5 text-[#7561A8]" />
                  <span>{request.buyer_email}</span>
                </p>
              )}
            </div>
          </div>

          {/* Seller Card */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B8D98]">
              Seller Profile
            </span>
            <div className="flex items-center gap-3">
              {request.seller_avatar_url ? (
                <img
                  src={request.seller_avatar_url}
                  alt={request.seller_name || 'Seller'}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-[#7561A8]/20"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#7561A8]/10 text-[#7561A8] flex items-center justify-center shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-bold text-sm text-[#252536] truncate">
                    {request.seller_name || 'Registered Seller'}
                  </p>
                  {material?.seller_is_verified && (
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                </div>
                {request.seller_company && (
                  <p className="text-xs text-[#51416F] truncate">{request.seller_company}</p>
                )}
              </div>
            </div>

            {showSellerPhone && request.seller_phone && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2 font-semibold">
                <Phone className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{request.seller_phone}</span>
              </div>
            )}

            {!showSellerPhone && (
              <p className="text-[11px] text-[#8B8D98]">
                Seller contact number is revealed once the request is accepted.
              </p>
            )}

            <button
              type="button"
              onClick={() => onNavigate('seller-profile', { sellerId: request.seller_id })}
              className="w-full py-2 rounded-xl bg-[#F1F2F5] hover:bg-gray-200 text-[#51416F] text-xs font-bold transition-colors"
            >
              View Seller Profile
            </button>
          </div>
        </div>
      </div>

      {/* Reject Reason Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleReject}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display font-bold text-lg text-[#252536]">Reject Material Request</h3>
            <p className="text-xs text-[#8B8D98]">
              Let the buyer know why this request cannot be accepted (optional).
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Material already reserved for another site pickup..."
              className="w-full bg-[#F1F2F5] text-sm p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 text-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-60"
              >
                {actionBusy ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Request Confirmation Modal */}
      {showCancelConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display font-bold text-lg text-[#252536]">Cancel Your Request?</h3>
            <p className="text-xs text-[#8B8D98]">
              This will withdraw your pending request for{' '}
              <strong>
                {request.requested_quantity} {request.unit} of {request.material_title}
              </strong>{' '}
              and notify the seller.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCancelConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 text-gray-700"
              >
                Keep Request
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleCancel}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-60"
              >
                {actionBusy ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
