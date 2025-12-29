import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export default function ClassSettings() {
    const { classId } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [classDetails, setClassDetails] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [formData, setFormData] = useState({ name: '', description: '' });
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        fetchClassDetails();
    }, [classId]);

    const fetchClassDetails = async () => {
        try {
            const { data, error } = await supabase
                .from('classes')
                .select('*')
                .eq('id', classId)
                .single();
            if (error) throw error;
            setClassDetails(data);
            setFormData({ name: data.name, description: data.description || '' });
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const isOwner = classDetails?.created_by === user?.id;

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.name.trim()) return;
        setSaving(true);
        try {
            const { error } = await supabase
                .from('classes')
                .update({ name: formData.name.trim(), description: formData.description.trim() })
                .eq('id', classId);
            if (error) throw error;
            fetchClassDetails();
        } catch (err) {
            alert(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        try {
            // Delete all related data first
            await supabase.from('class_members').delete().eq('class_id', classId);
            // Delete subjects (notes will cascade)
            const { data: subjects } = await supabase.from('subjects').select('id').eq('class_id', classId);
            if (subjects) {
                for (const sub of subjects) {
                    await supabase.from('chapters').delete().eq('subject_id', sub.id);
                    await supabase.from('notes').delete().eq('subject_id', sub.id);
                }
                await supabase.from('subjects').delete().eq('class_id', classId);
            }
            // Finally delete the class
            const { error } = await supabase.from('classes').delete().eq('id', classId);
            if (error) throw error;
            navigate('/dashboard');
        } catch (err) {
            alert(err.message);
        }
    };

    const copyCode = () => {
        navigator.clipboard.writeText(classDetails?.code || '');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (loading) return (
        <div className="flex items-center justify-center min-h-[50vh]">
            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
    );

    if (!classDetails) return (
        <div className="p-8 text-center">
            <p className="text-textMuted">Class not found</p>
        </div>
    );

    return (
        <div className="min-h-screen p-8 lg:p-12 max-w-2xl">
            {/* Breadcrumb */}
            <Link
                to={`/c/${classId}`}
                className="inline-flex items-center gap-2 text-sm text-textMuted hover:text-primary transition-colors mb-8"
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
                </svg>
                Back to class
            </Link>

            {/* Header */}
            <header className="mb-10 animate-fade-in">
                <h1 className="text-4xl font-display italic text-textMain mb-2">Settings</h1>
                <p className="text-textMuted">{classDetails.name}</p>
            </header>

            {/* Class Code Section */}
            <section className="card p-6 mb-8 animate-fade-in">
                <h2 className="text-lg font-semibold text-textMain mb-4">Class Code</h2>
                <p className="text-sm text-textMuted mb-4">
                    Share this code with students to let them join your class.
                </p>
                <div className="flex items-center gap-4">
                    <div className="flex-1 px-5 py-4 bg-surfaceAlt rounded-xl font-mono text-2xl tracking-[0.3em] text-center text-textMain">
                        {classDetails.code}
                    </div>
                    <button
                        onClick={copyCode}
                        className="px-5 py-3 text-sm font-medium bg-primary text-white rounded-xl hover:bg-primaryHover transition-colors"
                    >
                        {copied ? 'Copied!' : 'Copy'}
                    </button>
                </div>
            </section>

            {/* Edit Class - Only for Owner */}
            {isOwner && (
                <section className="card p-6 mb-8 animate-fade-in">
                    <h2 className="text-lg font-semibold text-textMain mb-4">Edit Class</h2>
                    <form onSubmit={handleSave} className="space-y-4">
                        <div>
                            <label className="block text-sm text-textMuted mb-2">Class Name</label>
                            <input
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full px-4 py-3"
                                placeholder="e.g., Physics 101"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-textMuted mb-2">Description (optional)</label>
                            <textarea
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                className="w-full px-4 py-3 min-h-[100px] resize-none"
                                placeholder="Add a description for your class..."
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={saving || !formData.name.trim()}
                            className="px-5 py-2.5 text-sm font-medium bg-primary text-white rounded-full hover:bg-primaryHover disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </form>
                </section>
            )}

            {/* Danger Zone - Only for Owner */}
            {isOwner && (
                <section className="card p-6 border-red-200 animate-fade-in">
                    <h2 className="text-lg font-semibold text-red-600 mb-4">Danger Zone</h2>
                    <p className="text-sm text-textMuted mb-4">
                        Deleting this class will permanently remove all subjects, chapters, and notes. This action cannot be undone.
                    </p>
                    {!showDeleteConfirm ? (
                        <button
                            onClick={() => setShowDeleteConfirm(true)}
                            className="px-5 py-2.5 text-sm font-medium border border-red-300 text-red-600 rounded-full hover:bg-red-50 transition-colors"
                        >
                            Delete Class
                        </button>
                    ) : (
                        <div className="flex items-center gap-3">
                            <button
                                onClick={handleDelete}
                                className="px-5 py-2.5 text-sm font-medium bg-red-600 text-white rounded-full hover:bg-red-700"
                            >
                                Yes, Delete Forever
                            </button>
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                className="px-5 py-2.5 text-sm font-medium text-textMuted hover:text-textMain"
                            >
                                Cancel
                            </button>
                        </div>
                    )}
                </section>
            )}

            {/* Leave Class - For Students */}
            {!isOwner && (
                <section className="card p-6 animate-fade-in">
                    <h2 className="text-lg font-semibold text-textMain mb-4">Leave Class</h2>
                    <p className="text-sm text-textMuted mb-4">
                        You will no longer have access to this class's materials.
                    </p>
                    <button
                        onClick={async () => {
                            if (confirm('Are you sure you want to leave this class?')) {
                                await supabase.from('class_members').delete().eq('class_id', classId).eq('user_id', user.id);
                                navigate('/dashboard');
                            }
                        }}
                        className="px-5 py-2.5 text-sm font-medium border border-border text-textMuted rounded-full hover:border-red-300 hover:text-red-600 transition-colors"
                    >
                        Leave Class
                    </button>
                </section>
            )}
        </div>
    );
}
