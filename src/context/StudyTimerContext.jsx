import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const StudyTimerContext = createContext(null);

export function StudyTimerProvider({ children }) {
    const [isActive, setIsActive] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [timeLeft, setTimeLeft] = useState(0);
    const [initialDuration, setInitialDuration] = useState(0);

    // Session state persistence
    const [sessionData, setSessionData] = useState(() => {
        // Restore from sessionStorage on mount
        const saved = sessionStorage.getItem('study_session');
        return saved ? JSON.parse(saved) : null;
    });

    // Persist session data to sessionStorage
    useEffect(() => {
        if (sessionData) {
            sessionStorage.setItem('study_session', JSON.stringify(sessionData));
        }
    }, [sessionData]);

    useEffect(() => {
        if (!isActive || isPaused || timeLeft <= 0) return;

        const interval = setInterval(() => {
            setTimeLeft(t => {
                if (t <= 1) {
                    setIsActive(false);
                    return 0;
                }
                return t - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [isActive, isPaused, timeLeft]);

    const startTimer = useCallback((durationMinutes) => {
        setInitialDuration(durationMinutes * 60);
        setTimeLeft(durationMinutes * 60);
        setIsActive(true);
        setIsPaused(false);
    }, []);

    const pauseTimer = useCallback(() => {
        setIsPaused(true);
    }, []);

    const resumeTimer = useCallback(() => {
        setIsPaused(false);
    }, []);

    const stopTimer = useCallback(() => {
        setIsActive(false);
        setIsPaused(false);
        setTimeLeft(0);
        setInitialDuration(0);
    }, []);

    // Session management
    const startSession = useCallback((data) => {
        setSessionData({
            ...data,
            startedAt: Date.now()
        });
    }, []);

    const endSession = useCallback(() => {
        setSessionData(null);
        sessionStorage.removeItem('study_session');
        stopTimer();
    }, [stopTimer]);

    const updateSession = useCallback((updates) => {
        setSessionData(prev => {
            if (!prev) return null;
            return { ...prev, ...updates };
        });
    }, []);

    const value = {
        isActive,
        isPaused,
        timeLeft,
        initialDuration,
        startTimer,
        pauseTimer,
        resumeTimer,
        stopTimer,
        // Session state
        sessionData,
        startSession,
        endSession,
        updateSession,
        hasActiveSession: !!sessionData,
    };

    return (
        <StudyTimerContext.Provider value={value}>
            {children}
        </StudyTimerContext.Provider>
    );
}

export function useStudyTimer() {
    const context = useContext(StudyTimerContext);
    if (!context) {
        throw new Error('useStudyTimer must be used within a StudyTimerProvider');
    }
    return context;
}
