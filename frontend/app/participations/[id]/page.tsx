import { notFound } from 'next/navigation';
import { displayDate, StatusBadge } from '../../reviews';
import type { Review } from '../../reviews';

type History = { customer_id: string; customer_name: string; items: Review[] };

export default async function ParticipationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,8}$/.test(id)) notFound();
  const api = process.env.REVIEW_API_URL || 'http://api:8000';
  let history: History | null = null;
  let missing = false;
  try {
    const response = await fetch(api + '/reviews/' + id + '/participations', { cache: 'no-store' });
    missing = response.status === 404;
    if (response.ok) history = await response.json();
  } catch {
    // Leave the link back to the queue available during an API outage.
  }
  if (missing) notFound();
  return (
    <main className="frame main history">
      <a className="back" href="/">← 返回审核工作台</a>
      <div className="heading">
        <div><h1>参与记录</h1>{history && <p>{history.customer_name} / {history.customer_id}</p>}</div>
        {history && <strong className="history-count">{history.items.length} 次参与</strong>}
      </div>
      {!history ? <p className="notice notice-error" role="alert">暂时无法加载参与记录，请稍后刷新。</p> : (
        <ol className="history-list">
          {history.items.map(row => <li key={row.id}>
            <div className="history-row"><h2>{row.store_name}</h2><StatusBadge status={row.status} /></div>
            <p className="muted">#{row.id} / {row.channel} / {displayDate(row.submitted_at)}</p>
            <p>{row.note}</p>
            {row.reviewer && row.decided_at && <p className="muted">{row.reviewer} / {displayDate(row.decided_at)}</p>}
            {row.reason && <p className="rejection">驳回原因：{row.reason}</p>}
          </li>)}
        </ol>
      )}
    </main>
  );
}
