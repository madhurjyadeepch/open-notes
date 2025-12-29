import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { motion, AnimatePresence } from 'framer-motion';
import {
    BookOpen,
    Layers,
    Clock,
    ArrowRight,
    ChevronLeft,
    CheckCircle2,
    Timer,
    LayoutTemplate
} from 'lucide-react';

export default function StudySetup() {
    const { classId } = useParams();
    const navigate = useNavigate();
    const [subjects, setSubjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [step, setStep] = useState(1); // 1: Subject, 2: Chapters, 3: Time

    // Selection State
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [chapters, setChapters] = useState([]);
    const [selectedChapters, setSelectedChapters] = useState(new Set());
    const [duration, setDuration] = useState(60); // minutes

    useEffect(() => {
        fetchSubjects();
    }, [classId]);

    const fetchSubjects = async () => {
        try {
            const { data } = await supabase
                .from('subjects')
                .select('*')
                .eq('class_id', classId)
                .order('name');
            setSubjects(data || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleSubjectSelect = async (subject) => {
        setSelectedSubject(subject);
        setLoading(true);
        // Fetch chapters for subject
        try {
            const { data } = await supabase
                .from('chapters')
                .select('*, notes(count)')
                .eq('subject_id', subject.id)
                .order('created_at', { ascending: true });
            setChapters(data || []);
            setStep(2);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const toggleChapter = (chapterId) => {
        const newSet = new Set(selectedChapters);
        if (newSet.has(chapterId)) newSet.delete(chapterId);
        else newSet.add(chapterId);
        setSelectedChapters(newSet);
    };

    const handleStartSession = () => {
        if (selectedChapters.size === 0) return alert("Select at least one chapter");

        // Pass state to session page via state or context. For now, using URL/State
        navigate('/study/session', {
            state: {
                chapterIds: Array.from(selectedChapters),
                subjectId: selectedSubject.id,
                durationMinutes: duration,
                className: selectedSubject?.name // Just for display context possibly
            }
        });
    };

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center bg-[#FDFBF9]">
            <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                className="w-6 h-6 border-2 border-orange-500/30 border-t-orange-500 rounded-full"
            />
        </div>
    );

    return (
        <div className="min-h-screen bg-[#FDFBF9] text-gray-900 font-sans selection:bg-orange-100 selection:text-orange-900">
            {/* Background Decor */}
            <div className="fixed inset-0 pointer-events-none opacity-40">
                <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-gradient-to-br from-orange-100/40 to-transparent blur-3xl rounded-full translate-x-[-20%] translate-y-[-20%]" />
                <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-gradient-to-tl from-gray-200/40 to-transparent blur-3xl rounded-full translate-x-[20%] translate-y-[20%]" />
            </div>

            <div className="relative max-w-5xl mx-auto px-6 py-12 md:py-20">
                {/* Header Navigation */}
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between mb-16"
                >
                    <button
                        onClick={() => step > 1 ? setStep(step - 1) : navigate('/study')}
                        className="group flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-colors pl-2"
                    >
                        <div className="p-2 rounded-full bg-white border border-gray-100 shadow-sm group-hover:shadow-md transition-all group-hover:-translate-x-1">
                            <ChevronLeft className="w-4 h-4" />
                        </div>
                        <span className="text-sm font-medium tracking-wide uppercase">Back</span>
                    </button>

                    <div className="flex gap-2">
                        {[1, 2, 3].map(i => (
                            <motion.div
                                key={i}
                                initial={false}
                                animate={{
                                    backgroundColor: step >= i ? '#F97316' : '#E5E7EB',
                                    width: step === i ? 32 : 12
                                }}
                                className="h-1.5 rounded-full"
                            />
                        ))}
                    </div>
                </motion.div>

                <div className="grid grid-cols-1 lg:grid-cols-[1fr,320px] gap-16 items-start">

                    {/* Main Content Area */}
                    <div className="min-h-[400px]">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={step}
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ duration: 0.3 }}
                            >
                                {/* Step Titles */}
                                <div className="mb-10 pl-2">
                                    <h1 className="text-5xl font-display italic text-gray-900 mb-3">
                                        {step === 1 && "Select Subject"}
                                        {step === 2 && "Focus Areas"}
                                        {step === 3 && "Set Timer"}
                                    </h1>
                                    <p className="text-lg text-gray-500 font-light flex items-center gap-2">
                                        {step === 1 && <><LayoutTemplate className="w-4 h-4" /> Choose a subject to begin.</>}
                                        {step === 2 && <><Layers className="w-4 h-4" /> Select chapters to study.</>}
                                        {step === 3 && <><Timer className="w-4 h-4" /> How long is this session?</>}
                                    </p>
                                </div>

                                {/* Step 1: Subjects Grid */}
                                {step === 1 && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {subjects.length === 0 ? (
                                            <div className="col-span-full py-20 text-center bg-white rounded-3xl border border-dashed border-gray-200">
                                                <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                                                <p className="text-gray-500 font-medium">No subjects found</p>
                                            </div>
                                        ) : subjects.map(subject => (
                                            <button
                                                key={subject.id}
                                                onClick={() => handleSubjectSelect(subject)}
                                                className="group relative p-6 bg-white border border-gray-100 rounded-2xl hover:border-orange-200 hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-300 text-left overflow-hidden"
                                            >
                                                <div className="flex items-start justify-between mb-4">
                                                    <div
                                                        className="w-12 h-12 rounded-xl flex items-center justify-center text-xl transition-transform group-hover:scale-110 group-hover:rotate-3 bg-gray-50"
                                                        style={{ color: subject.color, backgroundColor: `${subject.color}10` }}
                                                    >
                                                        {/* If subject.icon is emoji, we might want to map it, but keeping it for now if it comes from DB */}
                                                        {/* Assuming DB has Emoji string. Ideally we'd map this to icons or just render it cleanly. */}
                                                        {subject.icon || <BookOpen className="w-6 h-6" />}
                                                    </div>
                                                    <div className="w-8 h-8 rounded-full border border-gray-100 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity -mr-2 -mt-2">
                                                        <ArrowRight className="w-4 h-4 text-orange-500" />
                                                    </div>
                                                </div>
                                                <h3 className="text-lg font-bold text-gray-900 group-hover:text-orange-600 transition-colors">
                                                    {subject.name}
                                                </h3>
                                                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mt-1">
                                                    Subject
                                                </p>
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/* Step 2: Chapter Selection */}
                                {step === 2 && (
                                    <div className="space-y-4">
                                        {chapters.length === 0 ? (
                                            <div className="py-20 text-center bg-white rounded-3xl border border-dashed border-gray-200">
                                                <Layers className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                                                <p className="text-gray-500 font-medium">No chapters available</p>
                                            </div>
                                        ) : chapters.map(chapter => (
                                            <div
                                                key={chapter.id}
                                                onClick={() => toggleChapter(chapter.id)}
                                                className={`group flex items-center p-4 rounded-xl border cursor-pointer transition-all duration-200 ${selectedChapters.has(chapter.id)
                                                    ? 'bg-orange-50 border-orange-200 shadow-sm ring-1 ring-orange-500/20'
                                                    : 'bg-white border-gray-100 hover:border-orange-200 hover:shadow-sm'
                                                    }`}
                                            >
                                                <div className={`w-6 h-6 rounded-full border flex items-center justify-center mr-4 transition-colors ${selectedChapters.has(chapter.id)
                                                    ? 'bg-orange-500 border-orange-500'
                                                    : 'border-gray-300 group-hover:border-orange-300'
                                                    }`}>
                                                    {selectedChapters.has(chapter.id) && <CheckCircle2 className="w-4 h-4 text-white" />}
                                                </div>
                                                <div className="flex-1">
                                                    <h4 className={`text-base font-medium transition-colors ${selectedChapters.has(chapter.id) ? 'text-orange-900' : 'text-gray-700 group-hover:text-gray-900'
                                                        }`}>
                                                        {chapter.name}
                                                    </h4>
                                                </div>
                                                <div className="text-xs font-medium text-gray-400 bg-gray-50 px-2 py-1 rounded-md">
                                                    {chapter.notes?.[0]?.count || 0} files
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Step 3: Timer */}
                                {step === 3 && (
                                    <div className="bg-white rounded-[2rem] p-12 text-center border border-gray-100 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.06)]">
                                        <div className="flex items-center justify-center gap-8 mb-12">
                                            <button
                                                onClick={() => setDuration(d => Math.max(15, d - 15))}
                                                className="w-12 h-12 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors text-gray-400 hover:text-gray-600"
                                            >
                                                <span className="text-xl font-medium">-</span>
                                            </button>

                                            <div className="relative">
                                                <div className="text-8xl font-display font-bold text-gray-900 tabular-nums tracking-tighter">
                                                    {Math.floor(duration / 60)}
                                                    <span className="text-gray-300 mx-1">:</span>
                                                    {String(duration % 60).padStart(2, '0')}
                                                </div>
                                                <div className="text-sm font-medium text-gray-400 uppercase tracking-widest mt-2">
                                                    Hours &nbsp; &nbsp; Minutes
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => setDuration(d => Math.min(480, d + 15))}
                                                className="w-12 h-12 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors text-gray-400 hover:text-gray-600"
                                            >
                                                <span className="text-xl font-medium">+</span>
                                            </button>
                                        </div>

                                        <div className="flex justify-center gap-3">
                                            {[25, 45, 60, 120].map(m => (
                                                <button
                                                    key={m}
                                                    onClick={() => setDuration(m)}
                                                    className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${duration === m
                                                        ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20 transform scale-105'
                                                        : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                                                        }`}
                                                >
                                                    {m}m
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Right Column: Interactive Preview */}
                    <div className="hidden lg:block sticky top-8">
                        <AnimatePresence>
                            {selectedSubject && (
                                <motion.div
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className="bg-white rounded-3xl border border-gray-100 shadow-xl shadow-gray-200/50 p-8"
                                >
                                    <div className="flex items-center gap-4 mb-6">
                                        <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl bg-orange-50 text-orange-600">
                                            {selectedSubject.icon || <BookOpen className="w-6 h-6" />}
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Current Session</p>
                                            <h3 className="text-lg font-bold text-gray-900 leading-tight">{selectedSubject.name}</h3>
                                        </div>
                                    </div>

                                    <div className="space-y-6">
                                        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100/50">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-sm font-medium text-gray-500">Chapters</span>
                                                <span className="bg-white px-2 py-0.5 rounded-md text-xs font-bold text-gray-900 border border-gray-100 shadow-sm">
                                                    {selectedChapters.size}
                                                </span>
                                            </div>
                                            <div className="h-1 w-full bg-gray-200 rounded-full overflow-hidden">
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${Math.min(100, (selectedChapters.size / Math.max(1, chapters.length)) * 100)}%` }}
                                                    className="h-full bg-orange-500"
                                                />
                                            </div>
                                        </div>

                                        {step === 3 && (
                                            <div className="flex items-center justify-between p-4 rounded-2xl bg-orange-50 border border-orange-100">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-white rounded-lg text-orange-500 shadow-sm">
                                                        <Clock className="w-4 h-4" />
                                                    </div>
                                                    <span className="text-sm font-bold text-orange-900">Duration</span>
                                                </div>
                                                <span className="text-lg font-bold text-orange-600 tabular-nums">
                                                    {Math.floor(duration / 60)}h {duration % 60}m
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="mt-8 pt-8 border-t border-gray-100">
                                        {step === 2 && (
                                            <button
                                                onClick={() => setStep(3)}
                                                disabled={selectedChapters.size === 0}
                                                className="w-full py-4 bg-gray-900 text-white rounded-xl font-bold hover:bg-black disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5"
                                            >
                                                Next Step
                                            </button>
                                        )}
                                        {step === 3 && (
                                            <button
                                                onClick={handleStartSession}
                                                className="w-full py-4 bg-orange-500 text-white rounded-xl font-bold hover:bg-orange-600 transition-all shadow-lg shadow-orange-500/30 hover:shadow-orange-500/40 hover:-translate-y-0.5 flex items-center justify-center gap-2"
                                            >
                                                Start Focus Mode <ArrowRight className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                </div>
            </div>
        </div>
    );
}
