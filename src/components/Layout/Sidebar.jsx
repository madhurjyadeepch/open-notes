import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { useGemini } from '../../context/GeminiContext';

export default function Sidebar() {
    const { user, signOut } = useAuth();
    const { apiKey, setApiKey, isConfigured } = useGemini();
    const location = useLocation();
    const [requestCount, setRequestCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const [showAiSettings, setShowAiSettings] = useState(false);
    const [tempApiKey, setTempApiKey] = useState('');

    // Close sidebar on route change
    useEffect(() => {
        setIsOpen(false);
    }, [location.pathname]);

    // Extract classId if we are in a class route
    const classIdMatch = location.pathname.match(/\/c\/([^/]+)/);
    const classId = classIdMatch ? classIdMatch[1] : null;

    useEffect(() => {
        const fetchCount = async () => {
            const { count } = await supabase
                .from('requests')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'open');
            setRequestCount(count || 0);
        };
        fetchCount();

        // Optional: Subscribe to changes for realtime updates
        const channel = supabase.channel('requests_count')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'requests' }, () => fetchCount())
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, []);

    const navItems = [
        {
            path: '/dashboard', label: 'Home', icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
            )
        },
        {
            path: '/requests', label: 'Requests', icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
            ),
            badge: requestCount > 0 ? requestCount : null
        },
        {
            path: '/upload', label: 'Upload', icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
            )
        },
        {
            path: '/study', label: 'Study Mode', icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
            )
        },
        {
            path: '/analysis', label: 'Progress Analysis', icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2v-6a2 2 0 00-2-2h-2a2 2 0 00-2 2v6" />
                </svg>
            )
        },
    ];

    return (
        <>
            {/* Mobile Header */}
            <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-surface border-b border-border z-40 flex items-center justify-between px-4">
                <Link to="/dashboard" className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <svg className="w-4 h-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                    </div>
                    <span className="font-semibold text-textMain">opennotes</span>
                </Link>
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="p-2 text-textMuted hover:text-textMain rounded-lg"
                >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {isOpen ? (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
                        ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
                        )}
                    </svg>
                </button>
            </div>

            {/* Backdrop */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm animate-fade-in"
                    onClick={() => setIsOpen(false)}
                />
            )}

            {/* Sidebar Container */}
            <aside
                className={`
                    fixed lg:sticky top-0 inset-y-0 left-0 z-50 
                    w-64 bg-surface border-r border-border flex flex-col h-screen 
                    transform transition-transform duration-300 ease-in-out
                    ${isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0 lg:shadow-none'}
                `}
            >
                {/* Logo (Desktop) */}
                <div className="p-6 border-b border-border shrink-0 hidden lg:block">
                    <Link to="/dashboard" className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                            <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                        </div>
                        <span className="text-lg font-semibold text-textMain">opennotes</span>
                    </Link>
                </div>

                {/* Mobile Header inside drawer (to close) */}
                <div className="lg:hidden p-4 border-b border-border flex items-center justify-between">
                    <span className="font-semibold text-textMain pl-2">Menu</span>
                    <button
                        onClick={() => setIsOpen(false)}
                        className="p-2 text-textMuted hover:text-textMain rounded-lg"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Navigation & Contributors */}
                <div className="flex-1 overflow-y-auto min-h-0 flex flex-col">
                    <nav className="p-4 space-y-2 shrink-0">
                        {navItems.map((item) => {
                            const isActive = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
                            return (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive
                                        ? 'bg-primary/10 text-primary'
                                        : 'text-textMuted hover:bg-surfaceAlt hover:text-textMain'
                                        }`}
                                >
                                    {item.icon}
                                    <span className="text-sm font-medium">{item.label}</span>
                                    {item.badge && (
                                        <span className="flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-bold text-white bg-red-500 rounded-full ml-auto">
                                            {item.badge}
                                        </span>
                                    )}
                                </NavLink>
                            );
                        })}
                    </nav>

                    {/* AI Settings Section */}
                    <div className="px-4 py-3 border-t border-border">
                        <button
                            onClick={() => setShowAiSettings(!showAiSettings)}
                            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-surfaceAlt transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center">
                                    <svg className="w-4 h-4 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <span className="text-sm font-medium text-textMain">AI Settings</span>
                            </div>
                            <svg className={`w-4 h-4 text-textMuted transition-transform ${showAiSettings ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>

                        {showAiSettings && (
                            <div className="mt-2 px-3 py-3 bg-surfaceAlt rounded-xl space-y-3">
                                {/* Status indicator - only shown when expanded */}
                                <div className={`flex items-center gap-2 px-2 py-1.5 rounded-lg ${isConfigured ? 'bg-green-50' : 'bg-amber-50'}`}>
                                    <div className={`w-2 h-2 rounded-full ${isConfigured ? 'bg-green-500' : 'bg-amber-500'}`} />
                                    <span className={`text-xs font-medium ${isConfigured ? 'text-green-700' : 'text-amber-700'}`}>
                                        {isConfigured ? 'API Key Configured' : 'API Key Not Set'}
                                    </span>
                                </div>
                                <div>
                                    <label className="text-xs font-medium text-textMuted mb-1 block">Gemini API Key</label>
                                    <input
                                        type="password"
                                        placeholder={isConfigured ? '••••••••••••••••' : 'Enter your API key'}
                                        value={tempApiKey}
                                        onChange={(e) => setTempApiKey(e.target.value)}
                                        className="w-full px-3 py-2 text-sm rounded-lg bg-background border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => {
                                            if (tempApiKey.trim()) {
                                                setApiKey(tempApiKey.trim());
                                                setTempApiKey('');
                                            }
                                        }}
                                        disabled={!tempApiKey.trim()}
                                        className="flex-1 py-2 text-xs font-medium bg-primary text-white rounded-lg hover:bg-primaryHover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                    >
                                        Save Key
                                    </button>
                                    {isConfigured && (
                                        <button
                                            onClick={() => {
                                                setApiKey('');
                                                setTempApiKey('');
                                            }}
                                            className="px-3 py-2 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                                <a
                                    href="https://aistudio.google.com/app/apikey"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-center text-xs text-primary hover:underline"
                                >
                                    Get free API key →
                                </a>
                            </div>
                        )}
                    </div>
                </div>

                {/* User */}
                <div className="p-4 border-t border-border">
                    <Link
                        to={`/profile/${user?.id}`}
                        state={{ classId }}
                        className="flex items-center gap-3 mb-3 group"
                    >
                        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-sm group-hover:bg-primary group-hover:text-white transition-colors">
                            {user?.user_metadata?.full_name?.[0]?.toUpperCase() || 'U'}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-textMain truncate group-hover:text-primary transition-colors">
                                {user?.user_metadata?.full_name || 'Scholar'}
                            </p>
                            <p className="text-xs text-textDim truncate">{user?.email}</p>
                        </div>
                    </Link>
                    <button
                        onClick={signOut}
                        className="w-full flex items-center justify-start gap-2 px-4 py-2 text-sm text-textMuted hover:text-primary hover:bg-primaryLight rounded-lg transition-colors"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        <span>Sign out</span>
                    </button>
                </div>
            </aside>
        </>
    );
}
