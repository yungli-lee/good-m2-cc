#!/usr/bin/env python3
"""Production-only Changhua current-release writer; never publishes stale feeds."""
import argparse, calendar, datetime as dt, hashlib, json, os, pathlib, re, sys, urllib.error, urllib.parse, urllib.request, zipfile
from zoneinfo import ZoneInfo
from moi_national_import import parse_archive

ROOT = "https://rlbuadkmylulieoryzal.supabase.co"
PUBLIC = "https://good.m2.cc"
OFFICIAL = "https://plvr.land.moi.gov.tw"
FILES = {"n_lvr_land_a.csv", "n_lvr_land_b.csv"}
USAGE_AREA = {"n_lvr_land_a.csv":{"land","building","parking"},"n_lvr_land_b.csv":{"land","parking"}}
MAX_ZIP = 12 * 1024 * 1024


class AuditError(Exception):
    pass


def request(url, *, key=None, data=None, binary=False, headers=None):
    h = {"User-Agent":"Changhua release headless verifier"}
    if headers: h.update(headers)
    if key:
        h["apikey"] = key
        if key.startswith("eyJ"): h["Authorization"] = "Bearer "+key
    if data is not None:
        h["Content-Type"] = "application/json"
        data = json.dumps(data,ensure_ascii=False,separators=(",",":")).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(url,data=data,headers=h),timeout=60) as r:
            if binary:
                if urllib.parse.urlsplit(r.geturl()).hostname != urllib.parse.urlsplit(url).hostname:
                    raise AuditError("source_host_changed")
                content = r.read(MAX_ZIP+1)
                if len(content)>MAX_ZIP: raise AuditError("archive_size_exceeded")
                return content
            content = r.read(4*1024*1024)
            return json.loads(content) if content else None
    except urllib.error.HTTPError as exc:
        # Never emit backend messages, raw records, configured headers or credentials.
        raise AuditError(f"http_{exc.code}") from None
    except (OSError,ValueError,TimeoutError):
        raise AuditError("network_or_invalid_response") from None


def month_day(day,offset,d):
    mon=(day.year*12+day.month-1)+offset
    y,m=mon//12,mon%12+1
    return dt.date(y,m,d if d else calendar.monthrange(y,m)[1])


def expected_windows(period):
    if period.day==1:
        return tuple(month_day(period,off,d) for off in (-1,-2) for d in (11,20))
    if period.day==11:
        return tuple(month_day(period,off,d) for off in (-1,-2) for d in (21,0))
    if period.day==21:
        return tuple(month_day(period,off,d) for off in (0,-1) for d in (1,10))
    raise AuditError("not_a_release_day")


def windows_from_archive(path):
    with zipfile.ZipFile(path) as z:
        info=z.getinfo("build_time.xml")
        if info.file_size>20000 or sum(x.file_size for x in z.infolist())>120*1024*1024:
            raise AuditError("invalid_archive_size")
        s=z.read(info).decode("utf-8-sig")
    pat=r"(\d{2,3})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日"
    # File metadata lists sales, rentals, presales in that order.
    dates=[dt.date(int(y)+1911,int(m),int(d)) for y,m,d in re.findall(pat,s)]
    if len(dates)!=6: raise AuditError("unrecognized_release_windows")
    return tuple(dates[:2]+dates[4:])


def release_input(period, path):
    official=windows_from_archive(path)
    if official!=expected_windows(period):
        raise AuditError("official_file_not_requested_period")
    groups,issues,inventory=parse_archive(path,FILES)
    if any(not x.get("resolved") for x in issues):
        raise AuditError("unresolved_official_parse_issues")
    if {name for name,_ in groups}!=FILES or len(groups)!=2: raise AuditError("missing_dataset_csv")
    for a in inventory:
        if a["valid_masters"]!=a["source_masters"] or not a["valid_masters"]:
            raise AuditError("official_inventory_does_not_reconcile")
        if set(a["detail_types_available"])!=USAGE_AREA[a["file"]]:
            raise AuditError("missing_official_detail_files")
    items=[x for _,data in groups for x in data]
    if len(items)>800 or any(not x["details"] for x in items):
        raise AuditError("unsupported_source_inventory")
    return items,inventory


def samples(key,items):
    passed={}
    for kind in ("sale","presale"):
        candidates=[x for x in items if x["master"]["dataset_type"]==kind and
                    x["master"]["target_category"]=="house_land" and x["master"]["amount_ntd"]]
        if not candidates: raise AuditError("public_sample_no_candidate")
        for x in candidates[:3]:
            m=x["master"]
            rows=request(ROOT+"/rest/v1/moi_real_price_transactions?"+urllib.parse.urlencode(
                {"select":"id","source_record_key":"eq."+m["source_key"],"limit":1}),key=key)
            if len(rows)!=1: continue
            q={"county":"彰化縣","district":m["district"],"target":"house_land","dataset":kind,
               "from":m["transaction_date"],"to":m["transaction_date"],
               "min_price":m["amount_ntd"],"max_price":m["amount_ntd"]}
            j=request(PUBLIC+"/api/public/real-price?"+urllib.parse.urlencode(q))
            if any(str(a.get("id"))==str(rows[0]["id"]) and len(a.get("details",[]))==len(x["details"])
                   for a in j.get("data",[])):
                passed[kind]=True
                break
        if not passed.get(kind): raise AuditError("public_sample_did_not_reconcile")
    return passed


def run():
    ap=argparse.ArgumentParser()
    ap.add_argument("--write",action="store_true")
    ap.add_argument("--source-only",action="store_true")
    ap.add_argument("--period",default="")
    ap.add_argument("--local-zip",type=pathlib.Path)
    ap.add_argument("--directory",type=pathlib.Path,default=pathlib.Path("moi-release-artifact"))
    args=ap.parse_args()
    now=dt.datetime.now(ZoneInfo("Asia/Taipei")).date()
    raw=args.period or now.isoformat()
    if not re.fullmatch(r"\d{4}-\d\d-\d\d",raw): raise AuditError("invalid_period")
    period=dt.date.fromisoformat(raw)
    if period>now or (args.write and args.local_zip): raise AuditError("invalid_period_or_local_write")
    expected_windows(period)
    args.directory.mkdir(parents=True,exist_ok=True)
    report={"period":raw,"environment":"production","stage":"source","status":"started"}
    key=os.environ.get("MOI_PRODUCTION_KEY","").strip()
    job=os.environ.get("GITHUB_RUN_ID","0")+":"+os.environ.get("GITHUB_RUN_ATTEMPT","1")
    if not re.fullmatch(r"[0-9]{1,20}:[0-9]{1,8}",job): raise AuditError("invalid_job_identity")
    archive_sha=None
    def save():
        (args.directory/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    def log(status):
        request(ROOT+"/rest/v1/moi_production_release_attempts",key=key,
                data={"period":raw,"archive_sha256":archive_sha,"job_id":job,"status":status,"summary":report},
                headers={"Prefer":"return=minimal"})
    try:
        # Start with the current feed. A manual date may use the official dated
        # archive, but publication metadata must match before any database work.
        zip_path=args.directory/"official.zip"
        if args.local_zip:
            bs=args.local_zip.read_bytes()
        else:
            bs=request(OFFICIAL+"/Download?type=zip&fileName=lvr_landcsv.zip",binary=True)
        zip_path.write_bytes(bs)
        if args.period and period<now and not args.local_zip and windows_from_archive(zip_path)!=expected_windows(period):
            bs=request(OFFICIAL+"/DownloadHistory?type=history&fileName="+period.strftime("%Y%m%d"),binary=True)
            zip_path.write_bytes(bs)
        archive_sha=hashlib.sha256(bs).hexdigest()
        report["sha256"]=archive_sha
        items,inventory=release_input(period,zip_path)
        report["inventory"]=inventory
        if args.source_only:
            report["status"]="source_verified"; return
        report["stage"]="connection"
        if not key: raise AuditError("production_secret_missing")
        payload={"p_period":raw,"p_archive_sha":archive_sha,"p_job_id":job,"p_items":items,"p_write":False}
        url=ROOT+"/rest/v1/rpc/moi_production_current_release"
        report["stage"]="dry_run"
        report["dry_run"]=request(url,key=key,data=payload)
        if report["dry_run"]["conflicts"]:
            raise AuditError("official_same_key_conflict_no_write")
        if not args.write:
            report["status"]="dry_run_verified"; return
        payload["p_write"]=True
        report["stage"]="append"
        report["append"]=request(url,key=key,data=payload)
        if report["append"]["conflicts"]:raise AuditError("concurrent_official_conflict")
        payload["p_write"]=False
        report["stage"]="readback"
        report["readback"]=request(url,key=key,data=payload)
        readback=report["readback"]
        if readback["missing_before"] or readback["conflicts"] or readback["matched"]!=len(items):
            raise AuditError("database_readback_not_complete")
        report["stage"]="public"
        report["public_samples"]=samples(key,items)
        report["status"]="verified"
        log("verified")
    except Exception as exc:
        report["status"]="failed"
        report["reason"]=str(exc) if isinstance(exc,AuditError) else type(exc).__name__
        if key and args.write:
            try: log("failed")
            except Exception: report["backend_failure_log"]="unavailable"
        raise AuditError(report["reason"]) from None
    finally:
        save()
        print(json.dumps(report,ensure_ascii=False))


if __name__=="__main__":
    try: run()
    except AuditError as e:
        print(str(e),file=sys.stderr)
        sys.exit(1)
