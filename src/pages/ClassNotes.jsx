import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import NoteGallery from '../components/NoteGallery';
import UploadZone from '../components/UploadZone';
import ErrorBoundary from '../components/ErrorBoundary';
import { generatePDF } from '../lib/pdfGenerator';

export default function ClassNotes() {
    const { subjectId } = useParams();
    const [chapters, setChapters] = useState([]);
    const [notes, setNotes] = useState([]);
    const [subject, setSubject] = useState(null);
    const [loading, setLoading] = useState(true);
    const [newChapterName, setNewChapterName] = useState('');
    const [creatingChapter, setCreatingChapter] = useState(false);
    const [error, setError] = useState(null);
    const [showCreateForm, setShowCreateForm] = useState(false);

    // Multi-select state
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState(new Set());

    const toggleSelection = async (id, action) => {
        if (action === 'delete') {
            if (!window.confirm("Delete this file?")) return;
            try {
                // Single Delete Logic
                const { data: note } = await supabase.from('notes').select('file_path').eq('id', id).single();
                if (note?.file_path) await supabase.storage.from('pdfs').remove([note.file_path]);
                await supabase.from('notes').delete().eq('id', id);
                fetchData();
            } catch (err) { alert(err.message); }
            return;
        }
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedIds(newSet);
    };

    const handleBulkDelete = async () => {
        if (!window.confirm(`Delete ${selectedIds.size} selected items? This cannot be undone.`)) return;
        try {
            const ids = Array.from(selectedIds);

            // 1. Storage cleanup
            const { data: notesToDelete } = await supabase
                .from('notes')
                .select('file_path')
                .in('id', ids);

            if (notesToDelete?.length) {
                const paths = notesToDelete.map(n => n.file_path).filter(Boolean);
                if (paths.length) await supabase.storage.from('pdfs').remove(paths);
            }

            // 2. DB Delete
            const { error } = await supabase.from('notes').delete().in('id', ids);
            if (error) throw error;

            setSelectedIds(new Set());
            setSelectionMode(false);
            fetchData();
        } catch (err) {
            alert('Error deleting: ' + err.message);
        }
    };

    const [downloadingSelected, setDownloadingSelected] = useState(false);

    const handleBulkDownload = async () => {
        if (selectedIds.size === 0) return;
        setDownloadingSelected(true);
        try {
            const selectedNotes = notes.filter(n => selectedIds.has(n.id));
            await generatePDF(selectedNotes, subject?.name || 'selected_notes');
        } catch (err) {
            alert('Error downloading: ' + err.message);
        } finally {
            setDownloadingSelected(false);
        }
    };

    const [downloadingAll, setDownloadingAll] = useState(false);
    const handleDownloadAll = async () => {
        if (notes.length === 0) return;
        setDownloadingAll(true);
        try {
            await generatePDF(notes, subject?.name || 'all_notes');
        } catch (err) {
            alert('Error downloading: ' + err.message);
        } finally {
            setDownloadingAll(false);
        }
    };

    const handleSingleDelete = async (id) => {
        if (!window.confirm("Delete this file?")) return;
        try {
            const { data: note } = await supabase.from('notes').select('file_path').eq('id', id).single();
            if (note?.file_path) await supabase.storage.from('pdfs').remove([note.file_path]);
            await supabase.from('notes').delete().eq('id', id);
            fetchData();
        } catch (err) { alert(err.message); }
    };

    const handleReorder = async (newOrder, chapterId) => {
        // Optimistic Update
        setNotes(prev => {
            const otherNotes = prev.filter(n => n.chapter_id !== chapterId);
            return [...otherNotes, ...newOrder];
        });

        // Persist
        try {
            const updates = newOrder.map((note, index) => ({
                id: note.id,
                position: index
            }));

            for (const update of updates) {
                await supabase.from('notes').update({ position: update.position }).eq('id', update.id);
            }
        } catch (err) {
            console.error("Reorder failed:", err);
        }
    };

    useEffect(() => {
        if (subjectId) fetchData();
    }, [subjectId]);

    const fetchData = async () => {
        try {
            setError(null);
            // Fetch Subject Details
            const { data: subjectData, error: subjectError } = await supabase
                .from('subjects')
                .select('*, classes(id)')
                .eq('id', subjectId)
                .single();

            if (subjectError) throw subjectError;
            setSubject(subjectData);

            // Fetch Chapters
            const { data: chapterData, error: chapterError } = await supabase
                .from('chapters')
                .select('*')
                .eq('subject_id', subjectId)
                .order('created_at');

            if (chapterError) throw chapterError;

            // Fetch Notes
            const { data: notesData, error: notesError } = await supabase
                .from('notes')
                .select('*')
                .eq('subject_id', subjectId);

            if (notesError) throw notesError;

            setChapters(chapterData || []);
            setNotes(notesData || []);
        } catch (error) {
            console.error('Error fetching data:', error);
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateChapter = async (e) => {
        e.preventDefault();
        if (!newChapterName.trim()) return;
        setCreatingChapter(true);
        try {
            const { error } = await supabase.from('chapters').insert({
                subject_id: subjectId,
                name: newChapterName.trim()
            });
            if (error) throw error;
            setNewChapterName('');
            setShowCreateForm(false);
            fetchData();
        } catch (err) {
            alert(err.message);
        } finally {
            setCreatingChapter(false);
        }
    };

    const handleEditChapter = async (chapterId, newName) => {
        try {
            const { error } = await supabase
                .from('chapters')
                .update({ name: newName.trim() })
                .eq('id', chapterId);
            if (error) throw error;
            fetchData();
        } catch (err) {
            alert('Error updating chapter: ' + err.message);
        }
    };

    const handleDeleteChapter = async (chapterId) => {
        if (!window.confirm("Delete this chapter? This action cannot be undone and will remove all notes inside.")) return;
        try {
            // 1. Get notes to clean up storage
            const { data: notes } = await supabase
                .from('notes')
                .select('file_path')
                .eq('chapter_id', chapterId);

            if (notes && notes.length > 0) {
                const paths = notes.map(n => n.file_path).filter(Boolean);
                if (paths.length > 0) {
                    await supabase.storage.from('pdfs').remove(paths);
                }
            }

            // 2. Delete DB records (Cascade handled by DB usually, but manual here for safety)
            await supabase.from('notes').delete().eq('chapter_id', chapterId);
            const { error } = await supabase.from('chapters').delete().eq('id', chapterId);
            if (error) throw error;
            fetchData();
        } catch (err) {
            alert(err.message);
        }
    };

    if (loading) return (
        <div className="flex items-center justify-center min-h-[50vh]">
            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
    );

    if (error) return (
        <div className="p-8 text-center bg-red-50 text-red-600 rounded-3xl m-8">
            <p>Error loading subject: {error}</p>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-50/50">
            {/* Very subtle gradient background */}
            <div className="fixed inset-0 bg-gradient-to-b from-white via-slate-50/50 to-blue-50/30 -z-10" />

            <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 lg:py-12">
                {/* Breadcrumb */}
                <div className="mb-6">
                    <Link
                        to={`/c/${subject?.class_id || ''}`}
                        className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors group"
                    >
                        <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back to subjects
                    </Link>
                </div>

                {/* Header */}
                <header className="mb-10 animate-fade-in">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                        <div>
                            <h1 className="text-3xl lg:text-4xl font-display italic text-slate-800 mb-2">
                                {subject.name}
                            </h1>
                            <div className="flex items-center gap-3 text-slate-500">
                                <span className="flex items-center gap-1.5">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                    </svg>
                                    {chapters.length} chapter{chapters.length !== 1 ? 's' : ''}
                                </span>
                                <span className="text-stone-300">•</span>
                                <span className="flex items-center gap-1.5">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    {notes.length} file{notes.length !== 1 ? 's' : ''}
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 flex-wrap">
                            {/* Bulk Actions */}
                            {notes.length > 0 && (
                                <>
                                    {selectionMode ? (
                                        <div className="flex items-center gap-2 bg-stone-100 rounded-full px-2 py-1">
                                            <span className="text-sm font-medium text-stone-700 px-2">{selectedIds.size} selected</span>
                                            <button
                                                onClick={handleBulkDownload}
                                                disabled={selectedIds.size === 0 || downloadingSelected}
                                                className="px-4 py-2 text-sm font-medium bg-stone-800 text-white rounded-full hover:bg-stone-700 disabled:opacity-50 transition-all flex items-center gap-2"
                                            >
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                                </svg>
                                                {downloadingSelected ? 'Generating...' : `Download`}
                                            </button>
                                            <button
                                                onClick={handleBulkDelete}
                                                disabled={selectedIds.size === 0}
                                                className="px-4 py-2 text-sm font-medium bg-red-500 text-white rounded-full hover:bg-red-600 disabled:opacity-50 transition-all"
                                            >
                                                Delete
                                            </button>
                                            <button
                                                onClick={() => { setSelectionMode(false); setSelectedIds(new Set()); }}
                                                className="px-3 py-2 text-sm text-stone-500 hover:text-stone-800 transition-colors"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => setSelectionMode(true)}
                                            className="px-4 py-2 text-sm font-medium text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-full transition-all"
                                        >
                                            Select
                                        </button>
                                    )}
                                </>
                            )}

                            {!showCreateForm && !selectionMode && (
                                <>
                                    {notes.length > 0 && (
                                        <button
                                            onClick={handleDownloadAll}
                                            disabled={downloadingAll}
                                            className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-all flex items-center gap-2 disabled:opacity-50"
                                        >
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                            </svg>
                                            {downloadingAll ? 'Downloading...' : 'Download All'}
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setShowCreateForm(true)}
                                        className="px-5 py-2.5 text-sm font-medium bg-slate-800 text-white rounded-full hover:bg-slate-700 transition-all flex items-center gap-2 shadow-sm"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                        </svg>
                                        Add Chapter
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </header>

                {/* Create Chapter Form */}
                {showCreateForm && (
                    <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-stone-200/50 p-6 mb-10 max-w-xl shadow-sm animate-fade-in">
                        <form onSubmit={handleCreateChapter} className="flex flex-col sm:flex-row gap-4">
                            <input
                                type="text"
                                placeholder="Chapter name (e.g., Introduction)"
                                className="flex-1 px-4 py-3 bg-stone-50 border-0 rounded-xl focus:ring-2 focus:ring-primary/20"
                                value={newChapterName}
                                onChange={(e) => setNewChapterName(e.target.value)}
                                autoFocus
                            />
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateForm(false)}
                                    className="px-4 py-2 text-sm text-stone-500 hover:text-stone-800 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={creatingChapter || !newChapterName.trim()}
                                    className="px-5 py-2 text-sm font-medium bg-primary text-white rounded-full hover:bg-primaryHover disabled:opacity-50 transition-all"
                                >
                                    {creatingChapter ? 'Creating...' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Content */}
                {chapters.length === 0 ? (
                    <div className="text-center py-20 animate-fade-in">
                        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center">
                            <svg className="w-10 h-10 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                        </div>
                        <h2 className="text-xl font-semibold text-stone-800 mb-2">No chapters yet</h2>
                        <p className="text-stone-500 mb-6">Create a chapter to start organizing your notes.</p>
                        <button
                            onClick={() => setShowCreateForm(true)}
                            className="px-5 py-2.5 text-sm font-medium bg-stone-800 text-white rounded-full hover:bg-stone-700 transition-all"
                        >
                            Create First Chapter
                        </button>
                    </div>
                ) : (
                    <div className="space-y-8 animate-fade-in">
                        {chapters.map(chapter => (
                            <ErrorBoundary key={chapter.id}>
                                <ChapterSection
                                    chapter={chapter}
                                    notes={notes.filter(n => n.chapter_id === chapter.id || n.chapter === chapter.name).sort((a, b) => (a.position - b.position))}
                                    onDelete={() => handleDeleteChapter(chapter.id)}
                                    onEdit={(newName) => handleEditChapter(chapter.id, newName)}
                                    onUploadComplete={fetchData}
                                    subjectId={subjectId}
                                    selectionMode={selectionMode}
                                    selectedIds={selectedIds}
                                    onToggleSelection={toggleSelection}
                                    onSingleDelete={handleSingleDelete}
                                    onReorder={(newOrder) => handleReorder(newOrder, chapter.id)}
                                />
                            </ErrorBoundary>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function ChapterSection({ chapter, notes, onDelete, onEdit, onUploadComplete, subjectId, selectionMode, selectedIds, onToggleSelection, onSingleDelete, onReorder }) {
    const [expanded, setExpanded] = useState(true);
    const [showUpload, setShowUpload] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editName, setEditName] = useState(chapter.name);

    useEffect(() => {
        setEditName(chapter.name);
    }, [chapter.name]);

    const handleSaveEdit = () => {
        if (editName.trim() && editName !== chapter.name) {
            onEdit(editName);
        }
        setIsEditing(false);
    };

    return (
        <div className="mb-12">
            {/* Chapter Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div className="flex-1">
                    {isEditing ? (
                        <div className="flex items-center gap-2 max-w-md">
                            <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="flex-1 px-3 py-1 text-2xl font-display italic text-textMain border border-primary rounded-lg focus:outline-none"
                                autoFocus
                            />
                            <button onClick={handleSaveEdit} className="p-1 text-primary hover:bg-primary/10 rounded">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                            </button>
                            <button onClick={() => setIsEditing(false)} className="p-1 text-textMuted hover:bg-gray-100 rounded">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>
                    ) : (
                        <div className="cursor-pointer inline-flex items-center gap-3" onClick={() => setExpanded(!expanded)}>
                            <div className={`w-6 h-6 rounded-lg bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center transition-transform ${expanded ? '' : ''}`}>
                                <svg className={`w-3 h-3 text-blue-600 transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>
                            </div>
                            <div>
                                <h2 className="text-lg font-semibold text-slate-800 hover:text-blue-600 transition-colors">
                                    {chapter.name}
                                </h2>
                                <p className="text-xs text-slate-500">{notes.length} file{notes.length !== 1 ? 's' : ''}</p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {!isEditing && (
                        <>
                            <button
                                onClick={() => setIsEditing(true)}
                                className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Edit Chapter Name"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                            </button>
                            <button
                                onClick={() => setShowUpload(!showUpload)}
                                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${showUpload
                                    ? 'bg-slate-800 text-white'
                                    : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                {showUpload ? 'Close' : '+ Add File'}
                            </button>
                            <button
                                onClick={onDelete}
                                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                title="Delete Chapter"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                            </button>
                        </>
                    )}
                </div>
            </div>


            {/* Content - No overflow constraint to allow PDF viewer to work properly */}
            {expanded && (
                <div className="mt-6">
                    {showUpload && (
                        <div className="mb-6 p-5 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
                            <UploadZone
                                preSelectedSubjectId={subjectId}
                                preSelectedChapterId={chapter.id}
                                onUploadComplete={() => {
                                    onUploadComplete();
                                    setShowUpload(false);
                                }}
                            />
                        </div>
                    )}

                    {notes.length > 0 ? (
                        <NoteGallery
                            notes={notes}
                            className={chapter.id}
                            selectionMode={selectionMode}
                            selectedIds={selectedIds}
                            onToggleSelection={onToggleSelection}
                            onDelete={onSingleDelete}
                            onReorder={onReorder}
                        />
                    ) : (
                        !showUpload && (
                            <div className="py-4 text-sm text-textMuted italic">
                                No notes here yet.
                            </div>
                        )
                    )}
                </div>
            )}
        </div>
    );
}
