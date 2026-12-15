import os
from typing import Annotated, Literal, Optional

import psycopg
from fastapi import FastAPI, HTTPException, Query
from psycopg.rows import dict_row
from pydantic import BaseModel, Field, StringConstraints, model_validator

app = FastAPI(title="Review Desk API")

Status = Literal["pending", "approved", "rejected"]
Reviewer = Literal["审核员 A", "审核员 B"]


class Decision(BaseModel):
    decision: Literal["approved", "rejected"]
    reviewer: Reviewer
    version: Annotated[int, Field(ge=1)]
    reason: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] = ""

    @model_validator(mode="after")
    def validate_reason(self):
        if self.decision == "rejected" and not self.reason:
            raise ValueError("驳回时请填写原因")
        return self


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row)


@app.get("/health")
def health():
    with connect() as db:
        db.execute("SELECT 1").fetchone()
    return {"status": "ok"}


@app.get("/reviews")
def list_reviews(status: Optional[Status] = None, q: Annotated[str, Query(max_length=100)] = ""):
    with connect() as db:
        rows = db.execute(
            """
            SELECT r.*, (
                SELECT COUNT(*) FROM reviews p WHERE p.customer_id = r.customer_id
            ) AS participation_count, d.reviewer, d.reason, d.decided_at
            FROM reviews r LEFT JOIN review_decisions d ON d.review_id = r.id
            WHERE (%(status)s::text IS NULL OR r.status = %(status)s)
              AND (%(query)s = '' OR
                   strpos(lower(concat_ws(' ', r.customer_name, r.customer_id, r.store_name)),
                          lower(%(query)s)) > 0)
            ORDER BY r.submitted_at DESC, r.id DESC
            """,
            {"status": status, "query": q.strip()},
        ).fetchall()
        counts = db.execute("SELECT status, COUNT(*) AS total FROM reviews GROUP BY status").fetchall()
    return {"items": rows, "counts": {row["status"]: row["total"] for row in counts}}


@app.get("/reviews/{review_id}/participations")
def participations(review_id: int):
    with connect() as db:
        customer = db.execute(
            "SELECT customer_id, customer_name FROM reviews WHERE id = %s", (review_id,)
        ).fetchone()
        if customer is None:
            raise HTTPException(404, "找不到该审核记录")
        rows = db.execute(
            """
            SELECT r.*, d.reviewer, d.reason, d.decided_at
            FROM reviews r LEFT JOIN review_decisions d ON d.review_id = r.id
            WHERE r.customer_id = %s ORDER BY r.submitted_at DESC, r.id DESC
            """,
            (customer["customer_id"],),
        ).fetchall()
    return {**customer, "items": rows}


@app.post("/reviews/{review_id}/decisions")
def decide(review_id: int, payload: Decision):
    with connect() as db:
        # PostgreSQL rechecks this condition after a competing update commits.
        updated = db.execute(
            """
            UPDATE reviews SET status = %s, version = version + 1
            WHERE id = %s AND status = 'pending' AND version = %s
            RETURNING id, status, version
            """,
            (payload.decision, review_id, payload.version),
        ).fetchone()
        if updated is None:
            exists = db.execute("SELECT 1 FROM reviews WHERE id = %s", (review_id,)).fetchone()
            if exists is None:
                raise HTTPException(404, "找不到该审核记录")
            raise HTTPException(409, "这条记录已被处理，请查看最新状态。")
        decision = db.execute(
            """
            INSERT INTO review_decisions (review_id, reviewer, decision, reason)
            VALUES (%s, %s, %s, %s)
            RETURNING reviewer, reason, decided_at
            """,
            (review_id, payload.reviewer, payload.decision, payload.reason),
        ).fetchone()
    return {**updated, **decision}
