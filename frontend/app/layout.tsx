import type { Metadata } from 'next';
import './style.css';

export const metadata: Metadata = {
  title: 'Review Desk | 评价审核工作台',
  description: '用模拟数据演示评价审核及并发冲突处理。',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="topbar">
          <div className="frame topbar-inner">
            <a className="brand" href="/"><span className="brand-mark" aria-hidden="true">R</span>Review Desk</a>
            <span className="demo-tag">模拟数据</span>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
