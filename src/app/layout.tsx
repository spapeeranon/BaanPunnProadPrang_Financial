import type { Metadata } from 'next';
import { Prompt } from 'next/font/google';
import '@fortawesome/fontawesome-free/css/all.min.css';
import './globals.css';

const prompt = Prompt({
  subsets: ['thai', 'latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-prompt',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Family Financial Planner - ระบบบริหารสินทรัพย์ หนี้สิน รายได้ และประมาณการค่าใช้จ่ายครอบครัว',
  description:
    'ระบบบริหารสินทรัพย์ หนี้สิน รายได้ ค่าใช้จ่ายจริง และประมาณการค่าใช้จ่ายอนาคตของสมาชิกครอบครัวทั้ง 5 คน',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={prompt.variable}>
      <body className="font-sans text-slate-800 antialiased bg-[#f8fafc]">{children}</body>
    </html>
  );
}
