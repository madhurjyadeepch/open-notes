import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

export default function Requests() {
    const { user } = useAuth();
    const [requests, setRequests] = useState([]);
    const [classes, setClasses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedClass, setSelectedClass] = useState('all');
    const [showCreate, setShowCreate] = useState(false);

    // Create form state
    const [newRequestContent, setNewRequestContent] = useState('');
    const [newRequestClass, setNewRequestClass] = useState('');

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const { data: memberClasses } = await supabase
                .from('class_members')
                .select('class:classes(*)')
                .eq('user_id', user.id);

            // Flatten the response to get just the class objects
            const myClasses = memberClasses?.map(m => m.class).filter(Boolean) || [];

            // Sort by name
            const sortedClasses = myClasses.sort((a, b) => a.name.localeCompare(b.name));

            setClasses(sortedClasses);

            const { data: requestsData, error } = await supabase
                .from('requests')
                .select(`
                    *,
                    classes(name),
                    request_replies(count)
                `)
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Manually fetch user names (since we don't have public profiles joined yet usually, 
            // but we can try to use uploader name logic or just metadata if stored)
            // For now, let's fetch user metadata for these requests if possible or use 'Anonymous'
            // Actually, best way is to fetch profiles table if we had one. 
            // We use 'notes.uploader' usually. 
            // Let's just fallback to "User" for now if we don't have a profiles table join.
            // Wait, we can fetch user_metadata from auth.users but can't join that easily.
            // In the previous `get_top_contributors` we accessed `raw_user_meta_data`.
            // We'll proceed with basic data first.

            setRequests(requestsData || []);
        } catch (err) {
            console.error('Error fetching requests:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!newRequestContent.trim() || !newRequestClass) return;

        try {
            const { error } = await supabase.from('requests').insert({
                user_id: user.id,
                class_id: newRequestClass,
                content: newRequestContent.trim(),
                author_name: user?.user_metadata?.full_name || 'Anonymous'
            });

            if (error) throw error;
            setShowCreate(false);
            setNewRequestContent('');
            setNewRequestClass('');
            fetchData();
        } catch (err) {
            alert('Error creating request: ' + err.message);
        }
    };

    const filteredRequests = selectedClass === 'all'
        ? requests
        : requests.filter(r => r.class_id === selectedClass);

    return (
        <div className="min-h-screen p-8 lg:p-12 pr-16 lg:pr-80">
            <header className="mb-12 animate-fade-in flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-4xl lg:text-5xl font-display italic text-textMain mb-3">
                        Requests
                    </h1>
                    <p className="text-textMuted">
                        Ask for notes or help others find what they need.
                    </p>
                </div>

                <button
                    onClick={() => setShowCreate(true)}
                    className="px-6 py-3 bg-primary text-white rounded-full font-medium shadow-lg shadow-primary/25 hover:bg-primaryHover hover:shadow-xl hover:-translate-y-0.5 transition-all"
                >
                    + New Request
                </button>
            </header>

            {/* Filters */}
            <div className="flex gap-2 overflow-x-auto pb-6 mb-2 no-scrollbar">
                <button
                    onClick={() => setSelectedClass('all')}
                    className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${selectedClass === 'all'
                        ? 'bg-textMain text-white'
                        : 'bg-surface border border-border text-textMuted hover:border-textMain hover:text-textMain'
                        }`}
                >
                    All Classes
                </button>
                {classes.map(c => (
                    <button
                        key={c.id}
                        onClick={() => setSelectedClass(c.id)}
                        className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${selectedClass === c.id
                            ? 'bg-textMain text-white'
                            : 'bg-surface border border-border text-textMuted hover:border-textMain hover:text-textMain'
                            }`}
                    >
                        {c.name}
                    </button>
                ))}
            </div>

            {/* Create Form */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl p-8 max-w-lg w-full shadow-2xl space-y-6">
                        <h3 className="text-2xl font-display font-medium text-textMain">Make a Request</h3>

                        <form onSubmit={handleCreate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-textMuted mb-2">Class</label>
                                <select
                                    value={newRequestClass}
                                    onChange={(e) => setNewRequestClass(e.target.value)}
                                    className="w-full p-3 rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none appearance-none bg-surface"
                                    required
                                >
                                    <option value="">Select a class...</option>
                                    {classes.map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-textMuted mb-2">What do you need?</label>
                                <textarea
                                    value={newRequestContent}
                                    onChange={(e) => setNewRequestContent(e.target.value)}
                                    className="w-full p-3 rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none bg-surface h-32 resize-none"
                                    placeholder="e.g. Does anyone have the notes for Chapter 3 regarding Linear Regression?"
                                    required
                                />
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreate(false)}
                                    className="flex-1 px-4 py-3 rounded-xl text-textMuted font-medium hover:bg-surfaceAlt transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-3 rounded-xl bg-primary text-white font-medium hover:bg-primaryHover transition-colors"
                                >
                                    Post Request
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* List */}
            <div className="space-y-4">
                {loading ? (
                    <div className="flex justify-center py-20">
                        <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    </div>
                ) : filteredRequests.length === 0 ? (
                    <div className="text-center py-20 bg-surfaceAlt rounded-3xl border border-dashed border-border">
                        <div className="text-4xl mb-4">💬</div>
                        <h3 className="text-lg font-medium text-textMain">No requests found</h3>
                        <p className="text-textMuted mt-1">Be the first to ask for something!</p>
                    </div>
                ) : (
                    filteredRequests.map(req => (
                        <RequestCard key={req.id} request={req} currentUser={user} onUpdate={fetchData} />
                    ))
                )}
            </div>
        </div>
    );
}

function RequestCard({ request, currentUser, onUpdate }) {
    const [expanded, setExpanded] = useState(false);
    const [replyContent, setReplyContent] = useState('');
    const [replies, setReplies] = useState([]);
    const [loadingReplies, setLoadingReplies] = useState(false);

    const isAuthor = currentUser?.id === request.user_id;
    const isResolved = request.status === 'resolved';

    const fetchReplies = async () => {
        setLoadingReplies(true);
        const { data } = await supabase
            .from('request_replies')
            .select('*')
            .eq('request_id', request.id)
            .order('created_at');
        // Hacky way to get user names: fetch logic omitted for brevity, assuming generic names or using metadata if join available
        setReplies(data || []);
        setLoadingReplies(false);
    };

    const toggleExpand = () => {
        if (!expanded && !replies.length) fetchReplies();
        setExpanded(!expanded);
    };

    const handleReply = async (e) => {
        e.preventDefault();
        if (!replyContent.trim()) return;

        try {
            await supabase.from('request_replies').insert({
                request_id: request.id,
                user_id: currentUser.id,
                content: replyContent.trim(),
                author_name: currentUser?.user_metadata?.full_name || 'Anonymous'
            });
            setReplyContent('');
            fetchReplies();
            // Update reply count in parent list (optional, requires refresh)
        } catch (err) {
            alert('Error replying: ' + err.message);
        }
    };

    const handleResolve = async () => {
        try {
            await supabase.from('requests').update({ status: 'resolved' }).eq('id', request.id);
            onUpdate();
        } catch (err) {
            alert('Error resolving: ' + err.message);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm("Delete this request?")) return;
        try {
            await supabase.from('requests').delete().eq('id', request.id);
            onUpdate();
        } catch (err) {
            alert('Error deleting: ' + err.message);
        }
    }

    return (
        <div className={`bg-white border rounded-2xl transition-all ${isResolved ? 'border-green-200 bg-green-50/30' : 'border-border hover:shadow-md'}`}>
            <div className="p-6">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 cursor-pointer" onClick={toggleExpand}>
                        <div className="flex items-center gap-2 mb-2">
                            <span className={`px-2 py-0.5 text-xs font-semibold rounded-md ${isResolved ? 'bg-green-100 text-green-700' : 'bg-blue-50 text-blue-700'
                                }`}>
                                {isResolved ? 'Resolved' : 'Open'}
                            </span>
                            <span className="text-xs text-textMuted font-medium uppercase tracking-wider">
                                {request.classes?.name}
                            </span>
                            <span className="text-xs text-textDim">• by {request.author_name || 'User'} • {new Date(request.created_at).toLocaleDateString()}</span>
                        </div>
                        <h3 className="text-lg font-medium text-textMain leading-snug">{request.content}</h3>
                        <p className="text-sm text-primary font-medium mt-3 flex items-center gap-1 group">
                            {request.request_replies?.[0]?.count || 0} replies
                            <span className={`transition-transform duration-300 ${expanded ? 'rotate-180' : 'group-hover:translate-y-0.5'}`}>↓</span>
                        </p>
                    </div>

                    {/* Actions */}
                    {isAuthor && !isResolved && (
                        <button
                            onClick={handleResolve}
                            className="shrink-0 px-3 py-1.5 text-xs font-medium bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors"
                        >
                            Mark Resolved
                        </button>
                    )}
                    {isAuthor && (
                        <button
                            onClick={handleDelete}
                            className="shrink-0 p-2 text-textMuted hover:text-red-600 transition-colors"
                            title="Delete"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                    )}
                </div>
            </div>

            {/* Replies Section */}
            {expanded && (
                <div className="border-t border-border/50 bg-surfaceAlt/50 p-6 rounded-b-2xl animate-fade-in">
                    <div className="space-y-4 mb-6">
                        {loadingReplies ? (
                            <div className="text-sm text-textMuted">Loading replies...</div>
                        ) : replies.length === 0 ? (
                            <div className="text-sm text-textMuted italic">No replies yet. Be the first to help!</div>
                        ) : (
                            replies.map(reply => (
                                <div key={reply.id} className="flex gap-3">
                                    <div className="w-8 h-8 rounded-full bg-surface border border-border flex items-center justify-center text-xs font-bold text-textMuted shrink-0">
                                        {reply.author_name?.[0]?.toUpperCase() || '?'}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-baseline gap-2 mb-1">
                                            <span className="text-xs font-semibold text-textMain">{reply.author_name || 'User'}</span>
                                            <span className="text-[10px] text-textMuted">{new Date(reply.created_at).toLocaleTimeString()}</span>
                                        </div>
                                        <div className="bg-white p-3 rounded-xl rounded-tl-none border border-border/50 shadow-sm text-sm text-textMain">
                                            {reply.content}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Reply Input */}
                    {(!isResolved || isAuthor) && (
                        <form onSubmit={handleReply} className="flex gap-3">
                            <input
                                type="text"
                                value={replyContent}
                                onChange={(e) => setReplyContent(e.target.value)}
                                placeholder="Write a reply..."
                                className="flex-1 px-4 py-2 text-sm rounded-xl border border-border focus:border-primary focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={!replyContent.trim()}
                                className="px-4 py-2 bg-textMain text-white text-sm font-medium rounded-xl hover:bg-black/80 disabled:opacity-50 transition-colors"
                            >
                                Reply
                            </button>
                        </form>
                    )}
                </div>
            )}
        </div>
    );
}
