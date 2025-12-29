import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export default function ClassDashboard() {
    const { user } = useAuth();
    const [classes, setClasses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [showJoin, setShowJoin] = useState(false);
    const [formData, setFormData] = useState({ name: '', code: '' });
    const [processing, setProcessing] = useState(false);

    const today = new Date();
    const greeting = today.getHours() < 12 ? 'Good morning' : today.getHours() < 18 ? 'Good afternoon' : 'Good evening';
    const firstName = user?.user_metadata?.full_name?.split(' ')[0] || 'there';

    useEffect(() => {
        if (user) fetchClasses();
    }, [user]);

    const fetchClasses = async () => {
        try {
            const { data: joined } = await supabase
                .from('classes')
                .select('*, class_members!inner(user_id)')
                .eq('class_members.user_id', user.id);

            const { data: created } = await supabase
                .from('classes')
                .select('*')
                .eq('created_by', user.id);

            const all = [...(joined || []), ...(created || [])];
            const unique = Array.from(new Map(all.map(item => [item.id, item])).values());
            unique.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            setClasses(unique);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const generateCode = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        setProcessing(true);
        try {
            const code = generateCode();
            const { data: cls, error } = await supabase
                .from('classes')
                .insert({ name: formData.name, code, created_by: user.id })
                .select().single();
            if (error) throw error;
            await supabase.from('class_members').insert({ class_id: cls.id, user_id: user.id, role: 'teacher' });
            setShowCreate(false);
            setFormData({ name: '', code: '' });
            fetchClasses();
        } catch (err) {
            alert('Error: ' + err.message);
        } finally {
            setProcessing(false);
        }
    };

    const handleJoin = async (e) => {
        e.preventDefault();
        setProcessing(true);
        try {
            const { data: cls } = await supabase
                .from('classes')
                .select('id')
                .eq('code', formData.code.toUpperCase())
                .single();
            if (!cls) throw new Error('Invalid code');
            const { error } = await supabase
                .from('class_members')
                .insert({ class_id: cls.id, user_id: user.id, role: 'student' });
            if (error?.code === '23505') throw new Error('Already enrolled');
            if (error) throw error;
            setShowJoin(false);
            setFormData({ name: '', code: '' });
            fetchClasses();
        } catch (err) {
            alert(err.message);
        } finally {
            setProcessing(false);
        }
    };

    // Generate colors for class cards based on index
    const cardColors = [
        'from-rose-50 to-orange-50 border-rose-100',
        'from-blue-50 to-indigo-50 border-blue-100',
        'from-emerald-50 to-teal-50 border-emerald-100',
        'from-violet-50 to-purple-50 border-violet-100',
        'from-amber-50 to-yellow-50 border-amber-100',
    ];

    return (
        <div className="min-h-screen p-8 lg:p-12">
            {/* Header with Greeting */}
            <header className="mb-12 animate-fade-in">
                <h1 className="text-4xl lg:text-5xl font-display italic text-textMain mb-3">
                    {greeting},<br />{firstName}
                </h1>
                <p className="text-textMuted max-w-md">
                    {classes.length === 0
                        ? "Ready to start your learning journey? Create or join a class below."
                        : "Continue where you left off. Pick a class to explore."
                    }
                </p>
            </header>

            {/* Action Buttons */}
            <div className="flex gap-3 mb-10">
                <button
                    onClick={() => setShowJoin(true)}
                    className="px-5 py-2.5 text-sm font-medium border border-border rounded-full text-textMain hover:border-primary hover:text-primary transition-colors"
                >
                    Join class
                </button>
                <button
                    onClick={() => setShowCreate(true)}
                    className="px-5 py-2.5 text-sm font-medium bg-textMain text-white rounded-full hover:bg-primary transition-colors"
                >
                    Create class
                </button>
            </div>

            {/* Content */}
            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                </div>
            ) : classes.length === 0 ? (
                /* Empty State */
                <div className="grid md:grid-cols-2 gap-6 max-w-2xl animate-slide-up">
                    <button
                        onClick={() => setShowJoin(true)}
                        className="group card p-8 text-left hover:-translate-y-1 transition-all"
                    >
                        <div className="text-4xl mb-4">📚</div>
                        <h3 className="text-lg font-semibold text-textMain mb-2">I'm a student</h3>
                        <p className="text-sm text-textMuted">Enter a class code from your instructor.</p>
                    </button>
                    <button
                        onClick={() => setShowCreate(true)}
                        className="group card p-8 text-left hover:-translate-y-1 transition-all border-primary/20 bg-gradient-to-br from-primaryLight to-white"
                    >
                        <div className="text-4xl mb-4">✏️</div>
                        <h3 className="text-lg font-semibold text-textMain mb-2">I'm teaching</h3>
                        <p className="text-sm text-textMuted">Create a space for your class notes.</p>
                    </button>
                </div>
            ) : (
                /* Class Cards - Horizontal Scroll like book covers */
                <section className="animate-fade-in">
                    <h2 className="text-lg font-semibold text-textMain mb-6">Your Classes</h2>
                    <div className="flex gap-5 overflow-x-auto pb-4 -mx-2 px-2 snap-x">
                        {classes.map((cls, index) => {
                            const isTeacher = cls.created_by === user.id;
                            const colorClass = cardColors[index % cardColors.length];
                            return (
                                <Link
                                    key={cls.id}
                                    to={`/c/${cls.id}`}
                                    className={`group flex-shrink-0 w-48 bg-gradient-to-br ${colorClass} border rounded-2xl p-5 hover:-translate-y-1 hover:shadow-card transition-all snap-start`}
                                >
                                    {/* Book-like cover */}
                                    <div className="aspect-[3/4] rounded-xl bg-white/60 mb-4 flex items-center justify-center shadow-sm">
                                        <span className="text-3xl">{isTeacher ? '📖' : '📕'}</span>
                                    </div>
                                    <h3 className="font-semibold text-textMain text-sm leading-tight mb-1 line-clamp-2 group-hover:text-primary transition-colors">
                                        {cls.name}
                                    </h3>
                                    <p className="text-xs text-textDim">{isTeacher ? 'Teaching' : 'Enrolled'}</p>
                                </Link>
                            );
                        })}
                    </div>
                </section>
            )}


            {/* Create Modal */}
            {showCreate && (
                <div className="fixed inset-0 bg-textMain/20 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in" onClick={() => setShowCreate(false)}>
                    <div className="bg-surface rounded-3xl p-8 w-full max-w-md shadow-elevated animate-slide-up" onClick={e => e.stopPropagation()}>
                        <h2 className="text-2xl font-display italic text-textMain mb-2">Create a class</h2>
                        <p className="text-textMuted text-sm mb-6">What should we call it?</p>
                        <input
                            type="text"
                            placeholder="e.g., Physics 101"
                            className="w-full px-4 py-3 mb-6"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            autoFocus
                        />
                        <div className="flex justify-end gap-3">
                            <button onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-textMuted hover:text-textMain">
                                Cancel
                            </button>
                            <button
                                onClick={handleCreate}
                                disabled={!formData.name.trim() || processing}
                                className="px-5 py-2 text-sm font-medium bg-primary text-white rounded-full hover:bg-primaryHover disabled:opacity-50"
                            >
                                {processing ? 'Creating...' : 'Create'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Join Modal */}
            {showJoin && (
                <div className="fixed inset-0 bg-textMain/20 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in" onClick={() => setShowJoin(false)}>
                    <div className="bg-surface rounded-3xl p-8 w-full max-w-md shadow-elevated animate-slide-up" onClick={e => e.stopPropagation()}>
                        <h2 className="text-2xl font-display italic text-textMain mb-2">Join a class</h2>
                        <p className="text-textMuted text-sm mb-6">Enter your class code</p>
                        <input
                            type="text"
                            placeholder="ABC123"
                            className="w-full px-4 py-4 text-center text-2xl font-mono tracking-[0.3em] uppercase mb-6"
                            value={formData.code}
                            onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                            maxLength={6}
                            autoFocus
                        />
                        <div className="flex justify-end gap-3">
                            <button onClick={() => setShowJoin(false)} className="px-4 py-2 text-sm text-textMuted hover:text-textMain">
                                Cancel
                            </button>
                            <button
                                onClick={handleJoin}
                                disabled={formData.code.length < 6 || processing}
                                className="px-5 py-2 text-sm font-medium bg-primary text-white rounded-full hover:bg-primaryHover disabled:opacity-50"
                            >
                                {processing ? 'Joining...' : 'Join'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
