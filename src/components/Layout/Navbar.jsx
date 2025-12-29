import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
    const { user, signOut } = useAuth();
    const location = useLocation();

    const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

    return (
        <nav className="sticky top-0 z-50 bg-surface/90 backdrop-blur-sm border-b border-border">
            <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
                {/* Logo - Text only, no icon */}
                <Link to="/dashboard" className="group">
                    <span className="text-xl font-display italic text-textMain">
                        opennotes
                    </span>
                </Link>

                {/* Simple text navigation */}
                <div className="flex items-center gap-8">
                    <Link
                        to="/dashboard"
                        className={`text-sm font-medium transition-colors ${isActive('/dashboard') || isActive('/c')
                                ? 'text-primary'
                                : 'text-textMuted hover:text-textMain'
                            }`}
                    >
                        my classes
                    </Link>
                    <Link
                        to="/upload"
                        className={`text-sm font-medium transition-colors ${isActive('/upload')
                                ? 'text-primary'
                                : 'text-textMuted hover:text-textMain'
                            }`}
                    >
                        upload
                    </Link>
                </div>

                {/* Auth - Simple text */}
                <div className="flex items-center gap-6">
                    {user ? (
                        <>
                            <span className="text-sm text-textMuted">
                                {user.user_metadata?.full_name || 'Scholar'}
                            </span>
                            <button
                                onClick={signOut}
                                className="text-sm text-textDim hover:text-primary transition-colors"
                            >
                                sign out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className="text-sm text-textMuted hover:text-textMain transition-colors">
                                log in
                            </Link>
                            <Link
                                to="/signup"
                                className="px-4 py-2 text-sm font-medium bg-primary text-white rounded-full hover:bg-primaryHover transition-colors"
                            >
                                get started
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
}
