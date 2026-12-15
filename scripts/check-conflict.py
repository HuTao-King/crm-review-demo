"""Exercise two simultaneous submissions against a pending simulated record."""
from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
import json
from threading import Barrier
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def load_json(url):
    with urlopen(url, timeout=10) as response:
        return json.load(response)


def check(base_url, record_id):
    resource = f"{base_url.rstrip('/')}/reviews/{record_id}"
    record = next(row for row in load_json(resource + "/participations")["items"] if row["id"] == record_id)
    if record["status"] != "pending":
        raise SystemExit("请选择一条待审核的模拟记录。")
    barrier = Barrier(2)

    def submit(reviewer, decision, reason):
        payload = dict(version=record["version"], reviewer=reviewer, decision=decision, reason=reason)
        request = Request(resource + "/decisions", data=json.dumps(payload).encode(),
                          headers={"Content-Type": "application/json"})
        barrier.wait(timeout=5)
        try:
            with urlopen(request, timeout=10) as response:
                return response.status, json.load(response)
        except HTTPError as error:
            with error:
                return error.code, json.load(error)

    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(submit, "审核员 A", "approved", "")
        second = pool.submit(submit, "审核员 B", "rejected", "模拟复核")
        results = sorted([first.result(), second.result()], key=lambda result: result[0])
    if [status for status, _ in results] != [200, 409]:
        raise AssertionError(results)

    saved = next(row for row in load_json(resource + "/participations")["items"] if row["id"] == record_id)
    winner = results[0][1]
    if saved["version"] != record["version"] + 1 or any(saved[key] != winner[key] for key in ("status", "reviewer")):
        raise AssertionError("保存状态与胜出的请求不一致。")
    print("PASS: HTTP 200 + 409；只保存了一笔审核。")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("record_id", type=int, help="一条待审核的模拟记录编号")
    parser.add_argument("--api", default="http://127.0.0.1:13868/api")
    args = parser.parse_args()
    check(args.api, args.record_id)
