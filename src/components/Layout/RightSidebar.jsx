import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import ContributorsSidebar from '../ContributorsSidebar';

export default function RightSidebar() {
    const [collapsed, setCollapsed] = useState(false);
    const location = useLocation();

    // Extract classId if we are in a class route
    const classIdMatch = location.pathname.match(/\/c\/([^/]+)/);
    const classId = classIdMatch ? classIdMatch[1] : null;

    return (
        <aside
            className={`bg-surface border-l border-border flex flex-col h-screen sticky top-0 transition-all duration-300 ease-in-out ${collapsed ? 'w-12' : 'w-72'
                }`}
        >
            {/* Header / Toggle */}
            <div className={`p-4 flex items-center border-b border-border ${collapsed ? 'justify-center' : 'justify-between'}`}>
                {!collapsed && (
                    <span className="text-sm font-semibold text-textMain uppercase tracking-wider">
                        Community
                    </span>
                )}
                <button
                    onClick={() => setCollapsed(!collapsed)}
                    className="p-1.5 text-textMuted hover:text-primary hover:bg-surfaceAlt rounded-lg transition-colors"
                    title={collapsed ? "Expand" : "Collapse"}
                >
                    <svg
                        className={`w-5 h-5 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-4">
                {!collapsed ? (
                    <ContributorsSidebar classId={classId} />
                ) : (
                    // Collapsed View Icon
                    <div className="flex flex-col items-center gap-4 mt-4">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary" title="Top Contributors">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
}
