'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { displayDate, labels, StatusBadge } from './reviews';
import type { Review, Status } from './reviews';

const statuses: Status[] = ['pending', 'approved', 'rejected'];
type Decision = 'approved' | 'rejected';
type Reviewer = '审核员 A' | '审核员 B';
type Result = { items: Review[]; counts: Partial<Record<Status, number>> };
type Notice = { text: string; error: boolean };

export default function ReviewQueue() {
  const [status, setStatus] = useState<Status | ''>('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [reviewer, setReviewer] = useState<Reviewer>('审核员 A');
  const [data, setData] = useState<Result | null>(null);
  const [requestError, setRequestError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<Review | null>(null);
  const [decision, setDecision] = useState<Decision>('approved');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [submitError, setSubmitError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const tableHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query });
    if (status) params.set('status', status);
    setIsLoading(true);
    setRequestError('');
    fetch('/api/reviews?' + params, { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('无法加载审核队列。');
        const next: Result = await response.json();
        if (!controller.signal.aborted) setData(next);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRequestError('无法加载审核队列，请重试。');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [query, status, refresh]);

  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal();
  }, [selected]);

  function openReview(row: Review) {
    setDecision('approved');
    setReason('');
    setSubmitError('');
    setNotice(null);
    setSelected(row);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || saving) return;
    if (decision === 'rejected' && !reason.trim()) {
      setSubmitError('请填写驳回原因。');
      return;
    }
    setSaving(true);
    setSubmitError('');
    try {
      const response = await fetch('/api/reviews/' + selected.id + '/decisions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reviewer, version: selected.version, reason: reason.trim() }),
      });
      if (response.status === 409) {
        dialog.current?.close();
        tableHeading.current?.focus();
        setNotice({ text: '这条记录已被处理，请查看最新状态。', error: true });
        setRefresh(value => value + 1);
        return;
      }
      if (!response.ok) throw new Error();
      dialog.current?.close();
      tableHeading.current?.focus();
      setNotice({ text: '已保存审核结果。', error: false });
      setRefresh(value => value + 1);
    } catch {
      setSubmitError('暂时无法确认提交结果，请关闭后刷新队列查看。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="frame main">
      <div className="heading">
        <h1>评价审核工作台</h1>
        <label className="reviewer"><span>当前审核员</span>
          <select value={reviewer} onChange={event => setReviewer(event.target.value as Reviewer)}>
            <option>审核员 A</option><option>审核员 B</option>
          </select>
        </label>
      </div>
      <div className="stats" aria-label="审核状态汇总">
        {statuses.map(key => (
          <button className={'stat ' + key + (status === key ? ' selected' : '')} key={key} type="button"
            aria-pressed={status === key} onClick={() => setStatus(previous => previous === key ? '' : key)}>
            <span><i aria-hidden="true" />{labels[key]}</span>
            <strong>{data ? data.counts[key] ?? 0 : '—'}</strong>
          </button>
        ))}
      </div>
      <section className="panel" aria-labelledby="queue-title">
        <div className="panel-head">
          <div><h2 id="queue-title" tabIndex={-1} ref={tableHeading}>审核队列</h2><span className="muted" role="status">{data ? '共 ' + data.items.length + ' 条' : ''}</span></div>
          <button className="quiet" type="button" onClick={() => setRefresh(value => value + 1)}>刷新列表</button>
        </div>
        <form className="filters" onSubmit={event => { event.preventDefault(); setQuery(search.trim()); }}>
          <label><span>审核状态</span>
            <select value={status} onChange={event => setStatus(event.target.value as Status | '')}>
              <option value="">全部状态</option>
              {statuses.map(key => <option key={key} value={key}>{labels[key]}</option>)}
            </select>
          </label>
          <label className="search"><span>用户或门店</span>
            <input value={search} maxLength={100} placeholder="输入名称或用户编号" onChange={event => setSearch(event.target.value)} />
          </label>
          <button className="primary" type="submit">筛选</button>
          <button className="quiet" type="button" onClick={() => { setStatus(''); setQuery(''); setSearch(''); }}>重置</button>
        </form>
        {notice && <p className={'notice ' + (notice.error ? 'notice-error' : '')} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
        {requestError && <p className="notice notice-error" role="alert">{requestError}</p>}
        <div aria-busy={isLoading}>
        {isLoading && <p className="loading" role="status">正在加载…</p>}
        {data && !requestError && (
          <div className="table-wrap" role="region" tabIndex={0} aria-label="评价审核列表">
            <table>
              <thead><tr><th scope="col">用户</th><th scope="col">门店与渠道</th><th scope="col">提交时间</th><th scope="col">参与记录</th><th scope="col">状态</th><th scope="col">操作</th></tr></thead>
              <tbody>{data.items.map(row => (
                <tr key={row.id}>
                  <td><strong>{row.customer_name}</strong><small>{row.customer_id} / #{row.id}</small></td>
                  <td>{row.store_name}<small>{row.channel}</small></td>
                  <td className="date">{displayDate(row.submitted_at)}</td>
                  <td><a className="record-link" href={'/participations/' + row.id} target="_blank" rel="noopener noreferrer"
                    aria-label={'在新标签页查看' + row.customer_name + '的' + row.participation_count + '次参与记录'}>{row.participation_count} 次 <span aria-hidden="true">↗</span></a></td>
                  <td><StatusBadge status={row.status} /></td>
                  <td>{row.status === 'pending' ? (
                    <button className="review-action" disabled={isLoading} type="button" onClick={() => openReview(row)} aria-label={'审核' + row.customer_name + '的记录'}>审核</button>
                  ) : <><span>{row.reviewer}</span>{row.decided_at && <small>{displayDate(row.decided_at)}</small>}</>}</td>
                </tr>
              ))}</tbody>
            </table>
            {!data.items.length && <p className="empty">没有符合条件的审核记录。</p>}
          </div>
        )}
        </div>
      </section>
      <dialog ref={dialog} aria-labelledby="review-title" onClose={() => setSelected(null)} onCancel={event => { if (saving) event.preventDefault(); }}>
        {selected && <form onSubmit={submit}>
          <div className="dialog-head"><h2 id="review-title">审核评价</h2><span>#{selected.id}</span></div>
          <p className="record-context"><strong>{selected.customer_name}</strong> / {selected.store_name}</p>
          <p className="muted">{selected.note}</p>
          <fieldset disabled={saving}><legend>审核结果</legend>
            <label><input type="radio" name="decision" checked={decision === 'approved'} onChange={() => setDecision('approved')} />通过</label>
            <label><input type="radio" name="decision" checked={decision === 'rejected'} onChange={() => setDecision('rejected')} />驳回</label>
          </fieldset>
          {decision === 'rejected' && <label className="reason"><span>驳回原因</span><textarea value={reason} onChange={event => setReason(event.target.value)} maxLength={300} required disabled={saving} /></label>}
          {submitError && <p className="notice notice-error" role="alert">{submitError}</p>}
          <div className="dialog-actions">
            <button className="quiet" type="button" disabled={saving} onClick={() => dialog.current?.close()}>取消</button>
            <button className="primary" type="submit" disabled={saving}>{saving ? '提交中…' : '提交审核'}</button>
          </div>
        </form>}
      </dialog>
    </main>
  );
}
