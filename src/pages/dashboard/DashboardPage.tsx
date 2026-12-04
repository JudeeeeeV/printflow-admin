import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { TableSkeleton } from '../../components/common/TableSkeleton';
import { AlertModal } from '../../components/common/AlertModal';
import { CheckmarkFilled, CloseOutline, ChevronRight, Document } from '@carbon/icons-react';
import { ADMIN_API_URL as API_URL } from '../../config/runtime';
import { useDataEvents } from '../../hooks/useDataEvents';
import { cachedGet, invalidateAdminCache } from '../../services/cachedGet';

interface PendingShop {
 id: string;
 name: string;
 updated_at: string;
 submission_version: string;
 business_permit_url?: string | null;
 ai_suggestion?: 'ACCEPT' | 'DENY' | null;
 ai_reasoning?: string | null;
}

export const DashboardPage = () => {
 const [shops, setShops] = useState<PendingShop[]>([]);
 const [loading, setLoading] = useState(true);
 const [selectedShop, setSelectedShop] = useState<PendingShop | null>(null);
 const [isVerifying, setIsVerifying] = useState(false);
 const [rejectReason, setRejectReason] = useState('');
 const [showRejectInput, setShowRejectInput] = useState(false);
 const [currentPage, setCurrentPage] = useState(1);
 const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
 const [confirmation, setConfirmation] = useState('');
 const reason = rejectReason.trim();
 const reasonValid = reason.length > 0 && Array.from(reason).length <= 1000;
 const PAGE_SIZE = 10;

 const fetchShops = useCallback(async () => {
 try {
 setShops(await cachedGet<PendingShop[]>(`${API_URL}/shops/pending`));
 } catch (err) {
 console.error('Failed to fetch pending shops', err);
 } finally {
 setLoading(false);
 }
 }, []);

 useEffect(() => {
 const timer = window.setTimeout(() => void fetchShops(), 0);
 return () => window.clearTimeout(timer);
 }, [fetchShops]);

 useDataEvents(['shops'], () => void fetchShops());

 const closeReview = () => {
 setSelectedShop(null);
 setRejectReason('');
 setShowRejectInput(false);
 };

 const handleVerify = async (status: 'VERIFIED' | 'REJECTED') => {
 if (!selectedShop || isVerifying) return;
 if (status === 'REJECTED' && !showRejectInput) {
 setShowRejectInput(true);
 return;
 }
 if (status === 'REJECTED' && !reasonValid) return;

 setIsVerifying(true);
 setConfirmation('');
 try {
 const { data } = await axios.post<{ email_queued: boolean }>(`${API_URL}/shops/${selectedShop.id}/verify`, {
 status,
 submissionVersion: selectedShop.submission_version,
 ...(status === 'REJECTED' ? { reason } : {}),
 });
 invalidateAdminCache();
 setShops(prev => prev.filter(shop => shop.id !== selectedShop.id));
 closeReview();
 if (data.email_queued) setConfirmation('Application rejected. Email queued.');
 } catch (err) {
 if (axios.isAxiosError(err) && err.response?.status === 409) {
 invalidateAdminCache();
 closeReview();
 await fetchShops();
 setNotice({
 title: 'Application changed',
 message: 'The shop submitted a replacement or another admin reviewed the application. Please review the latest queue.',
 });
 } else {
 setNotice({
 title: 'Verification failed',
 message: 'The verification request could not be processed. Please try again.',
 });
 }
 } finally {
 setIsVerifying(false);
 }
 };

 if (loading) return <TableSkeleton columns={6} rows={5} />;

 return (
 <div className="flex h-full relative">
 {/* Main Queue List */}
 <div className="flex-1 p-8 overflow-y-auto">
 <div className="max-w-4xl">
 <AlertModal
 isOpen={Boolean(notice)}
 title={notice?.title || ''}
 message={notice?.message || ''}
 onClose={() => setNotice(null)}
 />
 <div role="status" className={confirmation ? 'mb-5 border-l-4 border-green-600 bg-green-50 p-3 text-sm text-carbon-gray-100' : 'sr-only'}>
 {confirmation}
 </div>
 <h2 className="text-3xl font-black text-carbon-gray-100 mb-2">Verification Requests</h2>
 <p className="text-gray-500 font-medium mb-8">Review print shops waiting for business permit verification.</p>

 {shops.length === 0 ? (
 <div className="text-center py-16 bg-white border border-[#e0e0e0] ">
 <CheckmarkFilled className="w-16 h-16 text-gray-300 mx-auto mb-4" />
 <p className="text-gray-500 font-bold text-lg">You're all caught up!</p>
 </div>
 ) : (
 <>
 <div className="space-y-4">
 <AnimatePresence>
 {shops
 .slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
 .map((shop, i) => (
 <motion.div
 key={shop.id}
 initial={{ opacity: 0, y: 20 }}
 animate={{ opacity: 1, y: 0 }}
 exit={{ opacity: 0, scale: 0.95 }}
 transition={{ delay: i * 0.05 }}
 onClick={() => {
 if (isVerifying) return;
 setSelectedShop(shop);
 setShowRejectInput(false);
 setRejectReason('');
 setConfirmation('');
 }}
 className={`bg-white border p-6 cursor-pointer hover: transition-all flex items-center justify-between ${
 selectedShop?.id === shop.id ? 'border-black ring-1 ring-black' : 'border-[#e0e0e0] hover:border-[#8d8d8d]'
 }`}
 >
 <div>
 <h3 className="text-xl font-black text-carbon-gray-100">{shop.name}</h3>
 <p className="text-sm text-gray-500 font-medium mt-1">
 Submitted: {new Date(shop.updated_at).toLocaleDateString()}
 </p>
 </div>
 <div className="flex items-center space-x-6">
 {shop.ai_suggestion && (
 <div className={`px-3 py-1 text-xs font-bold ${
 shop.ai_suggestion === 'ACCEPT' ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-carbon-gray-100'
 }`}>
 AI: {shop.ai_suggestion}
 </div>
 )}
 <ChevronRight className="w-5 h-5 text-gray-400" />
 </div>
 </motion.div>
 ))}
 </AnimatePresence>
 </div>
 {/* Pagination */}
 {Math.ceil(shops.length / PAGE_SIZE) > 1 && (
 <div className="flex items-center justify-between mt-6">
 <span className="text-xs font-medium text-gray-500">Page {currentPage} of {Math.ceil(shops.length / PAGE_SIZE)} · {shops.length} total</span>
 <div className="flex items-center gap-1">
 <button
 onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
 disabled={currentPage === 1}
 className="px-3 py-1.5 text-xs font-bold border border-[#8d8d8d] bg-white text-gray-700 hover:bg-carbon-gray-10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
 >Prev</button>
 {Array.from({ length: Math.ceil(shops.length / PAGE_SIZE) }, (_, i) => i + 1).map(page => (
 <button
 key={page}
 onClick={() => setCurrentPage(page)}
 className={`px-3 py-1.5 text-xs font-bold border transition-colors ${
 currentPage === page
 ? 'bg-gray-900 text-white border-gray-900'
 : 'bg-white text-gray-700 border-[#8d8d8d] hover:bg-carbon-gray-10'
 }`}
 >{page}</button>
 ))}
 <button
 onClick={() => setCurrentPage(p => Math.min(Math.ceil(shops.length / PAGE_SIZE), p + 1))}
 disabled={currentPage === Math.ceil(shops.length / PAGE_SIZE)}
 className="px-3 py-1.5 text-xs font-bold border border-[#8d8d8d] bg-white text-gray-700 hover:bg-carbon-gray-10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
 >Next</button>
 </div>
 </div>
 )}
 </>
 )}
 </div>
 </div>

 {/* Slide-over Review Panel */}
 <AnimatePresence>
 {selectedShop && (
 <>
 <motion.div
 initial={{ opacity: 0 }}
 animate={{ opacity: 1 }}
 exit={{ opacity: 0 }}
 onClick={() => { if (!isVerifying) closeReview(); }}
 className="fixed inset-0 bg-carbon-blue-100/40 backdrop-blur-sm z-30"
 />
 <motion.div
 initial={{ x: '100%', boxShadow: '-20px 0 40px rgba(0,0,0,0)' }}
 animate={{ x: 0, boxShadow: '-20px 0 40px rgba(0,0,0,0.1)' }}
 exit={{ x: '100%', boxShadow: '-20px 0 40px rgba(0,0,0,0)' }}
 transition={{ type: 'spring', damping: 25, stiffness: 200 }}
 className="fixed top-0 right-0 h-full w-full max-w-lg bg-white z-40 overflow-y-auto flex flex-col border-l border-[#e0e0e0]"
 >
 <div className="p-6 border-b border-gray-100 sticky top-0 bg-white/90 backdrop-blur z-10 flex justify-between items-start">
 <div>
 <h3 className="text-2xl font-black text-carbon-gray-100">{selectedShop.name}</h3>
 <p className="text-sm text-gray-500 font-medium">Verification Review</p>
 </div>
 <button onClick={closeReview} disabled={isVerifying} className="p-2 text-gray-400 hover:bg-gray-100 transition-colors">
 <CloseOutline className="w-6 h-6" />
 </button>
 </div>

 <div className="p-6 flex-1 space-y-8">
 <div>
 <h4 className="font-bold text-sm text-carbon-gray-100 flex items-center mb-4">
 <Document className="w-4 h-4 mr-2 text-gray-500" />
 Business Permit
 </h4>
 {selectedShop.business_permit_url ? (
 <div className="border border-[#e0e0e0] overflow-hidden bg-carbon-gray-10 relative aspect-[3/4]">
 {/* Ideally use an iframe or PDF viewer here if it's a PDF */}
 <iframe src={selectedShop.business_permit_url} referrerPolicy="no-referrer" title="Business permit" className="w-full h-full object-contain" />
 </div>
 ) : (
 <div className="p-8 bg-carbon-gray-10 border border-dashed border-[#8d8d8d] text-center">
 <p className="text-sm text-gray-500 italic">No document uploaded.</p>
 </div>
 )}
 </div>

 <div>
 <h4 className="font-bold text-sm text-carbon-gray-100 mb-2">Agentic AI Analysis</h4>
 <div className={`p-4 border ${
 selectedShop.ai_suggestion === 'ACCEPT' ? 'bg-green-50 border-green-200' : 
 selectedShop.ai_suggestion === 'DENY' ? 'bg-gray-100 border-gray-300' : 'bg-carbon-gray-10 border-[#e0e0e0]'
 }`}>
 <p className="text-sm text-gray-800 leading-relaxed">
 {selectedShop.ai_reasoning || 'No AI reasoning provided yet.'}
 </p>
 </div>
 </div>
 </div>

 <div className="p-6 border-t border-[#e0e0e0] bg-carbon-gray-10 mt-auto">
 <button
 onClick={() => handleVerify('VERIFIED')}
 disabled={isVerifying}
 className="w-full py-4 bg-green-600 hover:bg-green-700 text-white font-black text-lg transition-transform active:scale-[0.98] disabled:opacity-50 mb-4"
 >
 Approve Shop
 </button>

 <AnimatePresence>
 {showRejectInput && (
 <motion.div
 initial={{ opacity: 0, height: 0 }}
 animate={{ opacity: 1, height: 'auto' }}
 exit={{ opacity: 0, height: 0 }}
 className="overflow-hidden mb-4"
 >
 <label htmlFor="shop-rejection-reason" className="block text-sm font-bold text-gray-700 mb-1">Rejection Reason</label>
 <p id="shop-rejection-help" className="mb-2 text-sm text-gray-600">
 The shop will see this reason on its dashboard and in the email. Enter 1–1,000 characters.
 </p>
 <textarea
 id="shop-rejection-reason"
 aria-describedby="shop-rejection-help"
 disabled={isVerifying}
 value={rejectReason}
 onChange={(e) => setRejectReason(e.target.value)}
 className="w-full p-3 border border-[#8d8d8d] focus:outline-carbon-blue-60 focus:border-black text-sm"
 rows={3}
 placeholder="Explain why the permit is rejected..."
 />
 </motion.div>
 )}
 </AnimatePresence>

 <button
 onClick={() => handleVerify('REJECTED')}
 disabled={isVerifying || (showRejectInput && !reasonValid)}
 className="w-full py-3 bg-white hover:bg-gray-100 text-carbon-gray-100 font-bold border-2 border-gray-300 hover:border-carbon-gray-100 transition-colors disabled:opacity-50 "
 >
 {showRejectInput ? 'Confirm Rejection' : 'Reject Shop'}
 </button>
 </div>
 </motion.div>
 </>
 )}
 </AnimatePresence>
 </div>
 );
};
