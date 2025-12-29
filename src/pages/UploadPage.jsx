import React from 'react';
import UploadZone from '../components/UploadZone';

export default function UploadPage() {
    return (
        <div className="min-h-screen p-8 lg:p-12">
            {/* Header */}
            <header className="mb-10 animate-fade-in">
                <h1 className="text-4xl font-display italic text-textMain mb-2">Upload Notes</h1>
                <p className="text-textMuted">Share your notes with the community</p>
            </header>

            {/* Upload Zone */}
            <div className="max-w-2xl">
                <UploadZone />
            </div>
        </div>
    );
}
