import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { Trophy, Medal, Star, Flame } from 'lucide-react';

export default function TopContributors({ classId }) {
    const [contributors, setContributors] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!classId) return;

        const fetchStats = async () => {
            try {
                // 1. Get class subjects first
                const { data: subjects } = await supabase
                    .from('subjects')
                    .select('id')
                    .eq('class_id', classId);

                if (!subjects?.length) {
                    setLoading(false);
                    return;
                }

                const subjectIds = subjects.map(s => s.id);

                // 2. Get notes from last 7 days
                const lastWeek = new Date();
                lastWeek.setDate(lastWeek.getDate() - 7);

                const { data: notes } = await supabase
                    .from('notes')
                    .select('user_id, uploader, created_at')
                    .in('subject_id', subjectIds)
                    .gte('created_at', lastWeek.toISOString());

                // 3. Aggregate
                const stats = {};
                notes?.forEach(n => {
                    if (!n.user_id) return;
                    if (!stats[n.user_id]) {
                        stats[n.user_id] = {
                            id: n.user_id,
                            name: n.uploader || 'Member',
                            count: 0,
                            initial: (n.uploader?.[0] || '?').toUpperCase()
                        };
                    }
                    stats[n.user_id].count++;
                });

                // 4. Sort and take top 3
                const sorted = Object.values(stats)
                    .sort((a, b) => b.count - a.count)
                    .slice(0, 3);

                setContributors(sorted);
            } catch (err) {
                console.error("Error fetching top contributors:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, [classId]);

    if (loading || contributors.length === 0) return null;

    const PodiumStep = ({ contributor, rank, delay }) => {
        const isFirst = rank === 0;
        const height = isFirst ? 'h-40' : rank === 1 ? 'h-32' : 'h-24';
        const color = isFirst ? 'from-yellow-300 to-amber-500' : rank === 1 ? 'from-gray-300 to-slate-400' : 'from-orange-300 to-red-400';
        const shadow = isFirst ? 'shadow-[0_0_30px_rgba(251,191,36,0.4)]' : '';
        const icon = isFirst ? <Trophy className="w-6 h-6 text-amber-100" /> : rank === 1 ? <Medal className="w-5 h-5 text-gray-100" /> : <Medal className="w-5 h-5 text-orange-100" />;

        return (
            <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay, type: "spring", stiffness: 100 }}
                className="flex flex-col items-center mx-2 md:mx-4"
            >
                {/* Avatar */}
                <div className="relative mb-3">
                    <div className={`w-12 h-12 md:w-16 md:h-16 rounded-full flex items-center justify-center text-xl font-bold text-white bg-gradient-to-br ${color} ${shadow} border-4 border-white`}>
                        {contributor.initial}
                        {isFirst && (
                            <motion.div
                                animate={{ rotate: [0, 20, -20, 0] }}
                                transition={{ repeat: Infinity, duration: 2, repeatDelay: 3 }}
                                className="absolute -top-7 -right-3"
                            >
                                <img
                                    src="https://em-content.zobj.net/source/apple/391/crown_1f451.png"
                                    alt="Crown"
                                    className="w-8 h-8 object-contain filter drop-shadow-md"
                                />
                            </motion.div>
                        )}
                    </div>
                    <div className="absolute -bottom-2 inset-x-0 flex justify-center">
                        <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-black/50 backdrop-blur-sm`}>
                            {contributor.count} {contributor.count === 1 ? 'note' : 'notes'}
                        </div>
                    </div>
                </div>

                {/* Name */}
                <div className="mb-2 text-center">
                    <p className={`text-sm font-bold ${isFirst ? 'text-amber-500' : 'text-textMain'}`}>
                        {contributor.name.split(' ')[0]}
                    </p>
                </div>

                {/* Bar */}
                <div className={`w-16 md:w-24 ${height} rounded-t-lg bg-gradient-to-b ${color} flex items-start justify-center pt-2 relative overflow-hidden group`}>
                    <div className="absolute inset-0 bg-white/20 skew-y-12 translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
                    {icon}
                    <div className="absolute bottom-2 text-white/80 font-mono font-bold text-4xl opacity-20">
                        {rank + 1}
                    </div>
                </div>
            </motion.div>
        );
    };

    // Reorder for Podium: 2nd, 1st, 3rd
    const podiumOrder = [];
    if (contributors[1]) podiumOrder.push({ ...contributors[1], rank: 1 });
    if (contributors[0]) podiumOrder.push({ ...contributors[0], rank: 0 });
    if (contributors[2]) podiumOrder.push({ ...contributors[2], rank: 2 });

    return (
        <div className="mt-16 mb-8 animate-fade-in">
            <div className="flex items-center gap-2 mb-6">
                <div className="p-2 bg-orange-50 rounded-lg">
                    <span className="text-2xl animate-pulse-slow">🔥</span>
                </div>
                <div>
                    <h2 className="text-xl font-display italic text-gray-900 leading-none">Weekly Hall of Fame</h2>
                    <p className="text-sm text-gray-500">Top contributors this week</p>
                </div>
            </div>

            <div className="relative p-6 md:p-10 rounded-3xl bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 overflow-hidden border border-purple-100">
                {/* Decorative BG */}
                <div className="absolute top-0 left-0 w-full h-full opacity-30 pointer-events-none">
                    <div className="absolute top-10 left-10 w-32 h-32 bg-purple-300 rounded-full mix-blend-multiply filter blur-2xl animate-blob"></div>
                    <div className="absolute top-10 right-10 w-32 h-32 bg-yellow-300 rounded-full mix-blend-multiply filter blur-2xl animate-blob animation-delay-2000"></div>
                    <div className="absolute -bottom-8 left-20 w-32 h-32 bg-pink-300 rounded-full mix-blend-multiply filter blur-2xl animate-blob animation-delay-4000"></div>
                </div>

                <div className="relative flex items-end justify-center">
                    {podiumOrder.map((c, i) => (
                        <PodiumStep key={c.id} contributor={c} rank={c.rank} delay={i * 0.2} />
                    ))}
                </div>

                {contributors.length < 3 && (
                    <div className="text-center mt-6">
                        <p className="text-sm text-gray-500 italic">
                            Upload notes to claim your spot on the podium!
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
