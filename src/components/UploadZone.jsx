import React, { useState, useCallback, useEffect, useRef } from 'react';
import { clsx } from 'clsx';
import { uploadToTelegram, uploadDocumentToTelegram } from '../lib/telegram';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import imageCompression from 'browser-image-compression';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

GlobalWorkerOptions.workerSrc = '/pdf.worker.mjs';

export default function UploadZone({ preSelectedSubjectId, preSelectedChapterId, onUploadComplete }) {
    const { user } = useAuth();
    const fileInputRef = useRef(null);
    const [isDragActive, setIsDragActive] = useState(false);
    const [files, setFiles] = useState([]); // { file, type, convertToImages: boolean }
    const [uploading, setUploading] = useState(false);
    const [status, setStatus] = useState('idle');

    // Class/Subject/Chapter selection
    const [classes, setClasses] = useState([]);
    const [selectedClass, setSelectedClass] = useState('');
    const [subjects, setSubjects] = useState([]);
    const [selectedSubject, setSelectedSubject] = useState(preSelectedSubjectId || '');
    const [chapters, setChapters] = useState([]);
    const [selectedChapter, setSelectedChapter] = useState(preSelectedChapterId || '');
    const [newChapterName, setNewChapterName] = useState('');
    const [showNewChapter, setShowNewChapter] = useState(false);

    // Fetch user's classes
    useEffect(() => {
        if (!preSelectedSubjectId) {
            const fetchClasses = async () => {
                // Get classes user created or is member of
                const { data: memberData } = await supabase
                    .from('class_members')
                    .select('class_id')
                    .eq('user_id', user?.id);

                const memberClassIds = memberData?.map(m => m.class_id) || [];

                const { data: createdClasses } = await supabase
                    .from('classes')
                    .select('id, name')
                    .eq('created_by', user?.id);

                const createdIds = createdClasses?.map(c => c.id) || [];
                const allIds = [...new Set([...memberClassIds, ...createdIds])];

                if (allIds.length > 0) {
                    const { data: classesData } = await supabase
                        .from('classes')
                        .select('id, name')
                        .in('id', allIds)
                        .order('name');

                    if (classesData?.length) {
                        setClasses(classesData);
                        setSelectedClass(classesData[0].id);
                    }
                }
            };
            fetchClasses();
        }
    }, [user?.id, preSelectedSubjectId]);

    // Fetch subjects when class changes
    useEffect(() => {
        if (selectedClass && !preSelectedSubjectId) {
            const fetchSubjects = async () => {
                const { data } = await supabase
                    .from('subjects')
                    .select('id, name')
                    .eq('class_id', selectedClass)
                    .order('name');
                setSubjects(data || []);
                if (data?.length) setSelectedSubject(data[0].id);
                else setSelectedSubject('');
            };
            fetchSubjects();
        }
    }, [selectedClass, preSelectedSubjectId]);

    // Fetch chapters when subject changes
    useEffect(() => {
        if (selectedSubject && !preSelectedChapterId) {
            const fetchChapters = async () => {
                const { data } = await supabase
                    .from('chapters')
                    .select('id, name')
                    .eq('subject_id', selectedSubject)
                    .order('created_at');
                setChapters(data || []);
                if (data?.length) {
                    setSelectedChapter(data[0].id);
                    setShowNewChapter(false);
                } else {
                    setSelectedChapter('');
                    setShowNewChapter(true);
                }
            };
            fetchChapters();
        }
    }, [selectedSubject, preSelectedChapterId]);

    const handleDrag = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') setIsDragActive(true);
        else if (e.type === 'dragleave') setIsDragActive(false);
    }, []);

    const convertPdfToImages = async (pdfFile) => {
        const arrayBuffer = await pdfFile.arrayBuffer();
        const pdf = await getDocument(arrayBuffer).promise;
        const images = [];
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 2.0 });
            const canvas = document.createElement('canvas');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
            const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.8));
            images.push(new File([blob], `${pdfFile.name.replace('.pdf', '')}_page_${i}.jpg`, { type: 'image/jpeg' }));
        }
        return images;
    };

    const processFiles = (fileList) => {
        const validFiles = [];
        Array.from(fileList).forEach(file => {
            if (file.type === 'application/pdf') {
                // Default: convertToImages = false (keep as PDF)
                validFiles.push({ file, type: 'pdf', convertToImages: false });
            } else if (file.type.startsWith('image/')) {
                validFiles.push({ file, type: 'image', convertToImages: false });
            }
        });
        setFiles(prev => [...prev, ...validFiles]);
    };

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(false);
        if (e.dataTransfer.files?.length) processFiles(e.dataTransfer.files);
    }, []);

    const handleFileInputChange = (e) => {
        if (e.target.files?.length) {
            processFiles(e.target.files);
            e.target.value = '';
        }
    };

    const handleClick = () => !uploading && fileInputRef.current?.click();
    const removeFile = (index) => setFiles(prev => prev.filter((_, i) => i !== index));
    const toggleConvertMode = (index) => setFiles(prev => prev.map((f, i) => i === index ? { ...f, convertToImages: !f.convertToImages } : f));

    const handleUpload = async () => {
        if (files.length === 0) return;

        // Validate chapter
        const chapterId = showNewChapter ? null : selectedChapter;
        const chapterNameToUse = showNewChapter ? newChapterName.trim() : null;

        if (!preSelectedChapterId && !chapterId && !chapterNameToUse) {
            alert("Please select or create a chapter");
            return;
        }

        setUploading(true);
        setStatus('uploading');

        try {
            for (const fileObj of files) {
                if (fileObj.type === 'pdf' && !fileObj.convertToImages) {
                    // Upload as PDF
                    setStatus(`Uploading PDF: ${fileObj.file.name}...`);
                    const telegramFileId = await uploadWithRetry(() => uploadDocumentToTelegram(fileObj.file));
                    await insertNote(telegramFileId, 'pdf', chapterId, chapterNameToUse);
                } else if (fileObj.type === 'pdf' && fileObj.convertToImages) {
                    // Convert PDF to images
                    setStatus(`Converting: ${fileObj.file.name}...`);
                    const images = await convertPdfToImages(fileObj.file);
                    for (const img of images) {
                        setStatus(`Uploading: ${img.name}...`);
                        const compressed = await imageCompression(img, { maxSizeMB: 0.5, maxWidthOrHeight: 1920, useWebWorker: true });
                        const telegramFileId = await uploadWithRetry(() => uploadToTelegram(compressed));
                        await insertNote(telegramFileId, 'image', chapterId, chapterNameToUse);
                    }
                } else {
                    // Regular image
                    setStatus(`Uploading: ${fileObj.file.name}...`);
                    const compressed = await imageCompression(fileObj.file, { maxSizeMB: 0.5, maxWidthOrHeight: 1920, useWebWorker: true });
                    const telegramFileId = await uploadWithRetry(() => uploadToTelegram(compressed));
                    await insertNote(telegramFileId, 'image', chapterId, chapterNameToUse);
                }
            }

            setStatus('success');
            setFiles([]);
            onUploadComplete?.();
            setTimeout(() => setStatus('idle'), 3000);
        } catch (error) {
            console.error('Upload Error:', error);
            setStatus(`error: ${error.message}`);
        } finally {
            setUploading(false);
        }
    };

    const uploadWithRetry = async (uploadFn, retries = 5) => {
        for (let i = 0; i < retries; i++) {
            try {
                return await uploadFn();
            } catch (err) {
                if (err.message?.includes('Too Many Requests') || err.message?.includes('retry after')) {
                    const wait = 5 * (i + 1);
                    setStatus(`Rate limit. Waiting ${wait}s...`);
                    await new Promise(r => setTimeout(r, wait * 1000));
                } else throw err;
            }
        }
        throw new Error("Failed after retries");
    };

    const insertNote = async (telegramFileId, fileType, chapterId, chapterName) => {
        const payload = {
            image_url: `tg::${telegramFileId}`,
            uploader: user?.user_metadata?.full_name || 'Anonymous',
            subject_id: preSelectedSubjectId || selectedSubject,
            user_id: user?.id,
            file_type: fileType
        };
        if (preSelectedChapterId) payload.chapter_id = preSelectedChapterId;
        else if (chapterId) payload.chapter_id = chapterId;
        else if (chapterName) payload.chapter = chapterName;

        const { error } = await supabase.from('notes').insert(payload);
        if (error) throw error;
    };

    return (
        <div className="space-y-6">
            <input ref={fileInputRef} type="file" accept="image/*,.pdf" multiple onChange={handleFileInputChange} className="hidden" />

            {/* Drop Zone */}
            <div onClick={handleClick} onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
                className={clsx("relative border border-dashed rounded-xl p-8 text-center transition-all group cursor-pointer",
                    isDragActive ? "border-primary bg-primary/5" : "border-border bg-surface hover:border-primary hover:bg-primary/5")}>
                <div className="flex flex-col items-center gap-4 pointer-events-none">
                    <div className="p-4 border border-border rounded-full group-hover:border-primary/30">
                        {uploading ? <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                            : <svg className="w-8 h-8 text-textMuted group-hover:text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>}
                    </div>
                    <div>
                        <h3 className="text-lg font-medium text-textMain">{uploading ? "Uploading..." : "Upload Notes"}</h3>
                        <p className="text-sm text-textMuted">Click to browse or drag & drop</p>
                    </div>
                </div>
            </div>

            {/* Status Messages */}
            {status === 'success' && (
                <div className="p-4 rounded-xl bg-green-50 text-green-700 flex items-center gap-2 border border-green-100">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Upload Successful!
                </div>
            )}
            {status?.startsWith('error') && (
                <div className="p-4 rounded-xl bg-red-50 text-red-700 border border-red-100">Failed: {status.split('error: ')[1]}</div>
            )}

            {/* Files List */}
            {files.length > 0 && (
                <div className="space-y-4">
                    <h3 className="text-sm font-medium text-textMuted">Selected Files ({files.length})</h3>
                    <div className="space-y-2">
                        {files.map((fileObj, idx) => (
                            <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-surface border border-border">
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    {fileObj.type === 'pdf' ? (
                                        <svg className="w-5 h-5 text-red-500 shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" /></svg>
                                    ) : (
                                        <svg className="w-5 h-5 text-blue-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                    )}
                                    <span className="text-sm text-textMain truncate">{fileObj.file.name}</span>
                                </div>

                                {/* PDF Toggle - OFF = PDF (grey), ON = Images (colored) */}
                                {fileObj.type === 'pdf' && (
                                    <div className="flex items-center gap-2 mr-3">
                                        <span className="text-xs text-textMuted">PDF</span>
                                        <button onClick={() => toggleConvertMode(idx)}
                                            className={`relative w-14 h-7 rounded-full transition-colors flex items-center ${fileObj.convertToImages ? 'bg-primary' : 'bg-gray-300'}`}>
                                            <span className={`absolute w-5 h-5 bg-white rounded-full shadow transition-all duration-300 ${fileObj.convertToImages ? 'translate-x-8' : 'translate-x-1'}`} />
                                        </button>
                                        <span className={`text-xs ${fileObj.convertToImages ? 'text-primary font-medium' : 'text-textMuted'}`}>Images</span>
                                    </div>
                                )}

                                <button onClick={() => removeFile(idx)} className="p-1 hover:bg-gray-100 rounded" disabled={uploading}>
                                    <svg className="w-4 h-4 text-textMuted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                        ))}
                    </div>

                    {files.some(f => f.type === 'pdf') && (
                        <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-sm text-amber-700">
                            Toggle ON to convert PDF to images. OFF keeps PDF with selectable text.
                        </div>
                    )}

                    {/* Class/Subject/Chapter Selection */}
                    {!preSelectedSubjectId && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-border">
                            {/* Class */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-textMuted">Class</label>
                                <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}
                                    className="w-full p-3 rounded-xl bg-white border border-border text-textMain focus:outline-none focus:border-primary">
                                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>

                            {/* Subject */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-textMuted">Subject</label>
                                <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}
                                    className="w-full p-3 rounded-xl bg-white border border-border text-textMain focus:outline-none focus:border-primary"
                                    disabled={!subjects.length}>
                                    {subjects.length ? subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)
                                        : <option value="">No subjects in this class</option>}
                                </select>
                            </div>

                            {/* Chapter */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-textMuted">Chapter</label>
                                {!showNewChapter && chapters.length > 0 ? (
                                    <div className="flex gap-2">
                                        <select value={selectedChapter} onChange={(e) => setSelectedChapter(e.target.value)}
                                            className="flex-1 p-3 rounded-xl bg-white border border-border text-textMain focus:outline-none focus:border-primary">
                                            {chapters.map(ch => <option key={ch.id} value={ch.id}>{ch.name}</option>)}
                                        </select>
                                        <button onClick={() => setShowNewChapter(true)} className="px-3 py-2 text-xs border border-border rounded-xl hover:border-primary text-textMuted">+ New</button>
                                    </div>
                                ) : (
                                    <div className="flex gap-2">
                                        <input type="text" placeholder="New chapter name" value={newChapterName} onChange={(e) => setNewChapterName(e.target.value)}
                                            className="flex-1 p-3 rounded-xl bg-white border border-border text-textMain focus:outline-none focus:border-primary" />
                                        {chapters.length > 0 && (
                                            <button onClick={() => setShowNewChapter(false)} className="px-3 py-2 text-xs border border-border rounded-xl hover:border-primary text-textMuted">Existing</button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Upload Button */}
                    <button onClick={handleUpload} disabled={uploading || (!selectedSubject && !preSelectedSubjectId)}
                        className="w-full py-3 px-4 rounded-xl bg-primary text-white font-medium hover:bg-primaryHover disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                        {uploading ? <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Uploading...</>
                            : 'Upload Notes'}
                    </button>
                </div>
            )}
        </div>
    );
}
