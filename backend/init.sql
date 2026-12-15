CREATE TABLE reviews (
    id integer PRIMARY KEY,
    customer_id text NOT NULL,
    customer_name text NOT NULL,
    store_name text NOT NULL,
    channel text NOT NULL,
    note text NOT NULL,
    submitted_at timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    version integer NOT NULL DEFAULT 1
);

CREATE INDEX reviews_customer_history ON reviews (customer_id, submitted_at DESC);
CREATE INDEX reviews_status_queue ON reviews (status, submitted_at DESC);

CREATE TABLE review_decisions (
    review_id integer PRIMARY KEY REFERENCES reviews (id),
    reviewer text NOT NULL,
    decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
    reason text NOT NULL,
    decided_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO reviews (id, customer_id, customer_name, store_name, channel, note, submitted_at, status) VALUES
    (1048, 'DEMO-021', '林小晴', '麦穗咖啡', '美团', '已上传订单截图和评价截图。', '2026-12-15 10:42:00+08', 'pending'),
    (1047, 'DEMO-034', '周一诺', '山野轻食', '饿了么', '评价已提交，等待核对。', '2026-12-15 10:26:00+08', 'pending'),
    (1046, 'DEMO-012', '顾言', '春和面馆', '美团', '已补充订单凭证。', '2026-12-15 10:11:00+08', 'pending'),
    (1045, 'DEMO-046', '许知秋', '海盐烘焙', '美团', '已上传评价截图。', '2026-12-15 09:58:00+08', 'pending'),
    (1043, 'DEMO-057', '沈南', '屿间茶室', '饿了么', '订单和评价信息一致。', '2026-12-15 09:31:00+08', 'approved'),
    (1038, 'DEMO-034', '周一诺', '山野轻食', '美团', '订单编号与截图不一致。', '2026-12-14 17:16:00+08', 'rejected'),
    (1032, 'DEMO-021', '林小晴', '麦穗咖啡', '饿了么', '已核对评价和订单。', '2026-12-14 13:44:00+08', 'approved'),
    (1024, 'DEMO-021', '林小晴', '麦穗咖啡', '美团', '首次参与。', '2026-12-13 11:05:00+08', 'approved');

INSERT INTO review_decisions (review_id, reviewer, decision, reason, decided_at) VALUES
    (1043, '审核员 A', 'approved', '', '2026-12-15 09:42:00+08'),
    (1038, '审核员 B', 'rejected', '订单编号与截图不一致。', '2026-12-14 17:24:00+08'),
    (1032, '审核员 A', 'approved', '', '2026-12-14 13:55:00+08'),
    (1024, '审核员 B', 'approved', '', '2026-12-13 11:15:00+08');
