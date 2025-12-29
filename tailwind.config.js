/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Modern Light Theme - Warm & Human
        background: '#fafafa',        // Soft white
        surface: '#ffffff',           // Pure white cards
        surfaceAlt: '#f5f5f4',        // Stone-50 for variety
        border: '#e7e5e4',            // Warm gray border
        borderHover: '#d6d3d1',       // Darker on hover

        // Text - Charcoal, not pure black
        textMain: '#1c1917',          // Stone-900
        textMuted: '#57534e',         // Stone-600
        textDim: '#a8a29e',           // Stone-400

        // Primary - Warm Coral/Terracotta
        primary: '#e07a5f',           // Terracotta coral
        primaryHover: '#d4634a',      // Darker coral
        primaryLight: '#fef2f0',      // Very light coral tint

        // Accent - Warm teal/sage for variety
        accent: '#2d6a4f',            // Deep sage green
        accentLight: '#f0fdf4',       // Light sage tint
      },
      fontFamily: {
        // Clean, friendly sans-serif
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        // Display font for headings
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      boxShadow: {
        'soft': '0 2px 8px rgba(0, 0, 0, 0.04)',
        'card': '0 4px 16px rgba(0, 0, 0, 0.06)',
        'elevated': '0 8px 24px rgba(0, 0, 0, 0.08)',
      },
      borderRadius: {
        'xl': '16px',
        '2xl': '24px',
        '3xl': '32px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
