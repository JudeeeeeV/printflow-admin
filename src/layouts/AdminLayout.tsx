import { Navigate, Outlet, Link, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Dashboard, Group, Logout, Scales, Printer } from '@carbon/icons-react';
import axios from 'axios';
import { ADMIN_API_URL } from '../config/runtime';

export const AdminLayout = () => {
 const location = useLocation();
 const [authenticated, setAuthenticated] = useState<boolean | null>(null);
 const [signingOut, setSigningOut] = useState(false);
 const [logoutError, setLogoutError] = useState('');

 useEffect(() => {
 axios.get(`${ADMIN_API_URL}/auth/session`)
 .then(() => setAuthenticated(true))
 .catch(() => setAuthenticated(false));
 }, []);

 if (authenticated === null) return null;

 if (!authenticated) {
 return <Navigate to="/login" replace />;
 }

 const handleLogout = async () => {
 if (signingOut) return;
 setSigningOut(true);
 setLogoutError('');
 try {
 await axios.post(`${ADMIN_API_URL}/auth/logout`);
 } catch (error) {
 if (!axios.isAxiosError(error) || error.response?.status !== 401) {
 setLogoutError('Sign-out could not be confirmed. Please try again.');
 return;
 }
 } finally {
 setSigningOut(false);
 }
 setAuthenticated(false);
 window.location.href = '/login';
 };

 return (
 <div className="flex h-screen bg-carbon-gray-10 font-sans">
 {/* Sidebar */}
 <aside className="w-64 bg-carbon-blue-60 text-white flex flex-col z-20">
 <div className="p-6 border-b border-gray-800 shrink-0">
 <h1 className="text-2xl font-black tracking-tight">PrintFlow <span className="text-carbon-gray-100">Admin</span></h1>
 </div>

 <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
 <Link
 to="/"
 className={`flex items-center px-4 py-3 font-bold text-sm transition-colors ${
 location.pathname === '/' ? 'bg-carbon-gray-100 text-white ' : 'text-gray-300 hover:text-white'
 }`}
 >
 <Dashboard className="w-5 h-5 mr-3" />
 Verification Requests
 </Link>
 <Link
 to="/manage"
 className={`flex items-center px-4 py-3 font-bold text-sm transition-colors ${
 location.pathname === '/manage' ? 'bg-carbon-gray-100 text-white ' : 'text-gray-300 hover:text-white'
 }`}
 >
 <Group className="w-5 h-5 mr-3" />
 Admin Management
 </Link>
 <Link
 to="/disputes"
 className={`flex items-center px-4 py-3 font-bold text-sm transition-colors ${
 location.pathname === '/disputes' ? 'bg-carbon-gray-100 text-white ' : 'text-gray-300 hover:text-white'
 }`}
 >
 <Scales className="w-5 h-5 mr-3" />
 Payment Disputes
 </Link>
 <Link
 to="/printer-agents"
 className={`flex items-center px-4 py-3 font-bold text-sm transition-colors ${
 location.pathname === '/printer-agents' ? 'bg-carbon-gray-100 text-white ' : 'text-gray-300 hover:text-white'
 }`}
 >
 <Printer className="w-5 h-5 mr-3" />
 Printer Agents
 </Link>
 </nav>

 <div className="p-4 border-t border-gray-800 shrink-0">
 <button
 type="button"
 onClick={handleLogout}
 disabled={signingOut}
 className="flex items-center w-full px-4 py-3 text-sm font-bold text-gray-400 hover:text-white transition-colors"
 >
 <Logout className="w-5 h-5 mr-3" />
 {signingOut ? 'Signing out…' : 'Sign Out'}
 </button>
 {logoutError && <p role="alert" className="mt-2 px-4 text-sm text-white">{logoutError}</p>}
 </div>
 </aside>

 {/* Main Content Area */}
 <main className="flex-1 flex flex-col overflow-hidden relative">
 <Outlet />
 </main>
 </div>
 );
};
