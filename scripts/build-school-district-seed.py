"""Build repeatable insert-only SQL batches from the reviewed-format JSON export."""
import json
from pathlib import Path
import sys
rows=json.loads(Path(sys.argv[1]).read_text())
out=Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
columns=list(rows[0])
for batch in range(0,len(rows),100):
    data=json.dumps(rows[batch:batch+100],ensure_ascii=False,separators=(',',':'))
    assert '$school_seed$' not in data
    sql=f"insert into public.school_district_rules ({','.join(columns)})\nselect {','.join(columns)} from jsonb_populate_recordset(null::public.school_district_rules, $school_seed${data}$school_seed$::jsonb)\non conflict (source_key) do nothing;\n"
    (out/f"batch-{batch//100+1:02}.sql").write_text(sql)
