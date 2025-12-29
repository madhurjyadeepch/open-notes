import { PDFDocument } from 'pdf-lib';
import { getTelegramUrl } from './telegram';

/**
 * Generate a combined PDF from all notes (images + PDFs)
 * @param {Array} notes - Array of note objects with image_url and file_type
 * @param {string} fileName - Name for the output PDF file
 */
export const generatePDF = async (notes, fileName = 'notes') => {
    if (!notes || notes.length === 0) {
        throw new Error('No notes to generate PDF from');
    }

    // Create a new PDF document
    const mergedPdf = await PDFDocument.create();

    for (const note of notes) {
        try {
            // Resolve URL (handle Telegram file IDs)
            let url = note.image_url;
            if (url?.startsWith('tg::')) {
                url = await getTelegramUrl(url.split('tg::')[1]);
            }

            if (!url) {
                console.warn(`Skipping note with invalid URL:`, note);
                continue;
            }

            // Fetch the file
            const response = await fetch(url);
            if (!response.ok) {
                console.warn(`Failed to fetch: ${url}`);
                continue;
            }

            const arrayBuffer = await response.arrayBuffer();
            const uint8Array = new Uint8Array(arrayBuffer);

            if (note.file_type === 'pdf') {
                // It's a PDF - extract all pages and add them
                try {
                    const pdfDoc = await PDFDocument.load(uint8Array);
                    const pageIndices = pdfDoc.getPageIndices();
                    const copiedPages = await mergedPdf.copyPages(pdfDoc, pageIndices);
                    copiedPages.forEach(page => mergedPdf.addPage(page));
                } catch (pdfErr) {
                    console.error('Error processing PDF:', pdfErr);
                }
            } else {
                // It's an image - embed it as a full page
                try {
                    // Detect image type from content or URL
                    const isPng = url.toLowerCase().includes('.png') ||
                        response.headers.get('content-type')?.includes('png');

                    let image;
                    if (isPng) {
                        image = await mergedPdf.embedPng(uint8Array);
                    } else {
                        image = await mergedPdf.embedJpg(uint8Array);
                    }

                    // Create a page that fits the image
                    const imgWidth = image.width;
                    const imgHeight = image.height;

                    // Use A4 as max size, scale down if needed
                    const maxWidth = 595.28; // A4 width in points
                    const maxHeight = 841.89; // A4 height in points

                    let pageWidth = imgWidth;
                    let pageHeight = imgHeight;

                    // Scale if too large
                    if (imgWidth > maxWidth || imgHeight > maxHeight) {
                        const widthRatio = maxWidth / imgWidth;
                        const heightRatio = maxHeight / imgHeight;
                        const ratio = Math.min(widthRatio, heightRatio);
                        pageWidth = imgWidth * ratio;
                        pageHeight = imgHeight * ratio;
                    }

                    const page = mergedPdf.addPage([pageWidth, pageHeight]);
                    page.drawImage(image, {
                        x: 0,
                        y: 0,
                        width: pageWidth,
                        height: pageHeight,
                    });
                } catch (imgErr) {
                    console.error('Error processing image:', imgErr);
                }
            }
        } catch (err) {
            console.error('Error processing note:', err);
        }
    }

    if (mergedPdf.getPageCount() === 0) {
        throw new Error('Could not process any files');
    }

    // Save and download
    const pdfBytes = await mergedPdf.save();
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const downloadUrl = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `${fileName}_notes.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

/**
 * Download a single file (image or PDF)
 * @param {Object} note - Note object with image_url and file_type
 * @param {string} fileName - Optional filename for download
 */
export const downloadSingleFile = async (note, fileName) => {
    try {
        // Resolve URL
        let url = note.image_url;
        if (url?.startsWith('tg::')) {
            url = await getTelegramUrl(url.split('tg::')[1]);
        }

        if (!url) {
            throw new Error('Could not resolve file URL');
        }

        // Fetch the file
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error('Failed to fetch file');
        }

        const blob = await response.blob();
        const downloadUrl = URL.createObjectURL(blob);

        // Determine extension
        let extension = 'file';
        if (note.file_type === 'pdf') {
            extension = 'pdf';
        } else if (url.toLowerCase().includes('.png')) {
            extension = 'png';
        } else if (url.toLowerCase().includes('.jpg') || url.toLowerCase().includes('.jpeg')) {
            extension = 'jpg';
        } else {
            // Try from content type
            const contentType = response.headers.get('content-type') || '';
            if (contentType.includes('pdf')) extension = 'pdf';
            else if (contentType.includes('png')) extension = 'png';
            else if (contentType.includes('jpeg') || contentType.includes('jpg')) extension = 'jpg';
        }

        const finalFileName = fileName || note.file_name || `file_${Date.now()}`;

        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `${finalFileName}.${extension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(downloadUrl);
    } catch (err) {
        console.error('Download failed:', err);
        alert('Failed to download file. Please try again.');
    }
};
