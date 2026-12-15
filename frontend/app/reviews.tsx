export const labels = { pending: '待审核', approved: '已通过', rejected: '已驳回' } as const;
export type Status = keyof typeof labels;

export interface Review {
  id: number;
  customer_id: string;
  customer_name: string;
  store_name: string;
  channel: string;
  note: string;
  submitted_at: string;
  status: Status;
  version: number;
  participation_count: number;
  reviewer: string | null;
  reason: string | null;
  decided_at: string | null;
}

const date = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  hour12: false, timeZone: 'Asia/Shanghai',
});

export function displayDate(value: string) {
  return date.format(new Date(value));
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={'badge ' + status}>{labels[status]}</span>;
}
