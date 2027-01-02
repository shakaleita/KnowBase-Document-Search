import React, {useEffect, useState} from 'react';

const CONFIG = {
  "title": "Knowledge search results",
  "description": "Query the live full-text index, including new edits and deleted documents.",
  "endpoint": "/api/search",
  "auto": false,
  "fields": [
    [
      "q",
      "Search terms",
      "search"
    ]
  ],
  "action": {
    "title": "Update an indexed document",
    "endpoint": "/api/items/{document_id}",
    "method": "PUT",
    "fields": [
      [
        "document_id",
        "Document ID",
        "number"
      ],
      [
        "title",
        "Title",
        "text"
      ],
      [
        "body",
        "Document body",
        "textarea"
      ],
      [
        "source",
        "Source",
        "text"
      ],
      [
        "category",
        "Category",
        "text"
      ]
    ],
    "body": [
      "title",
      "body",
      "source",
      "category"
    ]
  }
};
const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

function describe(key) {
  return key.replaceAll('_',' ').replace(/\b\w/g, c => c.toUpperCase());
}
function createPath(pattern, fields, allowedQuery) {
  const path = pattern.replace(/\{(\w+)\}/g, (_, key) => {
    if (!String(fields[key] ?? '').trim()) throw new Error(`Please provide ${describe(key)}`);
    return encodeURIComponent(fields[key]);
  });
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (allowedQuery.includes(key) && String(value ?? '').trim()) params.set(key, String(value));
  }
  return path + (params.size ? `?${params}` : '');
}
function Value({value}) {
  if (value === null) return '—';
  if (Array.isArray(value)) return value.length ? <ul className="insight-list">{value.map((item,i)=><li key={i}><Value value={item}/></li>)}</ul> : '—';
  if (typeof value === 'object') return Object.entries(value).map(([key,item],i)=><React.Fragment key={key}>{i ? ' · ' : ''}{describe(key)}: <Value value={item}/></React.Fragment>);
  return String(value);
}
function DataCard({item}) {
  const pairs = Object.entries(item).filter(([key])=>key !== 'body').slice(0, 9);
  return <article className="insight-card"><dl>
    {pairs.map(([key,value])=><React.Fragment key={key}><dt>{describe(key)}</dt><dd><Value value={value}/></dd></React.Fragment>)}
  </dl></article>;
}
function Result({data}) {
  if (data === null) return null;
  if (Array.isArray(data)) return <div className="insight-results">{data.length ? data.slice(0,30).map((item,i)=><DataCard key={item.id??i} item={item}/>) : <p className="insight-empty">No matching records yet.</p>}</div>;
  return <div className="insight-results"><DataCard item={data}/></div>;
}
function FieldSet({fields, values, update}) {
  return fields.map(([key,label,type])=><label key={key} className="insight-field">{label}
    {type==='textarea' ? <textarea rows="3" value={values[key]||''} onChange={e=>update(key,e.target.value)} /> :
     <input type={type} value={values[key]??''} onChange={e=>update(key,e.target.value)} />}
  </label>);
}
export default function ProjectExtras({request,refresh}) {
  const [filters,setFilters]=useState({});
  const [actionFields,setActionFields]=useState({});
  const [data,setData]=useState(null);
  const [result,setResult]=useState(null);
  const [status,setStatus]=useState('');
  const [loading,setLoading]=useState(false);
  const update=(setter)=>(key,value)=>setter(previous=>({...previous,[key]:value}));
  async function load(e){
    e?.preventDefault(); setLoading(true);setStatus('');
    try {
      const path=createPath(CONFIG.endpoint,filters,CONFIG.fields.map(([key])=>key));
      setData(await request(path));
    } catch(err) {setStatus(`Unable to load: ${err.message}`);} finally {setLoading(false);}
  }
  async function perform(e) {
    e.preventDefault(); setLoading(true);setStatus('');
    try {
      const action=CONFIG.action;
      const body=Object.fromEntries((action.body||[]).map(key=>[key,actionFields[key]]));
      const url=createPath(action.endpoint,actionFields,action.method==='GET'?action.fields.map(([key])=>key):[]);
      const options=action.method==='GET'?{}:{method:action.method,...(action.body.length?{body:JSON.stringify(body)}:{})};
      const response=await request(url,options);
      setResult(response || {status:'Completed'});setStatus('Operation completed.');
      await refresh();
      if (CONFIG.auto) await load();
    } catch(err) {setStatus(`Action failed: ${err.message}`);} finally {setLoading(false);}
  }
  useEffect(()=>{if(CONFIG.auto){load();}},[]);
  return <><section className="panel enhancements" id="insights" aria-label="Advanced project tools">
    <div className="panelhead"><div><span className="eyebrow">ADVANCED TOOLS / VERSION 0.3</span><h2>{CONFIG.title}</h2><p className="insight-description">{CONFIG.description}</p></div><span className="chip">Live API</span></div>
    <form className="insight-form" onSubmit={load}>
      <div className="insight-inputs"><FieldSet fields={CONFIG.fields} values={filters} update={update(setFilters)}/></div>
      <button className="secondary" type="submit" disabled={loading}>{loading?'Loading…':'View report'}</button>
      {CONFIG.export&&<a className="insight-export" href={API+CONFIG.export} download>Download CSV</a>}
    </form>
    <Result data={data}/>
    {CONFIG.action&&<div className="insight-action"><h3>{CONFIG.action.title}</h3><form onSubmit={perform} className="insight-form"><div className="insight-inputs"><FieldSet fields={CONFIG.action.fields} values={actionFields} update={update(setActionFields)}/></div><button className="secondary" disabled={loading} type="submit">{loading?'Working…':'Run action'}</button></form><Result data={result}/></div>}
    {status&&<p role="status" className="insight-status">{status}</p>}
  </section><ReviewedWorkflow request={request} refresh={refresh}/></>;
}
function ReviewedWorkflow({request,refresh}){
 const [id,setId]=useState(''),[revision,setRevision]=useState(''),[history,setHistory]=useState([]),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 async function load(){setBusy(true);setHistory([]);setPreview(null);setRevision('');try{if(!Number.isSafeInteger(Number(id))||Number(id)<1)throw Error('Enter a valid document ID');setHistory(await request('/api/documents/'+Number(id)+'/history'));setStatus('Choose a stored revision.');}catch(e){setStatus(e.message)}finally{setBusy(false)}}
 async function inspect(){setBusy(true);setPreview(null);try{const r=await request('/api/documents/'+Number(id)+'/restore-preview/'+Number(revision));setPreview(r);setStatus('No changes committed.');}catch(e){setStatus(e.message)}finally{setBusy(false)}}
 async function commit(){if(!preview)return;setBusy(true);try{await request('/api/documents/'+Number(id)+'/restore/'+Number(revision)+'?expected_sha256='+encodeURIComponent(preview.current_sha256),{method:'POST'});setStatus('Revision restored. Previous content preserved in history.');setHistory([]);setRevision('');await refresh();}catch(e){setStatus('Restore not confirmed: '+e.message)}finally{setPreview(null);setBusy(false)}}
 return <section className="panel"><span className="eyebrow">DOCUMENT RECOVERY / REVIEW</span><h2>Review a revision before restoring</h2><label>Document ID<input type="number" min="1" disabled={busy} value={id} onChange={e=>{setId(e.target.value);setHistory([]);setRevision('');setPreview(null)}}/></label><button disabled={busy} onClick={load}>Load revision history</button><label>Revision<select value={revision} disabled={busy||!history.length} onChange={e=>{setRevision(e.target.value);setPreview(null)}}><option value="">Select revision</option>{history.map(x=><option key={x.id} value={x.id}>#{x.id} · {x.title} · {x.changed_at}</option>)}</select></label><button disabled={busy||!revision} onClick={inspect}>Preview restore</button>{preview&&<div className="insight-action"><p>Changed fields: {preview.changed_fields.join(', ')||'None'}</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:400,overflow:'auto'}}>{preview.diff||'No body differences'}</pre>{preview.truncated&&<p>Diff truncated; inspect full revision before applying.</p>}<button disabled={busy||preview.truncated} onClick={commit}>Restore reviewed revision</button></div>}<p role="status">{status}</p></section>
}
