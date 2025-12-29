import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { getTelegramUrl } from '../lib/telegram';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, CheckCircle, ArrowLeft, ChevronDown, Sparkles } from 'lucide-react';
import { pdfjs } from 'react-pdf';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

// PDF Thumbnail Component (Adapted from NoteGallery)
const PdfThumbnail = ({ src, className }) => {
    const [thumbnailUrl, setThumbnailUrl] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const loadThumbnail = async () => {
            try {
                setLoading(true);
                let url = src;
                if (src?.startsWith('tg::')) {
                    url = await getTelegramUrl(src.split('tg::')[1]);
                }
                if (!url) throw new Error('No URL');

                const cacheKey = `pdf_thumb_${src}`;
                const cached = sessionStorage.getItem(cacheKey);
                if (cached) {
                    if (!cancelled) { setThumbnailUrl(cached); setLoading(false); }
                    return;
                }

                const loadingTask = pdfjs.getDocument(url);
                const pdf = await loadingTask.promise;
                const page = await pdf.getPage(1);
                const viewport = page.getViewport({ scale: 0.6 });
                const canvas = document.createElement('canvas');
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
                const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                try { sessionStorage.setItem(cacheKey, dataUrl); } catch (e) { }
                if (!cancelled) setThumbnailUrl(dataUrl);
            } catch (err) {
                if (!cancelled) setError(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        loadThumbnail();
        return () => { cancelled = true; };
    }, [src]);

    if (loading) return <div className="w-full h-full bg-gray-100 animate-pulse" />;

    if (error || !thumbnailUrl) return (
        <div className="w-full h-full bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center text-red-300">
            <span className="text-xs font-bold">PDF</span>
        </div>
    );

    return <img src={thumbnailUrl} alt="" className={`${className} object-cover`} draggable={false} />;
};

// Compact thumbnail
const MiniThumb = ({ src, isPdf }) => {
    const [imgUrl, setImgUrl] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const load = async () => {
            if (!src) { setLoading(false); return; }
            try {
                if (src.startsWith('tg::')) {
                    const url = await getTelegramUrl(src.split('tg::')[1]);
                    setImgUrl(url);
                } else {
                    setImgUrl(src);
                }
            } catch (e) { console.error(e); }
            finally { setLoading(false); }
        };
        load();
    }, [src]);

    if (loading) return <div className="w-full h-full bg-gray-100 animate-pulse rounded-lg" />;

    if (isPdf) {
        return <PdfThumbnail src={src} className="w-full h-full rounded-lg" />;
    }

    if (!imgUrl) return (
        <div className="w-full h-full bg-gradient-to-br from-red-50 to-orange-50 rounded-lg flex items-center justify-center">
            <svg className="w-5 h-5 text-red-300" fill="currentColor" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" /></svg>
        </div>
    );
    return <img src={imgUrl} alt="" className="w-full h-full object-cover rounded-lg" />;
};

export default function ProgressAnalysis() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [classes, setClasses] = useState([]);
    const [selectedClassId, setSelectedClassId] = useState(null);
    const [analysisData, setAnalysisData] = useState(null);
    const [expandedSubjects, setExpandedSubjects] = useState({});
    const [expandedChapters, setExpandedChapters] = useState({});
    const [completedSet, setCompletedSet] = useState(new Set());
    const [initialCompletedSet, setInitialCompletedSet] = useState(new Set());
    const [saving, setSaving] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);

    useEffect(() => { if (user) fetchClasses(); }, [user]);
    useEffect(() => { if (selectedClassId) fetchClassAnalysis(selectedClassId); }, [selectedClassId]);

    const fetchClasses = async () => {
        try {
            const { data, error } = await supabase.from('class_members').select('class_id, classes(id, name, description)').eq('user_id', user.id);
            if (error) console.error('Classes error:', error);
            console.log('Raw class members:', data);
            setClasses(data?.map(d => d.classes).filter(Boolean) || []);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchClassAnalysis = async (classId) => {
        try {
            setLoading(true);
            console.log('Fetching analysis for class:', classId);

            // 1. Get subjects
            const { data: subjects, error: subErr } = await supabase.from('subjects').select('id, name').eq('class_id', classId);
            if (subErr) console.error('Subjects error:', subErr);
            console.log('Subjects found:', subjects);

            if (!subjects?.length) {
                setAnalysisData({ subjects: [], total: 0, completed: 0, percent: 0 });
                setLoading(false);
                return;
            }

            const subjectIds = subjects.map(s => s.id);
            console.log('Subject IDs:', subjectIds);

            // 2. Get chapters
            const { data: chapters, error: chapErr } = await supabase.from('chapters').select('id, name, subject_id').in('subject_id', subjectIds);
            if (chapErr) console.error('Chapters error:', chapErr);
            console.log('Chapters found:', chapters);

            // 3. Get ALL notes for these subjects
            const { data: allNotes, error: notesErr } = await supabase.from('notes').select('*').in('subject_id', subjectIds);
            if (notesErr) console.error('Notes error:', notesErr);
            console.log('Notes found:', allNotes);

            // 4. Get progress
            const { data: progress } = await supabase.from('study_progress').select('note_id').eq('user_id', user.id);
            const completed = new Set(progress?.map(p => p.note_id) || []);
            setCompletedSet(completed);
            setInitialCompletedSet(new Set(completed));
            setHasChanges(false);

            let classTotal = 0, classCompleted = 0;

            const processedSubjects = subjects.map(sub => {
                const subChapters = (chapters || []).filter(c => c.subject_id === sub.id);
                const subNotes = (allNotes || []).filter(n => n.subject_id === sub.id);

                console.log(`Subject ${sub.name}: ${subChapters.length} chapters, ${subNotes.length} notes`);

                let subTotal = 0, subCompleted = 0, processedChapters = [];

                if (subChapters.length > 0) {
                    console.log('Processing chapters for', sub.name);
                    console.log('Chapter IDs:', subChapters.map(c => c.id));
                    console.log('Note chapter_ids:', subNotes.map(n => n.chapter_id));

                    processedChapters = subChapters.map(chap => {
                        const chapNotes = subNotes.filter(n => n.chapter_id === chap.id).sort((a, b) => (a.position || 0) - (b.position || 0));
                        console.log(`  Chapter "${chap.name}" (${chap.id}): ${chapNotes.length} notes`);
                        const completedCount = chapNotes.filter(n => completed.has(n.id)).length;
                        subTotal += chapNotes.length;
                        subCompleted += completedCount;
                        return { ...chap, notes: chapNotes, total: chapNotes.length, completed: completedCount, percent: chapNotes.length ? (completedCount / chapNotes.length) * 100 : 0 };
                    });

                    // Notes without chapter_id
                    const uncategorized = subNotes.filter(n => !n.chapter_id);
                    console.log('  Uncategorized notes:', uncategorized.length);
                    if (uncategorized.length) {
                        const completedCount = uncategorized.filter(n => completed.has(n.id)).length;
                        subTotal += uncategorized.length;
                        subCompleted += completedCount;
                        processedChapters.push({ id: `uncat-${sub.id}`, name: 'Other Files', notes: uncategorized, total: uncategorized.length, completed: completedCount, percent: uncategorized.length ? (completedCount / uncategorized.length) * 100 : 0 });
                    }
                } else {
                    // No chapters - all notes in one group
                    const sorted = subNotes.sort((a, b) => (a.position || 0) - (b.position || 0));
                    const completedCount = sorted.filter(n => completed.has(n.id)).length;
                    subTotal = sorted.length;
                    subCompleted = completedCount;
                    if (sorted.length) {
                        processedChapters.push({ id: `all-${sub.id}`, name: 'All Files', notes: sorted, total: sorted.length, completed: completedCount, percent: sorted.length ? (completedCount / sorted.length) * 100 : 0 });
                    }
                }

                classTotal += subTotal;
                classCompleted += subCompleted;
                return { ...sub, chapters: processedChapters, total: subTotal, completed: subCompleted, percent: subTotal ? (subCompleted / subTotal) * 100 : 0 };
            });

            console.log('Processed subjects:', processedSubjects);
            setAnalysisData({ subjects: processedSubjects, total: classTotal, completed: classCompleted, percent: classTotal ? (classCompleted / classTotal) * 100 : 0 });

            // Expand first subject and its first chapter by default
            if (processedSubjects.length) {
                const firstSub = processedSubjects[0];
                setExpandedSubjects({ [firstSub.id]: true });
                if (firstSub.chapters?.length) {
                    setExpandedChapters({ [firstSub.chapters[0].id]: true });
                }
            }
        } catch (err) { console.error('Analysis error:', err); }
        finally { setLoading(false); }
    };

    const toggleComplete = (noteId) => {
        const isCompleted = completedSet.has(noteId);
        const newSet = new Set(completedSet);
        isCompleted ? newSet.delete(noteId) : newSet.add(noteId);
        setCompletedSet(newSet);
        updateStats(noteId, !isCompleted);

        // Check for changes
        const isDifferent =
            newSet.size !== initialCompletedSet.size ||
            [...newSet].some(x => !initialCompletedSet.has(x));
        setHasChanges(isDifferent);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const added = [...completedSet].filter(x => !initialCompletedSet.has(x));
            const removed = [...initialCompletedSet].filter(x => !completedSet.has(x));

            if (added.length > 0) {
                const toInsert = added.map(noteId => ({ user_id: user.id, note_id: noteId }));
                // Attempt batch insert first
                const { error } = await supabase.from('study_progress').insert(toInsert);

                if (error) {
                    console.warn('Batch insert failed, retrying individually:', error);
                    // Fallback: Insert one by one to handle duplicates locally
                    for (const item of toInsert) {
                        const { error: singleErr } = await supabase.from('study_progress').insert(item);
                        // Ignore unique violation (23505)
                        if (singleErr && singleErr.code !== '23505') {
                            throw singleErr;
                        }
                    }
                }
            }

            if (removed.length > 0) {
                const { error } = await supabase.from('study_progress')
                    .delete()
                    .eq('user_id', user.id)
                    .in('note_id', removed);
                if (error) throw error;
            }

            setInitialCompletedSet(new Set(completedSet));
            setHasChanges(false);
        } catch (err) {
            console.error('Save error:', err);
            alert('Failed to save progress: ' + (err.message || err.code || 'Unknown error'));
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = () => {
        // Revert stats
        // We need to fetch again to correctly reset the stats UI or recalculate completely.
        // Re-fetching is safest to ensure full sync.
        fetchClassAnalysis(selectedClassId);
    };

    const updateStats = (noteId, isNowCompleted) => {
        if (!analysisData) return;
        const delta = isNowCompleted ? 1 : -1;
        setAnalysisData(prev => {
            const newSubjects = prev.subjects.map(sub => {
                let subDelta = 0;
                const newChapters = sub.chapters.map(chap => {
                    if (chap.notes.some(n => n.id === noteId)) {
                        subDelta = delta;
                        const nc = chap.completed + delta;
                        return { ...chap, completed: nc, percent: chap.total ? (nc / chap.total) * 100 : 0 };
                    }
                    return chap;
                });
                if (subDelta) {
                    const nsc = sub.completed + delta;
                    return { ...sub, chapters: newChapters, completed: nsc, percent: sub.total ? (nsc / sub.total) * 100 : 0 };
                }
                return sub;
            });
            const ncc = prev.completed + delta;
            return { ...prev, subjects: newSubjects, completed: ncc, percent: prev.total ? (ncc / prev.total) * 100 : 0 };
        });
    };

    const toggleSubject = (id) => setExpandedSubjects(p => ({ ...p, [id]: !p[id] }));
    const toggleChapter = (id) => setExpandedChapters(p => ({ ...p, [id]: !p[id] }));

    if (loading && !analysisData && !classes.length) return (
        <div className="min-h-screen flex items-center justify-center bg-[#fdfbf9]">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-6 h-6 border-2 border-orange-400/30 border-t-orange-500 rounded-full" />
        </div>
    );

    return (
        <div className="min-h-screen p-6 lg:p-10 bg-[#fdfbf9]">
            {/* Header */}
            <motion.header initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
                <div className="flex items-center gap-3 mb-1">
                    {selectedClassId && (
                        <button onClick={() => { setSelectedClassId(null); setAnalysisData(null); }} className="p-2 -ml-2 text-gray-400 hover:text-gray-900 rounded-full hover:bg-gray-100 transition-colors">
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                    )}
                    <h1 className="text-3xl lg:text-4xl font-display italic text-gray-900">
                        {selectedClassId ? classes.find(c => c.id === selectedClassId)?.name : 'Progress'}
                    </h1>
                </div>
                {!selectedClassId && <p className="text-gray-500 text-sm">Track your study progress</p>}
            </motion.header>

            {/* Class Grid */}
            {!selectedClassId && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {classes.map((cls, i) => (
                        <motion.button
                            key={cls.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            onClick={() => setSelectedClassId(cls.id)}
                            className="group text-left bg-white p-6 rounded-2xl border border-gray-100 hover:border-orange-200 hover:shadow-lg transition-all"
                        >
                            <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500 mb-4 group-hover:scale-105 transition-transform">
                                <BookOpen className="w-6 h-6" />
                            </div>
                            <h3 className="text-base font-semibold text-gray-900 mb-1">{cls.name}</h3>
                            <p className="text-sm text-gray-400">View progress →</p>
                        </motion.button>
                    ))}
                    {!classes.length && !loading && <div className="col-span-full text-center py-16 text-gray-400">No classes found</div>}
                </motion.div>
            )}

            {/* Analysis View */}
            {selectedClassId && analysisData && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                    {/* Progress Card */}
                    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <div className="flex items-end justify-between mb-4">
                            <div>
                                <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">Overall Completion</p>
                                <p className="text-4xl font-bold text-gray-900">{Math.round(analysisData.percent)}%</p>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-gray-500">
                                <CheckCircle className="w-5 h-5 text-green-500" />
                                {analysisData.completed}/{analysisData.total} files
                            </div>
                        </div>
                        <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                            <motion.div initial={{ width: 0 }} animate={{ width: `${analysisData.percent}%` }} transition={{ duration: 0.8, ease: "easeOut" }} className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-full" />
                        </div>
                    </motion.div>

                    {/* Subjects */}
                    <div className="space-y-4">
                        {analysisData.subjects?.map((sub, si) => (
                            <motion.div
                                key={sub.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: si * 0.05 }}
                                className="bg-white rounded-2xl border border-gray-100 overflow-hidden"
                            >
                                {/* Subject Header */}
                                <button onClick={() => toggleSubject(sub.id)} className="w-full p-5 flex items-center justify-between hover:bg-gray-50/50 transition-colors">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                                            <BookOpen className="w-5 h-5 text-blue-500" />
                                        </div>
                                        <div className="text-left">
                                            <h3 className="text-base font-semibold text-gray-900">{sub.name}</h3>
                                            <p className="text-sm text-gray-400">{sub.completed}/{sub.total} files • {Math.round(sub.percent)}%</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="hidden sm:block w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                                            <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${sub.percent}%` }} />
                                        </div>
                                        <motion.div animate={{ rotate: expandedSubjects[sub.id] ? 180 : 0 }} transition={{ duration: 0.2 }}>
                                            <ChevronDown className="w-5 h-5 text-gray-400" />
                                        </motion.div>
                                    </div>
                                </button>

                                {/* Chapters */}
                                <AnimatePresence>
                                    {expandedSubjects[sub.id] && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: "auto", opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.25 }}
                                            className="border-t border-gray-100 overflow-hidden"
                                        >
                                            <div className="p-4 space-y-3">
                                                {sub.chapters?.map(chap => (
                                                    <div key={chap.id} className="bg-gray-50 rounded-xl overflow-hidden">
                                                        {/* Chapter Header */}
                                                        <button onClick={() => toggleChapter(chap.id)} className="w-full p-4 flex items-center justify-between hover:bg-gray-100/50 transition-colors">
                                                            <div className="flex items-center gap-3">
                                                                {chap.percent === 100 ? (
                                                                    <CheckCircle className="w-5 h-5 text-green-500" />
                                                                ) : (
                                                                    <div className="w-5 h-5 rounded-full border-2 border-gray-300" />
                                                                )}
                                                                <span className="text-sm font-medium text-gray-700">{chap.name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-3">
                                                                <span className="text-xs text-gray-400 font-medium">{chap.completed}/{chap.total}</span>
                                                                <motion.div animate={{ rotate: expandedChapters[chap.id] ? 180 : 0 }}>
                                                                    <ChevronDown className="w-4 h-4 text-gray-400" />
                                                                </motion.div>
                                                            </div>
                                                        </button>

                                                        {/* Files Grid */}
                                                        <AnimatePresence>
                                                            {expandedChapters[chap.id] && chap.notes?.length > 0 && (
                                                                <motion.div
                                                                    initial={{ height: 0, opacity: 0 }}
                                                                    animate={{ height: "auto", opacity: 1 }}
                                                                    exit={{ height: 0, opacity: 0 }}
                                                                    className="px-4 pb-4 overflow-hidden"
                                                                >
                                                                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
                                                                        {chap.notes.map((note, idx) => {
                                                                            const done = completedSet.has(note.id);
                                                                            return (
                                                                                <motion.button
                                                                                    key={note.id}
                                                                                    initial={{ opacity: 0, scale: 0.9 }}
                                                                                    animate={{ opacity: 1, scale: 1 }}
                                                                                    transition={{ delay: idx * 0.02 }}
                                                                                    onClick={() => toggleComplete(note.id)}
                                                                                    className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all hover:scale-105 ${done ? 'border-green-400 bg-green-50' : 'border-gray-200 hover:border-orange-300 bg-white'}`}
                                                                                >
                                                                                    <MiniThumb src={note.image_url} isPdf={note.file_type === 'pdf'} />
                                                                                    {done && (
                                                                                        <div className="absolute inset-0 bg-green-500/30 flex items-center justify-center">
                                                                                            <CheckCircle className="w-5 h-5 text-green-600" />
                                                                                        </div>
                                                                                    )}
                                                                                    <div className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-black/50 rounded text-[9px] text-white font-medium backdrop-blur-sm">
                                                                                        {idx + 1}
                                                                                    </div>
                                                                                </motion.button>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </motion.div>
                                                            )}
                                                        </AnimatePresence>

                                                        {expandedChapters[chap.id] && chap.notes?.length === 0 && (
                                                            <div className="px-4 pb-4 text-sm text-gray-400 italic">No files in this chapter</div>
                                                        )}
                                                    </div>
                                                ))}
                                                {!sub.chapters?.length && <p className="text-sm text-gray-400 italic p-2">No content in this subject</p>}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </motion.div>
                        ))}
                        {!analysisData.subjects?.length && <div className="text-center py-12 text-gray-400">No subjects in this class</div>}
                    </div>
                </motion.div>
            )}

            {/* Save/Cancel Bar */}
            <AnimatePresence>
                {hasChanges && (
                    <motion.div
                        initial={{ opacity: 0, y: 50 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 50 }}
                        className="fixed bottom-6 inset-x-0 flex justify-center pointer-events-none"
                    >
                        <div className="bg-white/90 backdrop-blur-md border border-gray-200 shadow-xl rounded-2xl p-2 flex items-center gap-3 pointer-events-auto">
                            <span className="text-sm font-medium text-gray-600 pl-3">Unsaved changes</span>
                            <div className="h-6 w-px bg-gray-200" />
                            <button
                                onClick={handleCancel}
                                disabled={saving}
                                className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                className="px-6 py-2 text-sm font-medium bg-orange-500 text-white hover:bg-orange-600 rounded-xl shadow-md transition-all flex items-center gap-2"
                            >
                                {saving ? (
                                    <>
                                        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }} className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full" />
                                        Saving...
                                    </>
                                ) : (
                                    <>Save Progress</>
                                )}
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
