import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import NoteGallery from '../../components/NoteGallery';
import { motion } from 'framer-motion';
import { useStudyTimer } from '../../context/StudyTimerContext';
import { ChevronLeft, Menu, X, BookOpen, FileText, LogOut } from 'lucide-react';

export default function StudySession() {
    const location = useLocation();
    const navigate = useNavigate();
    const { startTimer, stopTimer, isActive, sessionData, startSession, endSession, updateSession, hasActiveSession } = useStudyTimer();

    // Get session params from either location.state (new session) or sessionData (persisted session)
    const params = location.state || sessionData || {};
    const { chapterIds, subjectId, durationMinutes } = params;

    const [loading, setLoading] = useState(true);
    const [chapters, setChapters] = useState([]);
    const [notes, setNotes] = useState([]);
    const [activeChapterId, setActiveChapterId] = useState(sessionData?.activeChapterId || null);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [sessionComplete, setSessionComplete] = useState(false);
    const [debugInfo, setDebugInfo] = useState(null);

    useEffect(() => {
        // If no session params at all, redirect to study dashboard
        if ((!chapterIds || chapterIds.length === 0) && !subjectId) {
            console.log('No session params, redirecting...');
            navigate('/study');
            return;
        }

        // If this is a NEW session from location.state, persist it
        if (location.state && !hasActiveSession) {
            startSession(location.state);
        }

        console.log('Session params:', { chapterIds, subjectId, durationMinutes });
        fetchContent();

        // Start the global timer when session begins (only if not already active)
        if (durationMinutes && !isActive) {
            startTimer(durationMinutes);
        }

        // Auto-hide sidebar on mobile
        if (window.innerWidth < 1024) setSidebarOpen(false);
    }, []);

    const fetchContent = async () => {
        try {
            const { data: userData } = await supabase.auth.getUser();
            if (!userData?.user) {
                navigate('/login');
                return;
            }

            console.log('Fetching content for subjectId:', subjectId, 'chapterIds:', chapterIds);

            // Strategy: ALWAYS fetch notes by subject_id (most reliable)
            // Then fetch chapters for organization

            let notesData = [];
            let chaptersData = [];

            // 1. Fetch by Subject
            if (subjectId) {
                const { data: subNotes, error: notesErr } = await supabase
                    .from('notes')
                    .select('*')
                    .eq('subject_id', subjectId);
                // Removed .order('position') to match ClassNotes.jsx behavior (sorting in JS)

                if (notesErr) console.error('Notes error:', notesErr);
                if (subNotes) notesData.push(...subNotes);
            }

            // 2. Fetch Chapters
            if (chapterIds && chapterIds.length > 0) {
                const { data: chaps, error: chapErr } = await supabase
                    .from('chapters')
                    .select('*')
                    .in('id', chapterIds)
                    .order('created_at');

                if (chapErr) console.error('Chapters error:', chapErr);
                chaptersData = chaps || [];

                // 3. Fetch notes by chapter_ids (to ensure we catch any that missed subject linkage)
                const { data: chapNotes, error: chapNotesErr } = await supabase
                    .from('notes')
                    .select('*')
                    .in('chapter_id', chapterIds);
                // Removed .order('position')

                if (chapNotesErr) console.error('Chapter notes error:', chapNotesErr);
                if (chapNotes) notesData.push(...chapNotes);

                // 4. Fallback: Fetch notes by chapter NAME string (for legacy notes or missing IDs)
                const chapterNames = chaptersData.map(c => c.name).filter(Boolean);
                if (chapterNames.length > 0) {
                    const { data: nameNotes, error: nameErr } = await supabase
                        .from('notes')
                        .select('*')
                        .in('chapter', chapterNames);
                    // Removed .order('position')

                    if (nameErr) console.error('Name notes error:', nameErr);
                    if (nameNotes) notesData.push(...nameNotes);
                }
            }

            // Deduplicate notes by ID
            let uniqueNotes = Array.from(new Map(notesData.map(item => [item.id, item])).values());

            // Sort in JS (safe fallback if position is missing)
            uniqueNotes.sort((a, b) => (a.position || 0) - (b.position || 0));

            setChapters(chaptersData);
            setNotes(uniqueNotes);

            // Set first chapter as active ONLY if not already set (e.g. from persistence)
            if (!activeChapterId && !sessionData?.activeChapterId) {
                if (chaptersData.length > 0) {
                    handleChapterSelect(chaptersData[0].id);
                } else if (chapterIds?.length > 0) {
                    handleChapterSelect(chapterIds[0]);
                }
            }

            console.log('Final state - chapters:', chaptersData.length, 'notes:', uniqueNotes.length);
        } catch (err) {
            console.error('Error fetching session content:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSessionEnd = () => {
        if (window.confirm("Are you sure you want to end this study session?")) {
            endSession();
            setSessionComplete(true);
            setTimeout(() => navigate('/study'), 2000);
        }
    };

    const handleChapterSelect = (id) => {
        setActiveChapterId(id);
        updateSession({ activeChapterId: id });
    };

    // Filter notes for display
    const activeChapter = chapters.find(c => c.id === activeChapterId);

    const activeNotes = activeChapterId
        ? notes.filter(n =>
            n.chapter_id === activeChapterId ||
            (activeChapter && n.chapter === activeChapter.name)
        )
        : notes;

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center bg-[#FDFBF9]">
            <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                className="w-6 h-6 border-2 border-orange-500/30 border-t-orange-500 rounded-full"
            />
        </div>
    );

    if (sessionComplete) return (
        <div className="min-h-screen flex items-center justify-center bg-[#FDFBF9]">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center">
                <div className="w-16 h-16 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-4">
                    <BookOpen className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-display italic text-gray-900 mb-2">Session Complete!</h2>
                <p className="text-gray-500">Redirecting to dashboard...</p>
            </motion.div>
        </div>
    );

    return (
        <div className="min-h-screen flex bg-[#FDFBF9]">
            {/* Mobile Sidebar Backdrop */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-20 lg:hidden backdrop-blur-sm animate-fade-in"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <motion.aside
                initial={false}
                animate={{
                    width: sidebarOpen ? 260 : 0,
                    x: sidebarOpen ? 0 : 0 // Always 0, use width to animate or translate for mobile? 
                    // Better to use translate for mobile drawer effect. 
                    // Let's keep existing width checks but ensure it overlays on mobile.
                }}
                className={`fixed left-0 top-0 h-full bg-white border-r border-gray-100 z-30 overflow-hidden shadow-lg transition-all duration-300 ${!sidebarOpen ? 'w-0' : 'w-[260px]'}`}
            >
                <div className="w-[260px] h-full flex flex-col p-4">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-lg font-display italic text-gray-900">Study Guide</h2>
                        <button onClick={() => setSidebarOpen(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                            <X className="w-4 h-4 text-gray-400" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-2">
                        {chapters.length > 0 ? chapters.map((chap, idx) => {
                            const chapNotes = notes.filter(n => n.chapter_id === chap.id || n.chapter === chap.name);
                            const isActive = activeChapterId === chap.id;
                            return (
                                <button
                                    key={chap.id}
                                    onClick={() => {
                                        handleChapterSelect(chap.id);
                                        // On mobile, close sidebar after selection
                                        if (window.innerWidth < 1024) setSidebarOpen(false);
                                    }}
                                    className={`w-full text-left p-3 rounded-xl transition-all ${isActive
                                        ? 'bg-orange-50 border border-orange-200'
                                        : 'hover:bg-gray-50 border border-transparent'
                                        }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${isActive ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-400'
                                            }`}>{idx + 1}</div>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-sm font-medium truncate ${isActive ? 'text-orange-900' : 'text-gray-700'}`}>
                                                {chap.name}
                                            </p>
                                            <p className="text-xs text-gray-400">
                                                <FileText className="w-3 h-3 inline mr-1" />
                                                {chapNotes.length} files
                                            </p>
                                        </div>
                                    </div>
                                </button>
                            );
                        }) : (
                            <div className="text-center py-8 text-gray-400 text-sm">
                                <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                All content in one view
                            </div>
                        )}
                    </div>

                    <button
                        onClick={handleSessionEnd}
                        className="mt-4 w-full py-3 text-red-500 hover:bg-red-50 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm font-medium"
                    >
                        <LogOut className="w-4 h-4" /> End Session
                    </button>
                </div>
            </motion.aside>

            {/* Main Content */}
            <main
                className={`flex-1 transition-all duration-300 ${sidebarOpen ? 'lg:ml-[260px] lg:w-[calc(100%-260px)]' : 'ml-0 w-full'
                    }`}
            >
                {/* Header */}
                <header className="sticky top-0 z-10 bg-[#FDFBF9]/95 backdrop-blur-sm border-b border-gray-100 px-6 py-4">
                    <div className="flex items-center gap-4">
                        {!sidebarOpen && (
                            <button onClick={() => setSidebarOpen(true)} className="p-2 hover:bg-gray-100 rounded-lg">
                                <Menu className="w-5 h-5 text-gray-600" />
                            </button>
                        )}
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                            <span className="font-medium text-gray-400 uppercase tracking-wide text-xs">Current Chapter</span>
                            <ChevronLeft className="w-4 h-4 rotate-180" />
                            <span className="font-semibold text-gray-900">
                                {chapters.find(c => c.id === activeChapterId)?.name || 'All Content'}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Notes Grid */}
                <div className="p-6">
                    {activeNotes.length > 0 ? (
                        <NoteGallery notes={activeNotes} />
                    ) : (
                        <div className="flex flex-col items-center justify-center py-24 text-gray-400">
                            <BookOpen className="w-16 h-16 mb-4 opacity-40" />
                            <p className="text-lg">No contents in this chapter</p>
                            <p className="text-sm mt-2">
                                {notes.length > 0
                                    ? `Found ${notes.length} total notes - they may not be assigned to chapters`
                                    : 'No files have been uploaded to this subject yet'
                                }
                            </p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
