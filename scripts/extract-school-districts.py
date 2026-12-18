"""Extract official Changhua PDF tables into reviewable district clauses. Never infer a confirmed match."""
import argparse
import json
import re
import unicodedata
from pathlib import Path
import pdfplumber

TOWNS = "彰化市 員林市 鹿港鎮 和美鎮 溪湖鎮 田中鎮 北斗鎮 二林鎮 線西鄉 伸港鄉 福興鄉 秀水鄉 花壇鄉 芬園鄉 大村鄉 埔鹽鄉 埔心鄉 永靖鄉 社頭鄉 二水鄉 田尾鄉 埤頭鄉 芳苑鄉 大城鄉 竹塘鄉 溪州鄉".split()
TOWN = "|".join(TOWNS)
OVERRIDES = {"花壇":"花壇鄉","和美":"和美鎮","田中":"田中鎮","線西國中":"線西鄉"}

def compact(s):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s or ""))

def school_name(s, level):
    s = compact(s)
    if level == "junior" and s == "和美高中": return "和美高中(國中部)"
    return s + "國小" if level == "elementary" and not any(x in s for x in ("國小","國中小","分校")) else s

def split_clauses(s):
    # Preserve punctuation inside parentheses, including shared-school lists.
    out, depth, start = [], 0, 0
    for i,c in enumerate(s):
        if c == "(": depth += 1
        elif c == ")": depth = max(0, depth-1)
        elif c in "、;；\n" and depth == 0:
            if s[start:i].strip(): out.append(s[start:i].strip())
            start = i+1
    if s[start:].strip(): out.append(s[start:].strip())
    return out

def names(s, level):
    return list(dict.fromkeys(school_name(x,level) for x in re.split(r"[、及]", s) if x.strip()))

def geo(clause, town):
    # Prefix applies only to this clause unless a colon explicitly opened a township block.
    match = re.match(rf"^({TOWN})(?:[:：])?", clause)
    if match: town = match.group(1)
    remaining = clause[match.end():] if match else clause
    vm = re.match(r"^([^()、,，:：]{1,15}?[里村])", remaining)
    village = vm.group(1) if vm else None
    condition = remaining[vm.end():] if vm else remaining
    condition = condition.strip("()")
    numbers = []
    mode = "complex"
    if (village or match) and condition in ("","全部"): mode = "all"
    elif village and re.fullmatch(r"(?:不含)?[0-9~～、,，]+鄰",condition):
        mode = "exclude" if condition.startswith("不含") else "include"
        for part in re.split("[、,，]",condition.removeprefix("不含").removesuffix("鄰")):
            ends = re.split("[~～]",part)
            if len(ends)==1: numbers.append(int(ends[0]))
            elif len(ends)==2 and int(ends[0])<=int(ends[1])<=200: numbers.extend(range(int(ends[0]),int(ends[1])+1))
            else: mode="complex"; numbers=[]; break
    return town, village, mode, sorted(set(numbers)), condition

def extract(path, level, date):
    rows, rules, town = [], [], None
    with pdfplumber.open(path) as pdf:
        for p,page in enumerate(pdf.pages,1):
            for n,(raw_town, raw_school, raw) in enumerate(page.extract_tables()[0][2:],1):
                if not raw_school or not raw: raise ValueError((p,n,raw_school,raw))
                town = compact(raw_town) or OVERRIDES.get(compact(raw_school),town)
                assert town in TOWNS, (p,n,town)
                school=school_name(raw_school,level)
                # Remove PDF visual wrapping; insert a delimiter only before explicit township blocks.
                scope=compact(raw)
                scope=re.sub(rf"(?<=\))(?=({TOWN})[:：]?)","、",scope)
                segments = re.split(r"以下共同學區[,，]自由就讀",scope)
                row_key=f"{level}-{date}-{p:02}-{n:02}"
                rows.append(row_key)
                for si,segment in enumerate(segments):
                    group=[school]
                    if si:
                        if ":" not in segment:
                            # NFKC converts full-width colon to ASCII.
                            clauses=[segment]
                        else:
                            schools,segment=segment.split(":",1)
                            group=list(dict.fromkeys([school]+names(schools,level)))
                            clauses=split_clauses(segment)
                    else: clauses=split_clauses(segment)
                    block_town=town
                    for ci,clause in enumerate(clauses):
                        if not clause: continue
                        explicit=re.match(rf"^({TOWN}):",clause)
                        if explicit: block_town=explicit.group(1)
                        t,v,mode,nums,condition=geo(clause,block_town)
                        schools=group.copy()
                        kind="shared" if si and len(group)>1 else "basic"
                        shared=re.search(r"自由就讀(.+?)(?:\)|$)",clause)
                        if shared:
                            schools=list(dict.fromkeys(schools+names(shared.group(1),level)))
                            kind="mixed" if "惟" in clause else "shared"
                            mode="complex"
                            if kind=="shared":
                                # Only parse the geographic portion; retain the whole clause separately.
                                geographical=re.split(r"[,，]?屬共同學區",clause,1)[0].rstrip(",，(")
                                if geographical != clause:
                                    if geographical.count("(")>geographical.count(")"): geographical+=")"
                                    t,v,mode,nums,_=geo(geographical,block_town)
                        if "自由學區" in clause and not v:
                            t=None; kind="free"; mode="complex"
                        rules.append(dict(source_key=f"{row_key}-{si:02}-{ci:02}",source_row_key=row_key,level=level,town=t,village=v,neighbor_mode=mode,neighbor_numbers=nums,address_condition=condition,rule_kind=kind,school_names=schools,source_school=school,source_page=p,source_date=date,source_document=Path(path).name,source_text=raw,source_clause=clause,review_status="pending",active=True))
    return rows,rules

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("elementary"); parser.add_argument("junior"); parser.add_argument("--output",default="data/school-districts/changhua-official.json")
    args=parser.parse_args()
    a,x=extract(args.elementary,"elementary","2026-05-08")
    b,y=extract(args.junior,"junior","2025-01-17")
    assert len(a)==175 and len(b)==43
    all_rules=x+y
    assert len({r["source_key"] for r in all_rules})==len(all_rules)
    assert {r["source_row_key"] for r in all_rules}==set(a+b)
    Path(args.output).write_text(json.dumps(all_rules,ensure_ascii=False,indent=2)+"\n")
    print(len(a),len(b),len(x),len(y),len(all_rules))
