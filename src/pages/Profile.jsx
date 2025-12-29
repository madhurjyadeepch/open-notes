import React, { useEffect, useState } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import NoteGallery from '../components/NoteGallery';

export default function Profile() {
    const { userId } = useParams();
    const location = useLocation();
    const classId = location.state?.classId;

    const [stats, setStats] = useState(null);
    const [userNotes, setUserNotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [profileName, setProfileName] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                // Fetch stats (always global)
                const { data: statsData, error: statsError } = await supabase
                    .rpc('get_user_stats', { p_user_id: userId });

                if (statsError) throw statsError;
                if (statsData && statsData.length > 0) setStats(statsData[0]);

                // Fetch user's name
                const { data: nameData } = await supabase
                    .from('notes')
                    .select('uploader')
                    .eq('user_id', userId)
                    .limit(1);

                if (nameData && nameData.length > 0) setProfileName(nameData[0].uploader);

                // Fetch user's notes - filtered by Class if classId exists
                let notesQuery = supabase
                    .from('notes')
                    .select('*, subjects!inner(class_id)')
                    .eq('user_id', userId)
                    .order('created_at', { ascending: false });

                // If classId is present, filter
                if (classId) {
                    notesQuery = notesQuery.eq('subjects.class_id', classId);
                }

                const { data: notesData, error: notesError } = await notesQuery;

                if (notesError) throw notesError;
                setUserNotes(notesData || []);

            } catch (err) {
                console.error('Error fetching profile:', err);
            } finally {
                setLoading(false);
            }
        };

        if (userId) fetchData();
    }, [userId, classId]);

    // Format date nicely
    const formatDate = (dateString) => {
        if (!dateString) return 'Invited recently';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    if (loading) return (
        <div className="flex items-center justify-center min-h-[50vh]">
            <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
    );

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">

            {/* Header Section */}
            <div className="relative overflow-hidden rounded-3xl bg-surface border border-border/50 shadow-sm animate-fade-in">
                {/* Decorative Background */}
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-purple-500/5 opacity-50" />
                <div className="absolute top-0 right-0 p-12 opacity-10">
                    <svg className="w-64 h-64 text-primary" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z" />
                    </svg>
                </div>

                <div className="relative p-8 md:p-10 flex flex-col md:flex-row items-center md:items-start gap-8">
                    {/* Avatar */}
                    <div className="relative group">
                        <div className="w-32 h-32 rounded-full bg-white p-1 shadow-xl">
                            <div className="w-full h-full rounded-full bg-gradient-to-br from-primary to-primaryLight flex items-center justify-center text-5xl font-display text-white shadow-inner">
                                {profileName ? profileName.charAt(0).toUpperCase() : '?'}
                            </div>
                        </div>
                        <div className="absolute bottom-2 right-2 w-8 h-8 bg-green-500 border-4 border-white rounded-full shadow-sm" title="Online" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 text-center md:text-left space-y-3 pt-2">
                        <div>
                            <h1 className="text-4xl font-display font-medium text-textMain tracking-tight">
                                {profileName || 'Anonymous Scholar'}
                            </h1>
                            <p className="text-textMuted flex items-center justify-center md:justify-start gap-2 mt-1">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                Member since {formatDate(stats?.first_upload_date)}
                            </p>
                        </div>

                        {/* Badges / Tags (Mockup for now) */}
                        <div className="flex flex-wrap justify-center md:justify-start gap-2">
                            <span className="px-3 py-1 bg-primary/10 text-primary text-xs font-semibold rounded-full border border-primary/10">
                                Active Contributor
                            </span>
                            <span className="px-3 py-1 bg-purple-50 text-purple-600 text-xs font-semibold rounded-full border border-purple-100">
                                Note Taker
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-slide-up">
                {/* Total Uploads */}
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-medium text-textMain">Contributions</h3>
                    </div>
                    <div className="space-y-1">
                        <span className="text-4xl font-display font-semibold text-textMain display-block">
                            {stats?.total_uploads || 0}
                        </span>
                        <p className="text-sm text-textMuted">Total notes uploaded</p>
                    </div>
                </div>

                {/* Classes Joined */}
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-medium text-textMain">Classes</h3>
                    </div>
                    <div className="space-y-1">
                        <span className="text-4xl font-display font-semibold text-textMain display-block">
                            {stats?.total_classes_joined || 0}
                        </span>
                        <p className="text-sm text-textMuted">Active enrollments</p>
                    </div>
                </div>

                {/* Impact / Engagement (Mock) */}
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-medium text-textMain">Impact</h3>
                    </div>
                    <div className="space-y-1">
                        <span className="text-4xl font-display font-semibold text-textMain display-block">High</span>
                        <p className="text-sm text-textMuted">Community engagement</p>
                    </div>
                </div>
            </div>

            <div className="border-t border-border/50 pt-8"></div>

            {/* Content Section */}
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-display font-medium text-textMain">
                            {classId ? 'Class Contributions' : 'Recent Activity'}
                        </h2>
                        {classId && (
                            <p className="text-sm text-textMuted mt-1">Showing uploads restricted to this class context.</p>
                        )}
                    </div>

                    {classId && (
                        <Link to={`/profile/${userId}`} className="bg-white px-4 py-2 border border-border rounded-lg text-sm text-textMuted hover:text-primary hover:border-primary/30 transition-all shadow-sm">
                            View Global Profile
                        </Link>
                    )}
                </div>

                {/* Gallery */}
                <div className="bg-surface/50 rounded-3xl p-1">
                    {userNotes.length > 0 ? (
                        <NoteGallery notes={userNotes} />
                    ) : (
                        <div className="flex flex-col items-center justify-center py-24 text-center">
                            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                                <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-medium text-textMain mb-1">No contributions found</h3>
                            <p className="text-textMuted max-w-sm mx-auto">
                                {classId
                                    ? "This user hasn't uploaded anything to this class yet."
                                    : "This user hasn't made any contributions to the platform yet."}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
