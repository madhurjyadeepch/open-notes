import React, { useEffect, useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export default function ContributorsSidebar({ classId }) {
    const { user } = useAuth();
    const [weeklyLeaders, setWeeklyLeaders] = useState([]);
    const [members, setMembers] = useState([]);
    const [onlineUsers, setOnlineUsers] = useState(new Set());
    const [loading, setLoading] = useState(true);
    const [isInvisible, setIsInvisible] = useState(() => {
        return localStorage.getItem('user_invisible_mode') === 'true';
    });

    // 1. Fetch Class Members Data
    useEffect(() => {
        if (!classId) return;

        const fetchCommunity = async () => {
            setLoading(true);
            try {
                // Fetch members
                const { data: membersData } = await supabase
                    .from('class_members')
                    .select('user_id, role, joined_at')
                    .eq('class_id', classId);

                // Fetch contribution stats (ALL TIME)
                const { data: subjectsData } = await supabase
                    .from('subjects')
                    .select('id, notes(user_id, uploader, created_at)')
                    .eq('class_id', classId);

                const contributorMap = {};
                const weeklyMap = {};
                const lastWeek = new Date();
                lastWeek.setDate(lastWeek.getDate() - 7);

                subjectsData?.forEach(s => {
                    s.notes?.forEach(n => {
                        if (n.user_id && n.uploader) {
                            // All time stats
                            if (!contributorMap[n.user_id]) {
                                contributorMap[n.user_id] = { name: n.uploader, count: 0 };
                            }
                            contributorMap[n.user_id].count++;

                            // Weekly stats
                            if (new Date(n.created_at) >= lastWeek) {
                                if (!weeklyMap[n.user_id]) {
                                    weeklyMap[n.user_id] = { id: n.user_id, name: n.uploader, count: 0, initial: (n.uploader[0] || '?').toUpperCase() };
                                }
                                weeklyMap[n.user_id].count++;
                            }
                        }
                    });
                });

                // Process Weekly Leaders
                const leaders = Object.values(weeklyMap)
                    .sort((a, b) => b.count - a.count)
                    .slice(0, 3);
                setWeeklyLeaders(leaders);

                const allMembers = (membersData || []).map(m => {
                    const contributor = contributorMap[m.user_id];
                    // Fallback name logic: if it's the current user, use their metadata name, else default
                    let name = contributor ? contributor.name : 'Class Member';
                    if (m.user_id === user?.id) {
                        name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'You';
                    }

                    return {
                        id: m.user_id,
                        role: m.role,
                        joined_at: m.joined_at,
                        name: name,
                        count: contributor ? contributor.count : 0,
                        initial: name[0]?.toUpperCase() || '?'
                    };
                });

                // Sort by name
                allMembers.sort((a, b) => a.name.localeCompare(b.name));
                setMembers(allMembers);
            } catch (err) {
                console.error('Error fetching community:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchCommunity();
    }, [classId, user]);

    // ... (UseEffect for Presence - Unchanged)
    useEffect(() => {
        if (!classId || !user) return;
        const channel = supabase.channel(`class_presence:${classId}`, {
            config: { presence: { key: user.id } },
        });
        channel
            .on('presence', { event: 'sync' }, () => {
                const newState = channel.presenceState();
                const onlineIds = new Set(Object.keys(newState));
                setOnlineUsers(onlineIds);
            })
            .subscribe(async (status) => {
                if (status === 'SUBSCRIBED') {
                    if (!isInvisible) {
                        await channel.track({
                            online_at: new Date().toISOString(),
                            user_id: user.id,
                        });
                    }
                }
            });
        return () => { channel.unsubscribe(); };
    }, [classId, user, isInvisible]);

    // Toggle Invisible Mode
    const toggleInvisible = () => {
        const newState = !isInvisible;
        setIsInvisible(newState);
        localStorage.setItem('user_invisible_mode', newState);
    };

    if (loading) return <div className="p-4 text-xs text-textMuted text-center animate-pulse">Loading members...</div>;

    // Group users
    const onlineMembers = members.filter(m => onlineUsers.has(m.id) && !(m.id === user.id && isInvisible));
    const offlineMembers = members.filter(m => !onlineUsers.has(m.id) || (m.id === user.id && isInvisible));

    const MemberItem = ({ member }) => {
        const isSelf = member.id === user.id;
        const isOnline = onlineUsers.has(member.id) && !(isSelf && isInvisible);
        // Check if member is a weekly leader
        const leaderRank = weeklyLeaders.findIndex(l => l.id === member.id);
        const isLeader = leaderRank !== -1;

        return (
            <Link
                to={`/profile/${member.id}`}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-surfaceAlt group transition-colors relative"
                title={isSelf ? "This is you" : member.name}
            >
                <div className={`relative flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold
                    ${member.count > 0 ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-500'}
                    ${isLeader ? 'ring-2 ring-amber-400 ring-offset-1' : ''}`}
                >
                    {member.initial}
                    {isOnline && (
                        <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-surface rounded-full"></div>
                    )}
                    {isLeader && (
                        <div className="absolute -top-1 -right-1 text-[10px]">
                            {leaderRank === 0 ? '👑' : leaderRank === 1 ? '🥈' : '🥉'}
                        </div>
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                            {member.name} {isSelf && <span className="text-textMuted font-normal">(You)</span>}
                        </p>
                        {member.role === 'teacher' && (
                            <span className="ml-1 text-[9px] uppercase font-bold text-amber-500 bg-amber-50 px-1.5 py-0.5 rounded">Admin</span>
                        )}
                    </div>
                    <p className="text-[11px] text-textMuted truncate">
                        {member.count > 0 ? `${member.count} contributions` : 'Student'}
                    </p>
                </div>
            </Link>
        );
    };

    return (
        <div className="mt-2 text-textMain animate-fade-in pb-4">
            {/* Weekly Leaders - Compact */}
            {weeklyLeaders.length > 0 && (
                <div className="mb-6 px-2">
                    <h3 className="text-xs font-bold text-amber-600 uppercase tracking-wider mb-3 flex items-center gap-1">
                        <span>🏆</span> Weekly Top 3
                    </h3>
                    <div className="flex items-end justify-start gap-4 px-2 pb-2 border-b border-border/50">
                        {/* 1st Place */}
                        {weeklyLeaders[0] && (
                            <div className="flex flex-col items-center">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-300 to-amber-500 text-white flex items-center justify-center text-sm font-bold mb-1 border-2 border-white shadow-md relative">
                                    {weeklyLeaders[0].initial}
                                    <span className="absolute -top-1.5 -right-1 text-base">👑</span>
                                </div>
                                <span className="text-xs font-bold text-amber-600 truncate max-w-[60px]">{weeklyLeaders[0].name.split(' ')[0]}</span>
                                <span className="text-[10px] font-medium text-amber-600/80">{weeklyLeaders[0].count} notes</span>
                            </div>
                        )}

                        {/* 2nd Place */}
                        {weeklyLeaders[1] && (
                            <div className="flex flex-col items-center">
                                <div className="w-10 h-10 rounded-full bg-gray-200 text-gray-600 flex items-center justify-center text-sm font-bold mb-1 border-2 border-white shadow-sm relative">
                                    {weeklyLeaders[1].initial}
                                    <span className="absolute -bottom-1 -right-1 text-[10px]">🥈</span>
                                </div>
                                <span className="text-[10px] font-medium truncate max-w-[50px]">{weeklyLeaders[1].name.split(' ')[0]}</span>
                                <span className="text-[9px] text-textMuted">{weeklyLeaders[1].count}</span>
                            </div>
                        )}

                        {/* 3rd Place */}
                        {weeklyLeaders[2] && (
                            <div className="flex flex-col items-center">
                                <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center text-sm font-bold mb-1 border-2 border-white shadow-sm relative">
                                    {weeklyLeaders[2].initial}
                                    <span className="absolute -bottom-1 -right-1 text-[10px]">🥉</span>
                                </div>
                                <span className="text-[10px] font-medium truncate max-w-[50px]">{weeklyLeaders[2].name.split(' ')[0]}</span>
                                <span className="text-[9px] text-textMuted">{weeklyLeaders[2].count}</span>
                            </div>
                        )}
                    </div>

                </div>
            )}

            {/* Privacy Toggle */}
            <div className="px-2 mb-6">
                <button
                    onClick={toggleInvisible}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors border ${isInvisible ? 'bg-gray-50 border-gray-200 text-gray-600' : 'bg-green-50 border-green-200 text-green-700'}`}
                >
                    <span className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isInvisible ? 'bg-gray-400' : 'bg-green-500'}`}></span>
                        {isInvisible ? 'Invisible' : 'Online'}
                    </span>
                    <span className="text-[10px] opacity-60">Click to change</span>
                </button>
            </div>

            {/* Online Section */}
            {
                onlineMembers.length > 0 && (
                    <div className="mb-6">
                        <h3 className="px-2 text-xs font-bold text-textMuted uppercase tracking-wider mb-2">
                            Online — {onlineMembers.length}
                        </h3>
                        <div className="space-y-0.5">
                            {onlineMembers.map(m => <MemberItem key={m.id} member={m} />)}
                        </div>
                    </div>
                )
            }

            {/* Offline Section */}
            <div>
                <h3 className="px-2 text-xs font-bold text-textMuted uppercase tracking-wider mb-2">
                    Offline — {offlineMembers.length}
                </h3>
                <div className="space-y-0.5 opacity-80">
                    {offlineMembers.map(m => <MemberItem key={m.id} member={m} />)}
                </div>
            </div>
        </div >
    );
}
