"""화면(src/core.js)과 도구(calendar_tool.py)가 같은 날짜를 내는지 무작위로 견준다. node가 있어야 한다.
쓰는 법: python3 tests/parity.py [씨앗] [개수]"""
import importlib.util,json,random,subprocess,sys,datetime as dt,pathlib
R=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("cal",R/"skills/hanjang-calendar/scripts/calendar_tool.py");cal=importlib.util.module_from_spec(spec);sys.dont_write_bytecode=True;spec.loader.exec_module(cal)
rnd=random.Random(int(sys.argv[1]) if len(sys.argv)>1 else 7);N=int(sys.argv[2]) if len(sys.argv)>2 else 600
def rd(a='2024-01-01',span=1500):return (dt.date.fromisoformat(a)+dt.timedelta(days=rnd.randrange(span))).isoformat()
NAMES=['지수','민호','서연','하준','엄마']
items=[]
for i in range(N):
    if rnd.random()<.6:
        d=rd() if rnd.random()<.7 else rnd.choice(['2027-01-31','2026-12-31','2028-02-29','2027-01-30','2026-12-29','2027-03-31','2024-02-29'])
        rep=rnd.choice(cal.MEET_REPEATS);it={"id":f"m{i}","kind":"meet","title":"가","date":d,"repeat":rep,"time":rnd.choice([None,"09:00","19:30"])}
        if rnd.random()<.4:it["until"]=(dt.date.fromisoformat(d)+dt.timedelta(days=rnd.randrange(0,500))).isoformat()
        base=dt.date.fromisoformat(d)
        if rep!='none':
            # 실제 되풀이 날에서 쉬기·옮기기를 고른다 + 엉뚱한 날도 섞는다
            real=[]
            y,m=base.year,base.month
            for k in range(14):
                real+= [x.isoformat() for x in cal.rule_day({**it},y,m)]
                y,m=(y+1,1) if m==12 else (y,m+1)
            if real and rnd.random()<.6:it["skips"]=rnd.sample(real,min(len(real),rnd.randrange(1,4)))+([rd()] if rnd.random()<.3 else [])
            if real and rnd.random()<.6:it["moves"]={o:{"date":(dt.date.fromisoformat(o)+dt.timedelta(days=rnd.randrange(-40,40))).isoformat(),"time":rnd.choice([None,"21:00"])} for o in rnd.sample(real,min(len(real),rnd.randrange(1,4)))+([rd()] if rnd.random()<.3 else [])}
        elif rnd.random()<.3:it["moves"]={d:{"date":rd(d,60)}}
        if rnd.random()<.6:
            it["with"]=rnd.sample(NAMES,rnd.randrange(1,4))
            if rnd.random()<.3:it["went"]={x:rnd.random()<.5 for x in (it.get('skips') or [])[:1]+[d]}
            if rnd.random()<.3:it["came"]={d:rnd.sample(NAMES,2)}
    else:
        d=rd() if rnd.random()<.6 else rnd.choice(['2027-01-31','2026-12-31','2028-02-29','2027-01-30','2026-12-29','2024-02-29'])
        it={"id":f"s{i}","kind":"sub","title":"나","amount":1000,"date":d,"repeat":rnd.choice(["monthly","yearly"])}
        if rnd.random()<.3:it["cancelled"]=rd(d,700)
        if rnd.random()<.3:it["trialEnds"]=rd(d,40)
    items.append(cal.tidy(it))
months=[(rnd.randrange(2024,2030),rnd.randrange(1,13)) for _ in range(40)]+[(2028,2),(2027,2),(2026,12),(2027,1)]
py={}
for it in items:
    for y,m in months:
        py[f"{it['id']}|{y}-{m:02d}"]=[[d,t] for d,t in cal.in_month(it,y,m)]
today=dt.date(2027,6,15)
pp={n:[p['last'],p['next'],p['usual'],p['overdue']] for n,p in cal.people({"items":items},today).items()}
js=subprocess.run(['node','-e','''
const C=require(process.argv[1]);const inp=JSON.parse(require("fs").readFileSync(0,"utf8"));const out={};
const items=inp.items.map(C.tidy);
for(const it of items)for(const [y,m] of inp.months){const ym=y+"-"+String(m).padStart(2,"0");out[it.id+"|"+ym]=C.month({items:[it]},ym).filter(o=>o.kind!=="trial").map(o=>[o.date,o.time])}
const pp={};C.people({items,people:{}},"2027-06-15").forEach(p=>pp[p.name]=[p.last,p.next,p.usual,p.overdue]);
console.log(JSON.stringify({out,pp}))''',str(R/'src/core.js')],input=json.dumps({"items":items,"months":months}),capture_output=True,text=True)
if js.returncode:print(js.stderr[:2000]);sys.exit(1)
J=json.loads(js.stdout);bad=[k for k in py if py[k]!=J['out'][k]]
print('견준 것',len(py),'다른 것',len(bad))
for k in bad[:6]:
    it=[x for x in items if x['id']==k.split('|')[0]][0];print(k,json.dumps({a:it[a] for a in('date','repeat','until','skips','moves','cancelled') if a in it},ensure_ascii=False)[:300],'\n  py',py[k],'\n  js',J['out'][k])
print('사람',pp==J['pp'], '' if pp==J['pp'] else (pp,J['pp']))
sys.exit(1 if bad or pp!=J['pp'] else 0)
