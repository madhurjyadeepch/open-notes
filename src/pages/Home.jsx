import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import TopContributors from '../components/TopContributors';
import RightSidebar from '../components/Layout/RightSidebar';

export default function Home() {
    const { classId } = useParams();
    const [classDetails, setClassDetails] = useState(null);
    const [subjects, setSubjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newSubjectName, setNewSubjectName] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [showForm, setShowForm] = useState(false);

    // Edit state
    const [editingId, setEditingId] = useState(null);
    const [editName, setEditName] = useState('');
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);



    useEffect(() => {
        if (classId) {
            fetchClassDetails();
            fetchClassDetails();
            fetchSubjects();
        }
    }, [classId]);



    const fetchClassDetails = async () => {
        const { data } = await supabase.from('classes').select('*').eq('id', classId).single();
        if (data) setClassDetails(data);
    };

    const fetchSubjects = async () => {
        try {
            let query = supabase
                .from('subjects')
                .select('*, notes(count)')
                .order('created_at', { ascending: true });

            if (classId) query = query.eq('class_id', classId);

            const { data, error } = await query;
            if (error) throw error;
            setSubjects(data || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!newSubjectName.trim()) return;
        setIsCreating(true);

        try {
            const { error } = await supabase
                .from('subjects')
                .insert({ name: newSubjectName.trim(), class_id: classId });

            if (error) throw error;
            setNewSubjectName('');
            setShowForm(false);
            fetchSubjects();
        } catch (err) {
            alert('Error: ' + err.message);
        } finally {
            setIsCreating(false);
        }
    };

    const handleEdit = async (subjectId) => {
        if (!editName.trim()) return;
        try {
            const { error } = await supabase
                .from('subjects')
                .update({ name: editName.trim() })
                .eq('id', subjectId);
            if (error) throw error;
            setEditingId(null);
            fetchSubjects();
        } catch (err) {
            alert('Error updating subject: ' + err.message);
        }
    };

    const handleDelete = async (subjectId) => {
        try {
            // Get all notes to find file paths for storage cleanup
            const { data: notes, error: fetchError } = await supabase
                .from('notes')
                .select('file_path')
                .eq('subject_id', subjectId);

            if (fetchError) throw fetchError;

            // Delete files from storage
            if (notes && notes.length > 0) {
                const filePaths = notes.map(n => n.file_path).filter(Boolean);
                if (filePaths.length > 0) {
                    const { error: storageError } = await supabase.storage
                        .from('pdfs') // Assuming bucket is 'pdfs'
                        .remove(filePaths);
                    if (storageError) console.error('Storage cleanup error:', storageError);
                }
            }

            // Database cascade delete (Notes & Chapters first)
            await supabase.from('notes').delete().eq('subject_id', subjectId);
            await supabase.from('chapters').delete().eq('subject_id', subjectId);

            const { error } = await supabase.from('subjects').delete().eq('id', subjectId);
            if (error) throw error;

            setShowDeleteConfirm(null);
            fetchSubjects();
        } catch (err) {
            alert('Error deleting subject: ' + err.message);
        }
    };

    const startEdit = (subject) => {
        setEditingId(subject.id);
        setEditName(subject.name);
    };

    // Subject card colors
    const cardColors = [
        'from-sky-50 to-blue-50 border-sky-100',
        'from-emerald-50 to-green-50 border-emerald-100',
        'from-amber-50 to-orange-50 border-amber-100',
        'from-rose-50 to-pink-50 border-rose-100',
        'from-violet-50 to-purple-50 border-violet-100',
    ];

    const [showMobileCommunity, setShowMobileCommunity] = useState(false);

    return (
        <div className="min-h-screen p-4 md:p-8 lg:p-12 lg:pr-80 transition-all duration-300">
            {/* Breadcrumb & Mobile Actions */}
            <div className="flex items-center justify-between mb-6 lg:mb-8">
                <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-2 text-sm text-textMuted hover:text-primary transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
                    </svg>
                    Back to classes
                </Link>

                <div className="flex items-center gap-3">
                    {/* Settings Link */}
                    <Link
                        to={`/c/${classId}/settings`}
                        className="inline-flex items-center gap-2 text-sm text-textMuted hover:text-primary transition-colors"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span className="hidden sm:inline">Settings</span>
                    </Link>

                    {/* Mobile Community Toggle */}
                    <button
                        onClick={() => setShowMobileCommunity(true)}
                        className="lg:hidden p-2 text-textMuted hover:text-primary rounded-lg bg-surface border border-border"
                        title="View Community"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Header */}
            <header className="mb-8 lg:mb-12 animate-fade-in">
                <h1 className="text-3xl lg:text-5xl font-display italic text-textMain mb-3 break-words">
                    {classDetails?.name || 'Loading...'}
                </h1>
                <p className="text-sm lg:text-base text-textMuted">
                    {subjects.length === 0
                        ? "No subjects yet. Add your first one below."
                        : `${subjects.length} subject${subjects.length !== 1 ? 's' : ''} in this class`
                    }
                </p>
            </header>

            {/* Add Subject */}
            {!showForm ? (
                <button
                    onClick={() => setShowForm(true)}
                    className="px-5 py-2.5 text-sm font-medium border border-border rounded-full text-textMain hover:border-primary hover:text-primary transition-colors mb-10"
                >
                    Add subject
                </button>
            ) : (
                <div className="card p-6 mb-10 max-w-xl animate-fade-in">
                    <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-4">
                        <input
                            type="text"
                            placeholder="Subject name (e.g., Linear Algebra)"
                            className="flex-1 px-4 py-3"
                            value={newSubjectName}
                            onChange={(e) => setNewSubjectName(e.target.value)}
                            autoFocus
                        />
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="px-4 py-2 text-sm text-textMuted hover:text-textMain"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isCreating || !newSubjectName.trim()}
                                className="px-5 py-2 text-sm font-medium bg-primary text-white rounded-full hover:bg-primaryHover disabled:opacity-50"
                            >
                                {isCreating ? 'Creating...' : 'Create'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Subjects */}
            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                </div>
            ) : subjects.length === 0 ? (
                <div className="text-center py-16 animate-fade-in">
                    <div className="text-6xl mb-4">📖</div>
                    <h2 className="text-xl font-semibold text-textMain mb-2">No subjects yet</h2>
                    <p className="text-textMuted">Add a subject to start organizing your notes.</p>
                </div>
            ) : (
                <section className="animate-fade-in">
                    <h2 className="text-lg font-semibold text-textMain mb-6">Subjects</h2>
                    {/* Responsive Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                        {subjects.map((subject, index) => {
                            const colorClass = cardColors[index % cardColors.length];
                            const pages = subject.notes?.[0]?.count || 0;
                            const isEditing = editingId === subject.id;
                            const isDeleting = showDeleteConfirm === subject.id;

                            return (
                                <div
                                    key={subject.id}
                                    className={`group relative bg-gradient-to-br ${colorClass} border rounded-2xl p-5 transition-all ${!isEditing && !isDeleting ? 'hover:-translate-y-1 hover:shadow-card' : ''}`}
                                >
                                    {/* Edit Mode */}
                                    {isEditing ? (
                                        <div className="space-y-3">
                                            <input
                                                type="text"
                                                value={editName}
                                                onChange={(e) => setEditName(e.target.value)}
                                                className="w-full px-3 py-2 text-sm rounded-lg"
                                                autoFocus
                                            />
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleEdit(subject.id)}
                                                    className="flex-1 px-3 py-1.5 text-xs bg-primary text-white rounded-lg"
                                                >
                                                    Save
                                                </button>
                                                <button
                                                    onClick={() => setEditingId(null)}
                                                    className="px-3 py-1.5 text-xs text-textMuted"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    ) : isDeleting ? (
                                        <div className="space-y-3">
                                            <p className="text-sm text-textMain">Delete "{subject.name}"?</p>
                                            <p className="text-xs text-textMuted">This will remove all notes.</p>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleDelete(subject.id)}
                                                    className="flex-1 px-3 py-1.5 text-xs bg-red-600 text-white rounded-lg"
                                                >
                                                    Delete
                                                </button>
                                                <button
                                                    onClick={() => setShowDeleteConfirm(null)}
                                                    className="px-3 py-1.5 text-xs text-textMuted"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Normal View */}
                                            <Link to={`/class/${subject.id}`} className="block">
                                                <div className="aspect-[3/2] lg:aspect-[3/4] rounded-xl bg-white/60 mb-4 flex items-center justify-center shadow-sm">
                                                    <img
                                                        src="https://em-content.zobj.net/source/apple/391/page-facing-up_1f4c4.png"
                                                        alt="Page"
                                                        className="w-12 h-12 object-contain"
                                                    />
                                                </div>
                                                <h3 className="font-semibold text-textMain text-sm leading-tight mb-1 line-clamp-2 group-hover:text-primary transition-colors">
                                                    {subject.name}
                                                </h3>
                                                <p className="text-xs text-textDim">{pages} files</p>
                                            </Link>

                                            {/* Actions - visible on hover */}
                                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                                <button
                                                    onClick={(e) => { e.preventDefault(); startEdit(subject); }}
                                                    className="p-1.5 bg-white/80 rounded-lg text-textMuted hover:text-primary transition-colors"
                                                    title="Edit"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                    </svg>
                                                </button>
                                                <button
                                                    onClick={(e) => { e.preventDefault(); setShowDeleteConfirm(subject.id); }}
                                                    className="p-1.5 bg-white/80 rounded-lg text-textMuted hover:text-red-600 transition-colors"
                                                    title="Delete"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </section >
            )
            }

            {/* Top Contributors Banner */}
            {subjects.length > 0 && <TopContributors classId={classId} />}

            {/* Right Sidebar - Desktop */}
            <div className="hidden lg:block fixed top-0 right-0 h-screen z-20">
                <RightSidebar />
            </div>

            {/* Right Sidebar - Mobile Drawer */}
            {
                showMobileCommunity && (
                    <>
                        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm animate-fade-in" onClick={() => setShowMobileCommunity(false)} />
                        <div className="fixed inset-y-0 right-0 z-50 w-72 bg-surface shadow-2xl animate-fade-in lg:hidden">
                            {/* Mobile Close Button for drawer */}
                            <div className="absolute top-4 right-4 z-50">
                                <button onClick={() => setShowMobileCommunity(false)} className="p-2 bg-white/50 rounded-full">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                            <RightSidebar />
                        </div>
                    </>
                )
            }
        </div >
    );
}
