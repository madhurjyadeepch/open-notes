import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useStudyTimer } from '../../context/StudyTimerContext';
import { motion } from 'framer-motion';
import { BookOpen, GraduationCap, ArrowRight, Search, LayoutGrid } from 'lucide-react';

export default function StudyDashboard() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { hasActiveSession } = useStudyTimer();
    const [classes, setClasses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');

    useEffect(() => {
        if (hasActiveSession) {
            navigate('/study/session');
            return;
        }
        fetchClasses();
    }, [hasActiveSession, navigate]);

    const fetchClasses = async () => {
        try {
            const { data: memberClasses } = await supabase.from('class_members').select('class:classes(*)').eq('user_id', user.id);
            const { data: ownedClasses } = await supabase.from('classes').select('*').eq('created_by', user.id);
            const all = [...(memberClasses?.map(m => m.class) || []), ...(ownedClasses || [])].filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);
            setClasses(all);
        } catch (error) { console.error('Error:', error); }
        finally { setLoading(false); }
    };

    const filteredClasses = classes.filter(c => c.name.toLowerCase().includes(filter.toLowerCase()));

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center bg-[#FDFBF9]">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-6 h-6 border-2 border-orange-500/30 border-t-orange-500 rounded-full" />
        </div>
    );

    return (
        <div className="min-h-screen bg-[#FDFBF9] text-gray-900 font-sans pb-16">
            {/* Background */}
            <div className="fixed inset-0 pointer-events-none opacity-30">
                <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-gradient-to-br from-orange-100/50 to-transparent blur-3xl rounded-full translate-x-[-20%] translate-y-[-20%]" />
            </div>

            <div className="relative max-w-6xl mx-auto px-6 py-10 md:py-14">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                    <div>
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2 mb-3">
                            <div className="p-1.5 bg-orange-100 text-orange-600 rounded-lg">
                                <GraduationCap className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-bold tracking-widest uppercase text-orange-600">Study Mode</span>
                        </motion.div>
                        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="text-3xl md:text-4xl font-display italic text-gray-900 mb-2">
                            Focus on what matters
                        </motion.h1>
                        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-base text-gray-500 font-light">
                            Select a class to begin your study session
                        </motion.p>
                    </div>

                    {/* Search */}
                    <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }} className="relative group w-full md:w-72">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="w-4 h-4 text-gray-400 group-focus-within:text-orange-500 transition-colors" />
                        </div>
                        <input
                            type="text"
                            placeholder="Search classes..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-300 transition-all shadow-sm"
                        />
                    </motion.div>
                </div>

                {/* Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredClasses.length > 0 ? (
                        filteredClasses.map((cls, index) => (
                            <Link key={cls.id} to={`/study/${cls.id}`}>
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.03 + 0.2 }}
                                    className="group relative bg-white border border-gray-100 rounded-2xl p-5 hover:border-orange-200 hover:shadow-lg transition-all duration-300 overflow-hidden"
                                >
                                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                                        <BookOpen className="w-16 h-16 text-gray-900" />
                                    </div>

                                    <div className="relative z-10">
                                        <div className="w-9 h-9 rounded-xl bg-gray-50 flex items-center justify-center mb-4 group-hover:bg-orange-50 transition-colors">
                                            <LayoutGrid className="w-4 h-4 text-gray-400 group-hover:text-orange-500 transition-colors" />
                                        </div>

                                        <h3 className="text-lg font-bold text-gray-900 mb-1 leading-tight group-hover:text-orange-900 transition-colors">
                                            {cls.name}
                                        </h3>
                                        <p className="text-xs text-gray-400 mb-4">Click to start</p>
                                    </div>

                                    <div className="relative z-10 flex items-center justify-between border-t border-gray-100 pt-4">
                                        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide group-hover:text-orange-500 transition-colors">
                                            Enter
                                        </span>
                                        <div className="w-7 h-7 rounded-full bg-gray-50 flex items-center justify-center group-hover:bg-orange-500 group-hover:text-white transition-all transform group-hover:translate-x-0.5">
                                            <ArrowRight className="w-3.5 h-3.5" />
                                        </div>
                                    </div>
                                </motion.div>
                            </Link>
                        ))
                    ) : (
                        <div className="col-span-full py-16 text-center">
                            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-gray-100 mb-4">
                                <Search className="w-6 h-6 text-gray-400" />
                            </div>
                            <h3 className="text-lg font-medium text-gray-900 mb-1">No classes found</h3>
                            <p className="text-sm text-gray-500">Try adjusting your search or join a class.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
