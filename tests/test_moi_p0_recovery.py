import datetime as dt
import pathlib
import sys
import unittest
from unittest.mock import Mock
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "scripts"))
from moi_production_recovery_gate import decision
from moi_historical_prefix_verify import verify_prefix
from moi_production_recovery_report import classify

NOW = dt.datetime(2026, 12, 21, 6, tzinfo=dt.timezone.utc)
def run(n, conclusion="failure", updated="2026-12-21T00:00:00Z", attempt=1):
    return {"id": n, "run_number": n, "conclusion": conclusion,
            "updated_at": updated, "run_attempt": attempt}
def jobs(writer, gate="success"):
    return [{"name":"cooldown","conclusion":gate},
            {"name":"paced-resume","conclusion":writer}]

class GateTests(unittest.TestCase):
    def test_legacy_86_gate_failures_do_not_hide_writer_failure(self):
        runs = [run(n) for n in range(105,18,-1)] + [run(18,"success")]
        get = lambda r: jobs("skipped","failure") if r["id"] >= 20 else (
            jobs("failure") if r["id"] == 19 else jobs("success"))
        ready, state, reason = decision(runs,get,NOW,106)
        self.assertFalse(ready)
        self.assertEqual(state,"review_required")
        self.assertIn("19",reason)
    def test_deliberate_holds_do_not_create_new_failure(self):
        ready, state, reason = decision([run(20,"success"),run(19)],lambda r: jobs("skipped") if r["id"] == 20 else jobs("failure"),NOW,21)
        self.assertFalse(ready)
        self.assertIn("19", reason)
    def test_success_after_cooldown(self):
        self.assertEqual(decision([run(18,"success")],lambda r:jobs("success"),NOW,19)[:2],(True,"ready"))
    def test_wait_two_hours(self):
        self.assertEqual(decision([run(18,"success","2026-12-21T05:00:00Z")],lambda r: jobs("success"),NOW,19)[:2],(False,"cooldown"))
    def test_missing_job_and_no_history_fail_closed(self):
        self.assertFalse(decision([run(18)],lambda r:[],NOW,19)[0])
        self.assertFalse(decision([],lambda r:[],NOW,19)[0])
    def test_rerun_requires_review(self):
        self.assertFalse(decision([run(18,"success",attempt=2)],lambda r:jobs("success"),NOW,19)[0])
    def test_cancelled_writer_stops(self):
        self.assertFalse(decision([run(18,"cancelled")],lambda r:jobs("cancelled"),NOW,19)[0])

class PrefixTests(unittest.TestCase):
    def test_bounded_windows_and_sum(self):
        count=Mock(side_effect=lambda base,key,low,high:high-low+1)
        self.assertEqual(verify_prefix(("s","key"),("p","key"),125,count_window=count,window=50),125)
        self.assertEqual(count.call_count,6)
        self.assertEqual(count.call_args_list[-1].args[-2:],(101,125))
    def test_gap_fails_even_when_total_would_match(self):
        count=Mock(side_effect=[50,49,50,51])
        with self.assertRaisesRegex(RuntimeError,"Unsafe prefix gap"):
            verify_prefix(("s","key"),("p","key"),100,count_window=count,window=50)
        self.assertEqual(count.call_count,2)
    def test_read_failure_stops(self):
        with self.assertRaises(RuntimeError):
            verify_prefix(("s","key"),("p","key"),100,count_window=Mock(side_effect=RuntimeError("HTTP 500")))

class ReportTests(unittest.TestCase):
    def test_partial_and_final_failure(self):
        self.assertIn("驗證失敗",classify({"phase":"verification_failed","new_transactions":4174}))
        self.assertIn("部分成功",classify({"phase":"transfer","new_transactions":20}))
        self.assertIn("安全停止",classify({}))
    def test_verified(self):
        self.assertIn("完整驗證成功",classify({"completed":True,"verified_prefix_count":127684,"verified_final_prefix_count":131858,"new_transactions":4174}))


class RunnerTests(unittest.TestCase):
    def setUp(self):
        import importlib.util
        import tempfile
        import types
        from unittest.mock import patch
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        stub = types.ModuleType("moi_stage_to_production_transfer")
        stub.STAGING, stub.PRODUCTION = "staging", "production"
        stub.api, stub.select, stub.get_all_details = Mock(), Mock(), Mock()
        self.stub = stub
        patcher = patch.dict(sys.modules, {"moi_stage_to_production_transfer": stub})
        patcher.start()
        self.addCleanup(patcher.stop)
        spec = importlib.util.spec_from_file_location("runner_under_test", pathlib.Path(__file__).resolve().parents[1] / "scripts/moi_production_historical_bounded.py")
        self.runner = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.runner)
        self.runner.REPORT = pathlib.Path(self.tmp.name) / "report.json"
        env = patch.dict("os.environ", {"MOI_STAGING_SUPABASE_SERVICE_ROLE_KEY":"fake-stage", "MOI_PRODUCTION_SUPABASE_SERVICE_ROLE_KEY":"fake-prod"})
        env.start()
        self.addCleanup(env.stop)

    def test_publication_enabled_blocks_before_any_write(self):
        self.stub.api.return_value = [{"enabled": True}]
        with self.assertRaisesRegex(RuntimeError,"Unsafe publication state"):
            self.runner.main()
        self.assertEqual(self.stub.api.call_count,1)
        self.assertNotIn("rpc",self.stub.api.call_args.args[2])

    def test_final_verification_failure_preserves_committed_counts(self):
        import json
        from unittest.mock import patch
        r=self.runner
        rows=[{"id": i, "county":"彰化縣","dataset_type":"sale"} for i in range(101,121)]
        def api(base,key,path,*args):
            if "publication_state" in path: return [{"enabled":False}]
            if "rpc/" in path: return {"status":"verified","masters":20,"details":0}
            return [{"id":100}]
        self.stub.api.side_effect=api
        self.stub.select.side_effect=[rows,[],[]]
        self.stub.get_all_details.return_value=[]
        with patch.object(r,"verify_prefix",side_effect=[100,RuntimeError("HTTP 500")]), patch.object(r.time,"sleep"):
            with self.assertRaisesRegex(RuntimeError,"HTTP 500"):
                r.main()
        status=json.loads(r.REPORT.read_text())
        self.assertEqual(status["new_transactions"],20)
        self.assertEqual(status["last_source_id"],120)
        self.assertEqual(status["phase"],"verification_failed")
        self.assertFalse(status["completed"])
        self.assertEqual(sum("rpc/" in x.args[2] for x in self.stub.api.call_args_list),1)

if __name__ == "__main__":
    unittest.main()
