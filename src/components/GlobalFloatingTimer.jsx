import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Pause, Play, X, Timer } from 'lucide-react';
import { useStudyTimer } from '../context/StudyTimerContext';
import { useNavigate } from 'react-router-dom';

export default function GlobalFloatingTimer() {
    const navigate = useNavigate();
    const { isActive, isPaused, timeLeft, initialDuration, pauseTimer, resumeTimer, endSession } = useStudyTimer();
    const [isMinimized, setIsMinimized] = useState(false);

    if (!isActive) return null;

    const formatTime = (seconds) => {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const progress = initialDuration > 0 ? ((initialDuration - timeLeft) / initialDuration) * 100 : 0;
    const circumference = 2 * Math.PI * 42;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    const handleStop = () => {
        if (window.confirm("Are you sure you want to end this study session?")) {
            endSession();
            navigate('/study');
        }
    };

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, scale: 0.8, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: 20 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className={`fixed bottom-6 right-6 z-[9999] ${isMinimized ? '' : 'backdrop-blur-xl'}`}
            >
                {isMinimized ? (
                    <motion.button
                        layout
                        onClick={() => setIsMinimized(false)}
                        className="w-16 h-16 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-2xl shadow-orange-500/30 flex flex-col items-center justify-center hover:scale-105 transition-transform"
                    >
                        <span className="text-lg font-bold tabular-nums">{Math.floor(timeLeft / 60)}</span>
                        <span className="text-[9px] font-medium opacity-80">min</span>
                    </motion.button>
                ) : (
                    <motion.div
                        layout
                        className="bg-white/95 backdrop-blur-xl border border-gray-200/50 shadow-2xl shadow-black/10 rounded-3xl overflow-hidden"
                        style={{ width: 280 }}
                    >
                        {/* Header */}
                        <div className="px-5 pt-5 pb-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="p-1.5 bg-orange-100 rounded-lg">
                                    <Timer className="w-4 h-4 text-orange-600" />
                                </div>
                                <span className="text-xs font-bold uppercase tracking-widest text-orange-600">Focus Timer</span>
                            </div>
                            <button
                                onClick={() => setIsMinimized(true)}
                                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Timer Display with Progress Ring */}
                        <div className="px-5 pb-4 flex flex-col items-center">
                            <div className="relative w-28 h-28 mb-4">
                                {/* Background ring */}
                                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r="42"
                                        stroke="#f3f4f6"
                                        strokeWidth="6"
                                        fill="none"
                                    />
                                    {/* Progress ring */}
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r="42"
                                        stroke="url(#timerGradient)"
                                        strokeWidth="6"
                                        fill="none"
                                        strokeLinecap="round"
                                        strokeDasharray={circumference}
                                        strokeDashoffset={strokeDashoffset}
                                        className="transition-all duration-1000 ease-linear"
                                    />
                                    <defs>
                                        <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                            <stop offset="0%" stopColor="#f97316" />
                                            <stop offset="100%" stopColor="#ea580c" />
                                        </linearGradient>
                                    </defs>
                                </svg>
                                {/* Time text */}
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="text-2xl font-bold text-gray-900 tabular-nums tracking-tight">
                                        {formatTime(timeLeft)}
                                    </span>
                                </div>
                            </div>

                            {/* Status */}
                            {isPaused && (
                                <div className="mb-3 px-3 py-1 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
                                    Paused
                                </div>
                            )}

                            {/* Controls */}
                            <div className="flex gap-3 w-full">
                                <button
                                    onClick={() => isPaused ? resumeTimer() : pauseTimer()}
                                    className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${isPaused
                                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                        }`}
                                >
                                    {isPaused ? (
                                        <>
                                            <Play className="w-4 h-4" />
                                            Resume
                                        </>
                                    ) : (
                                        <>
                                            <Pause className="w-4 h-4" />
                                            Pause
                                        </>
                                    )}
                                </button>
                                <button
                                    onClick={handleStop}
                                    className="px-5 py-3 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 text-sm font-bold transition-colors"
                                >
                                    Stop
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </motion.div>
        </AnimatePresence>
    );
}
