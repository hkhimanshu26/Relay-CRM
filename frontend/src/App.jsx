import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Activity, AlertCircle, ArrowDownToLine, Bell, Check, ChevronDown, CircleHelp, Clock3, Command, LayoutDashboard, ListTodo, Moon, MoreHorizontal, Plus, Search, Settings, Sun, Users, X, Menu, MessageSquare, CalendarDays, ArrowUpRight, GripVertical, Send, Trash2, Pencil, Kanban, TrendingUp, BarChart3, Download, RefreshCw } from 'lucide-react'

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const STATUSES = ['Pending', 'In Progress', 'Completed']
const priorities = ['Low', 'Medium', 'High']
const initials = name => (name || '?').split(' ').map(x => x[0]).slice(0,2).join('').toUpperCase()
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined, { month:'short', day:'numeric' }) : 'No due date'
const timeLabel = value => value ? new Date(value).toLocaleString(undefined, { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }) : ''

function downloadCsvFile(filename, headers, rows) {
  const escapeCell = value => '"' + String(value ?? '').replace(/"/g, '""') + '"'
  const csv = [headers, ...rows].map(row => row.map(escapeCell).join(',')).join('\r\n')
  const blob = new Blob(['\ufeff', csv], { type:'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function App() {
  const [customers, setCustomers] = useState([])
  const [requests, setRequests] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [page, setPage] = useState('Dashboard')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [toast, setToast] = useState('')
  const [dark, setDark] = useState(() => (localStorage.getItem('intenext-crm-theme') || localStorage.getItem('pragati-theme')) === 'dark')
  const [workspaceName, setWorkspaceName] = useState(() => localStorage.getItem('intenext-crm-workspace') || (localStorage.getItem('pragati-workspace') === 'Pragati' ? 'Intenext CRM' : localStorage.getItem('pragati-workspace')) || 'Intenext CRM')
  const [workspaceDraft, setWorkspaceDraft] = useState(() => localStorage.getItem('intenext-crm-workspace') || 'Intenext CRM')
  const [profileName, setProfileName] = useState(() => localStorage.getItem('intenext-crm-profile') || localStorage.getItem('pragati-profile') || 'Himanshu Kumar')
  const [profileDraft, setProfileDraft] = useState(() => localStorage.getItem('intenext-crm-profile') || 'Himanshu Kumar')
  const [modal, setModal] = useState(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [readAlerts, setReadAlerts] = useState(() => { try { return JSON.parse(localStorage.getItem('intenext-crm-read-alerts') || localStorage.getItem('pragati-read-alerts') || '[]') } catch { return [] } })
  const [busy, setBusy] = useState(false)
  const searchRef = useRef(null)

  useEffect(() => { localStorage.setItem('intenext-crm-theme', dark ? 'dark' : 'light') }, [dark])
  const notify = msg => { setToast(msg); window.clearTimeout(notify.timer); notify.timer = window.setTimeout(() => setToast(''), 3000) }
  const api = useCallback(async (path, options={}) => {
    const res = await fetch(`${API}${path}`, { ...options, cache:'no-store', headers:{'Content-Type':'application/json', ...(options.headers||{})} })
    const data = res.headers.get('content-type')?.includes('application/json') ? await res.json() : await res.text()
    if (!res.ok) throw new Error(data?.error || 'Something went wrong')
    return data
  }, [])
  const refresh = useCallback(async () => {
    setBusy(true)
    try {
      const results = await Promise.allSettled([
        api('/customers'),
        api('/requests'),
        api('/dashboard')
      ])
      const [customersResult, requestsResult, dashboardResult] = results
      const errors = []

      if (customersResult.status === 'fulfilled') {
        setCustomers(Array.isArray(customersResult.value) ? customersResult.value : [])
      } else {
        errors.push('Customers: ' + customersResult.reason.message)
      }

      if (requestsResult.status === 'fulfilled') {
        const nextRequests = Array.isArray(requestsResult.value) ? requestsResult.value : []
        setRequests(nextRequests)
        setSelected(current => current ? nextRequests.find(r => r.id === current.id) || null : null)
      } else {
        errors.push('Requests: ' + requestsResult.reason.message)
      }

      if (dashboardResult.status === 'fulfilled') {
        setDashboard(dashboardResult.value)
      } else {
        errors.push('Dashboard: ' + dashboardResult.reason.message)
      }

      if (errors.length) notify(errors.join(' | '))
    } finally {
      setBusy(false)
    }
  }, [api])
  useEffect(() => {
    if (page !== 'Dashboard') return
    refresh()
    const interval = window.setInterval(refresh, 15000)
    return () => window.clearInterval(interval)
  }, [page, refresh])
  useEffect(() => {
    const onKey = e => {
      if (e.key === '/' && !['INPUT','TEXTAREA'].includes(document.activeElement.tagName)) { e.preventDefault(); searchRef.current?.focus() }
      if (e.key === 'Escape') { setSelected(null); setModal(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const filteredRequests = useMemo(() => requests.filter(r => `${r.title} ${r.customer_name} ${r.description}`.toLowerCase().includes(search.toLowerCase())), [requests, search])
  const filteredCustomers = useMemo(() => customers.filter(c => `${c.name} ${c.email} ${c.organisation}`.toLowerCase().includes(search.toLowerCase())), [customers, search])

  async function saveRequest(data, id) {
    try {
      await api(id ? `/requests/${id}` : '/requests', { method:id?'PUT':'POST', body:JSON.stringify(data) })
      notify(id ? 'Request updated' : 'Request created'); setModal(null); await refresh()
      if (id) setSelected(requests.find(r=>r.id===id) || null)
    } catch(e) { notify(e.message) }
  }
  async function updateRequest(id, data) {
    try { await api(`/requests/${id}`, {method:'PUT', body:JSON.stringify(data)}); await refresh(); notify('Request updated') }
    catch(e) { notify(e.message) }
  }
  async function addNote(id, message) {
    try { await api(`/requests/${id}/activity`, {method:'POST', body:JSON.stringify({message})}); await refresh(); notify('Note added') }
    catch(e) { notify(e.message) }
  }
  async function saveCustomer(data, id) {
    try { await api(id?`/customers/${id}`:'/customers', {method:id?'PUT':'POST', body:JSON.stringify(data)}); setModal(null); await refresh(); notify(id?'Customer updated':'Customer added') }
    catch(e) { notify(e.message) }
  }
  async function deleteRequest(id) {
    if (!confirm('Delete this service request?')) return
    try { await api(`/requests/${id}`, {method:'DELETE'}); setSelected(null); await refresh(); notify('Request deleted') } catch(e) { notify(e.message) }
  }
  async function deleteCustomer(id) {
    if (!confirm('Delete this customer?')) return
    try { await api(`/customers/${id}`, {method:'DELETE'}); await refresh(); notify('Customer deleted') } catch(e) { notify(e.message) }
  }
  function exportCsv() { window.open(`${API}/export/requests.csv`, '_blank'); notify('CSV export started') }

  function exportCustomersCsv() {
    const headers=['Customer ID','Customer Name','Email','Phone','Organisation','Created At','Total Requests','Pending Requests','In Progress Requests','Completed Requests']
    const rows=customers.map(customer=>{
      const linked=requests.filter(item=>item.customer_id===customer.id)
      return [customer.id,customer.name,customer.email,customer.phone,customer.organisation,customer.created_at,linked.length,linked.filter(item=>item.status==='Pending').length,linked.filter(item=>item.status==='In Progress').length,linked.filter(item=>item.status==='Completed').length]
    })
    downloadCsvFile('intenext-crm-customers.csv',headers,rows)
    notify('Customer CSV exported')
  }
  function exportDashboardCsv() {
    const headers=['Record Type','Customer ID','Customer Name','Email','Phone','Organisation','Customer Created At','Request ID','Request Title','Description','Status','Priority','Due Date','Overdue','Request Created At']
    const rows=[]
    const customersWithRequests=new Set()
    requests.forEach(item=>{
      const customer=customers.find(person=>person.id===item.customer_id)
      if(customer)customersWithRequests.add(customer.id)
      rows.push(['Service Request',customer?.id??item.customer_id,customer?.name??item.customer_name,customer?.email??'',customer?.phone??'',customer?.organisation??'',customer?.created_at??'',item.id,item.title,item.description,item.status,item.priority,item.due_date,item.is_overdue?'Yes':'No',item.created_at])
    })
    customers.filter(customer=>!customersWithRequests.has(customer.id)).forEach(customer=>{
      rows.push(['Customer',customer.id,customer.name,customer.email,customer.phone,customer.organisation,customer.created_at,'','','','','','','',''])
    })
    downloadCsvFile('intenext-crm-complete-crm-report.csv',headers,rows)
    notify('Complete CRM report exported')
  }

  return <div className={dark?'app dark':'app'}>
    <aside className="sidebar">
      <div className="brand"><img className="brand-logo" src="/intenext-logo.webp" alt="Intenext logo" /><span className="brand-name">Intenext CRM</span></div>
      <div className="workspace"><div className="workspace-icon">I</div><div><b>{workspaceName}</b><small>Workspace</small></div><ChevronDown size={17}/></div>
      <div className="nav-label">MAIN MENU</div>
      <nav>
        <button className={page==='Dashboard'?'nav-item active':'nav-item'} onClick={()=>setPage('Dashboard')}><LayoutDashboard size={18}/>Dashboard</button>
        <button className={page==='Requests'?'nav-item active':'nav-item'} onClick={()=>setPage('Requests')}><ListTodo size={18}/>Requests <span className="nav-count">{requests.length}</span></button>
        <button className={page==='Board'?'nav-item active':'nav-item'} onClick={()=>setPage('Board')}><Kanban size={18}/>Board</button>
        <button className={page==='Customers'?'nav-item active':'nav-item'} onClick={()=>setPage('Customers')}><Users size={18}/>Customers</button>
        <button className={page==='Analytics'?'nav-item active':'nav-item'} onClick={()=>setPage('Analytics')}><BarChart3 size={18}/>Analytics</button>
      </nav>
      <div className="sidebar-quick-create">
        <div className="sidebar-quick-head"><span>QUICK ACTION</span><span className="sidebar-live-dot"/> <small>Ready</small></div>
        <button className="sidebar-create-button" onClick={()=>setModal({type:'request'})}><span><Plus size={17}/></span><b>Create new request</b><ArrowUpRight size={15}/></button>
      </div>
      <div className="sidebar-insights">
        <div className="sidebar-insights-title"><Activity size={14}/> WORK OVERVIEW</div>
        <div className="sidebar-insight-row"><span>Pending requests</span><b>{requests.filter(r=>r.status==='Pending').length}</b></div>
        <div className="sidebar-insight-row"><span>In progress</span><b>{requests.filter(r=>r.status==='In Progress').length}</b></div>
        <div className="sidebar-insight-row"><span>Customers</span><b>{customers.length}</b></div>
      </div>
      <div className="sidebar-service-health">
        <div className="sidebar-service-title"><span className="sidebar-service-mark"/> SERVICE SNAPSHOT</div>
        <div className="sidebar-service-row"><span><i className="service-dot completed-dot"/>Completed</span><b>{requests.filter(r=>r.status==='Completed').length}</b></div>
        <div className="sidebar-service-row"><span><i className="service-dot priority-dot"/>High priority</span><b>{requests.filter(r=>r.priority==='High' && r.status!=='Completed').length}</b></div>
        <div className="sidebar-service-row"><span><i className="service-dot overdue-dot"/>Overdue</span><b>{requests.filter(r=>r.due_date && new Date(r.due_date)<new Date() && r.status!=='Completed').length}</b></div>
      </div>
      <div className="sidebar-bottom">
        <div className="sidebar-motto"><p>Made for teams<br/>that move work forward</p></div>
        <div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>Need a hand?</b><p>Visit our help center for tips and guides.</p><button onClick={()=>setChatOpen(true)}>Ask Intenext Assistant <ArrowUpRight size={13}/></button></div>
        <button className={page==='Settings'?'nav-item active':'nav-item'} onClick={()=>setPage('Settings')}><Settings size={18}/>Settings</button>
        <button className="profile sidebar-profile-button" onClick={()=>{setPage('Settings');setProfileMenuOpen(false)}}><div className="avatar avatar-purple">{initials(profileName)}</div><div><b>{profileName}</b><small>Workspace admin · Profile</small></div><MoreHorizontal size={18}/></button>
      </div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div className="breadcrumbs">Workspace <span>/</span> <b>{page}</b></div>
        <div className="top-actions">
          <div className="search-box"><Search size={16}/><input ref={searchRef} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search anything..."/><kbd>/</kbd></div>
          <button className="icon-button" onClick={()=>setDark(!dark)} title="Toggle theme">{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
          <div className="top-popover-wrap">
            <button className="icon-button notification" aria-label="Notifications" aria-expanded={notificationOpen} onClick={()=>{setNotificationOpen(v=>!v);setProfileMenuOpen(false)}}><Bell size={18}/>{requests.some(r=>r.status!=='Completed'&&((r.due_date&&new Date(r.due_date)<new Date())||r.priority==='High'))&&!readAlerts.includes('crm-alerts')&&<i/>}</button>
            {notificationOpen&&<div className="top-popover notification-popover">
              <div className="popover-heading"><div><b>Notifications</b><small>Updates from your CRM</small></div><button onClick={()=>{const next=[...readAlerts,'crm-alerts'];setReadAlerts(next);localStorage.setItem('intenext-crm-read-alerts',JSON.stringify(next))}}>Mark all read</button></div>
              {requests.filter(r=>r.status!=='Completed'&&((r.due_date&&new Date(r.due_date)<new Date())||r.priority==='High')).slice(0,8).map(r=><div className="popover-alert" key={r.id}><span className={r.due_date&&new Date(r.due_date)<new Date()?'alert-dot overdue':'alert-dot priority'}/><div><b>{r.due_date&&new Date(r.due_date)<new Date()?'Overdue request':'High-priority request'}</b><p>{r.title||'Untitled request'}{r.customer_name?' · '+r.customer_name:''}</p><small>{r.status}{r.due_date?' · Due '+dateLabel(r.due_date):''}</small></div></div>)}
              {!requests.some(r=>r.status!=='Completed'&&((r.due_date&&new Date(r.due_date)<new Date())||r.priority==='High'))&&<div className="popover-empty"><Check size={19}/><b>You're all caught up</b><small>No urgent CRM alerts right now.</small></div>}
            </div>}
          </div>
          <div className="top-popover-wrap">
            <button className="profile-trigger" aria-label="Open profile menu" aria-expanded={profileMenuOpen} onClick={()=>{setProfileMenuOpen(v=>!v);setNotificationOpen(false)}}><span className="avatar avatar-purple small-avatar">{initials(profileName)}</span><span className="profile-trigger-name">{profileName}</span><ChevronDown size={15}/></button>
            {profileMenuOpen&&<div className="top-popover profile-popover">
              <div className="popover-profile"><span className="avatar avatar-purple">{initials(profileName)}</span><div><b>{profileName}</b><small>Workspace admin</small></div></div>
              <button className="popover-menu-item" onClick={()=>{setPage('Settings');setProfileMenuOpen(false)}}><Users size={16}/> Edit profile</button>
              <button className="popover-menu-item" onClick={()=>{setPage('Settings');setProfileMenuOpen(false)}}><Settings size={16}/> Account settings</button>
              <div className="popover-foot">Intenext CRM Workspace</div>
            </div>}
          </div>
        </div>
      </header>

      {page==='Dashboard' && <Dashboard dashboard={dashboard} requests={requests} customers={customers} setPage={setPage} setSelected={setSelected} onExportReport={exportDashboardCsv} />}
      {page==='Board' && <Board requests={filteredRequests} onDrop={updateRequest} setSelected={setSelected} onNew={()=>setModal({type:'request'})}/>}
      {page==='Requests' && <RequestsPage requests={filteredRequests} setSelected={setSelected} onNew={()=>setModal({type:'request'})} onExport={exportCsv} onDelete={deleteRequest} />}
      {page==='Customers' && <CustomersPage customers={filteredCustomers} onNew={()=>setModal({type:'customer'})} onEdit={c=>setModal({type:'customer', item:c})} onDelete={deleteCustomer} onExport={exportCustomersCsv}/>}
      {page==='Analytics' && <AnalyticsPage api={api} notify={notify}/>}
      {page==='Settings' && <SettingsPage dark={dark} setDark={setDark} workspaceDraft={workspaceDraft} setWorkspaceDraft={setWorkspaceDraft} profileDraft={profileDraft} setProfileDraft={setProfileDraft} onSave={()=>{const w=workspaceDraft.trim()||'Intenext CRM';const p=profileDraft.trim()||'Workspace Admin';setWorkspaceName(w);setProfileName(p);setWorkspaceDraft(w);setProfileDraft(p);localStorage.setItem('intenext-crm-workspace',w);localStorage.setItem('intenext-crm-profile',p);notify('Settings saved successfully')}} onReset={()=>{setWorkspaceDraft('Intenext CRM');setProfileDraft('Himanshu Kumar');setDark(false);setWorkspaceName('Intenext CRM');setProfileName('Himanshu Kumar');localStorage.removeItem('intenext-crm-workspace');localStorage.removeItem('intenext-crm-profile');localStorage.setItem('intenext-crm-theme','light');notify('Settings reset')}}/>}
      <footer className="footer"><span>© 2026 Intenext CRM</span><span>Made for teams that move work forward</span></footer>
    </main>

    {!chatOpen && <button className="assistant-launcher" onClick={()=>setChatOpen(true)} aria-label="Open Intenext CRM Assistant"><MessageSquare size={20}/><span>Ask Intenext</span></button>}
    {chatOpen && <CrmAssistant api={api} onClose={()=>setChatOpen(false)} onOpenRequest={async id=>{try{const record=await api(`/requests/${id}`);setSelected(record);setChatOpen(false)}catch(e){notify(e.message||"Unable to open request")}}} onOpenCustomer={name=>{setSearch(name);setPage("Customers");setChatOpen(false)}} />}
    {selected && <RequestDrawer request={requests.find(r=>r.id===selected.id)||selected} onClose={()=>setSelected(null)} onUpdate={updateRequest} onNote={addNote} onDelete={deleteRequest}/>}
    {modal && <Modal type={modal.type} item={modal.item} customers={customers} onClose={()=>setModal(null)} onSave={modal.type==='request'?saveRequest:saveCustomer}/>}
    {toast && <div className="toast"><Check size={17}/>{toast}<button onClick={()=>setToast('')}><X size={15}/></button></div>}
    {busy && <div className="sync-indicator"><span/> Syncing</div>}
  </div>
}



function CrmAssistant({api,onClose,onOpenRequest,onOpenCustomer}) {
 const [question,setQuestion]=useState('');
 const [messages,setMessages]=useState([{role:'assistant',answer:'Hello! I can help you find information in your Intenext CRM CRM. Ask me about customers, requests, overdue work or business insights.'}]);
 const [loading,setLoading]=useState(false);
 const [sessionHistory,setSessionHistory]=useState([]);
 const endRef=useRef(null);
 useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth'})},[messages,loading]);
 const suggestions=['Give me a CRM performance summary','Show overdue and high-priority requests','Which customers have the most open work?','What needs attention this week?'];
 async function send(text=question) {
  const q=text.trim(); if(!q||loading)return;
  setQuestion('');
  const nextHistory=[...sessionHistory,{role:'user',content:q}].slice(-10);
  setMessages(prev=>[...prev,{role:'user',question:q}]);
  setLoading(true);
  try {
   const result=await api('/assistant',{method:'POST',body:JSON.stringify({question:q,history:sessionHistory.slice(-10)})});
   setMessages(prev=>[...prev,{role:'assistant',answer:result.answer,title:result.title,results:result.results||[],insights:result.insights||[],recordsLimited:result.records_limited}]);
   setSessionHistory([...nextHistory,{role:'assistant',content:result.answer}].slice(-10));
  } catch(e) {
   setMessages(prev=>[...prev,{role:'assistant',answer:e.message||'I could not reach the CRM database. Please try again.'}]);
   setSessionHistory(nextHistory);
  } finally {setLoading(false);}
 }
 function renderCard(r,j) {
  const isRequest=r.type==='request';
  return <button type="button" className="assistant-result assistant-result-card" key={r.type+'-'+r.id+'-'+j} aria-label={isRequest?'Open request '+r.id+': '+r.title:'Find customer '+r.name} onClick={event=>{event.preventDefault();event.stopPropagation();if(isRequest){onOpenRequest?.(Number(r.id))}else{onOpenCustomer?.(r.name)}}}>
   <span className="assistant-result-main"><b>{isRequest?'#'+r.id+' · '+r.title:r.name}</b><small>{isRequest?[r.customer,r.status,r.priority+' priority',r.due_date&&(r.is_overdue?'Overdue · ':'Due ')+r.due_date].filter(Boolean).join(' · '):'Customer · View customer requests'}</small></span>
   <span className="assistant-card-arrow">↗</span>
  </button>
 }
 return <div className="assistant-dock">
  <section className="assistant-window" role="dialog" aria-label="Intenext CRM Assistant">
   <header className="assistant-header"><div className="assistant-avatar"><MessageSquare size={19}/></div><div><b>Intenext CRM Assistant</b><small><i/> Gemini AI · Connected to CRM</small></div><button className="icon-button" onClick={onClose}><X size={18}/></button></header>
   <div className="assistant-messages">{messages.map((m,i)=><div className={m.role==='user'?'assistant-message user-message':'assistant-message'} key={i}><div className="assistant-bubble">{m.role==='user'?m.question:<><p>{m.answer}</p>{m.recordsLimited&&<small className="assistant-limit-note">Some detailed records are capped; summary totals remain complete.</small>}{m.title&&m.results?.length>0&&<div className="assistant-results"><b>{m.title}</b>{m.results.slice(0,12).map(renderCard)}</div>}{m.insights?.length>0&&<div className="assistant-insights"><b>Key insights</b>{m.insights.map((item,j)=><div key={j}>{item}</div>)}</div>}</>}</div></div>)}{loading&&<div className="assistant-typing">Analysing your CRM records…</div>}<div ref={endRef}/></div>
   {messages.length===1&&<div className="assistant-suggestions"><span>TRY ASKING</span>{suggestions.map(q=><button key={q} onClick={()=>send(q)}>{q}</button>)}</div>}
   <form className="assistant-composer" onSubmit={e=>{e.preventDefault();send()}}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a question or follow up..." maxLength={300}/><button disabled={!question.trim()||loading}><Send size={17}/></button></form>
   <div className="assistant-disclaimer">Conversation memory lasts while this chat is open. Read-only assistant.</div>
  </section>
 </div>
}

function SettingsPage({dark,setDark,workspaceDraft,setWorkspaceDraft,profileDraft,setProfileDraft,onSave,onReset}) {
  return <div className="content settings-page">
    <div className="page-heading"><div><div className="eyebrow">PREFERENCES & CONFIGURATION</div><h1>Settings</h1><p>Manage your workspace appearance and profile preferences.</p></div></div>
    <section className="panel settings-panel">
      <div className="settings-section-head"><div className="settings-icon"><Settings size={19}/></div><div><h3>Workspace settings</h3><p>Update how your workspace is identified.</p></div></div>
      <label className="settings-field">Workspace name<input value={workspaceDraft} onChange={e=>setWorkspaceDraft(e.target.value)} placeholder="Intenext CRM" maxLength={40}/><small>This name appears in your sidebar.</small></label>
      <div className="settings-divider"/>
      <div className="settings-section-head"><div className="settings-icon"><Users size={19}/></div><div><h3>Profile</h3><p>Set the name displayed in your workspace.</p></div></div>
      <label className="settings-field">Display name<input value={profileDraft} onChange={e=>setProfileDraft(e.target.value)} placeholder="Your name" maxLength={60}/></label>
      <div className="settings-divider"/>
      <div className="settings-section-head"><div className="settings-icon"><Sun size={19}/></div><div><h3>Appearance</h3><p>Choose the theme for your workspace.</p></div></div>
      <div className="settings-theme-row"><div><b>Dark mode</b><small>Use a darker interface that is easier on the eyes.</small></div><button className={dark?'settings-toggle on':'settings-toggle'} role="switch" aria-checked={dark} onClick={()=>setDark(!dark)}><span/></button></div>
      <div className="settings-actions"><button className="secondary-button" onClick={onReset}>Reset defaults</button><button className="primary-button" onClick={onSave}><Check size={15}/>Save changes</button></div>
    </section>
  </div>
}

function AnalyticsPage({api,notify}) {
  const [period,setPeriod]=useState('30d'),[data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('')
  const [updatedAt,setUpdatedAt]=useState(null)
  const load=useCallback(async()=>{setLoading(true);setError('');try{const result=await api('/analytics?period='+period);setData(result);setUpdatedAt(new Date())}catch(e){setError(e.message||'Unable to load analytics.')}finally{setLoading(false)}},[api,period])
  useEffect(()=>{load()},[load])
  const maxTrend=Math.max(1,...(data?.trend||[]).map(x=>x.requests)),total=data?.total_requests||0
  const statusRows=[{label:'Pending',value:data?.pending||0,cls:'pending'},{label:'In progress',value:data?.in_progress||0,cls:'progress'},{label:'Completed',value:data?.completed||0,cls:'complete'}]
  const priorityRows=[{label:'High',value:data?.priorities?.High||0,cls:'high'},{label:'Medium',value:data?.priorities?.Medium||0,cls:'medium'},{label:'Low',value:data?.priorities?.Low||0,cls:'low'}]
  const resolution=data?.resolution_time
  const resolutionTrend=(resolution?.trend||[]).filter(item=>item.resolved>0)
  const maxResolution=Math.max(1,...resolutionTrend.map(item=>item.average_minutes||0))
  const formatDuration=value=>{
    if(value===null||value===undefined)return '—'
    const minutes=Number(value)
    if(minutes>0&&minutes<1)return '<1 min'
    if(minutes<60)return minutes.toFixed(minutes%1?1:0)+' min'
    if(minutes<1440){const hours=minutes/60;return hours.toFixed(hours%1?1:0)+' hr'}
    const days=minutes/1440;return days.toFixed(days%1?1:0)+' days'
  }
  const comparison=data?.comparison
  const comparisonRows=comparison?[
    {label:'Requests',current:data.total_requests,previous:comparison.total_requests,change:comparison.requests_change},
    {label:'Customers added',current:data.total_customers,previous:comparison.total_customers,change:comparison.customers_change},
    {label:'Completed',current:data.completed,previous:comparison.completed,change:comparison.completed_change},
    {label:'Completion rate',current:data.completion_rate,previous:comparison.completion_rate,change:comparison.completion_rate_change,suffix:'%'}
  ]:[]
  const comparisonText=row=>row.previous===0?(row.current===0?'No change':'New activity'):((row.change>0?'+':'')+row.change.toFixed(1)+'%')
  const exportReport=()=>{
    if(!data)return
    const headers=['Record Type','Period','Start Date','End Date','Date / Customer','Requests','Total Requests','Total Customers','Pending','In Progress','Completed','Completion Rate (%)','Overdue','High Priority','Medium Priority','Low Priority','Average Resolution (minutes)','Fastest Resolution (minutes)','Longest Resolution (minutes)','Verified Resolved Requests','Completed Without Timestamp','Previous Period Requests','Previous Period Customers','Previous Period Completed','Previous Completion Rate (%)']
    const summary=['Summary',period,data.start_date||'All time',data.end_date,'','',data.total_requests,data.total_customers,data.pending,data.in_progress,data.completed,data.completion_rate,data.overdue,data.priorities?.High||0,data.priorities?.Medium||0,data.priorities?.Low||0,resolution?.average_minutes??'',resolution?.fastest_minutes??'',resolution?.longest_minutes??'',resolution?.resolved_count??0,resolution?.untracked_completed??0,comparison?.total_requests??'',comparison?.total_customers??'',comparison?.completed??'',comparison?.completion_rate??'']
    const trendRows=(data.trend||[]).map(item=>['Daily trend',period,data.start_date||'All time',data.end_date,item.label,item.requests,'','','','','','','','','','','','','','','','','',''])
    const customerRows=(data.top_customers||[]).map(item=>['Top customer',period,data.start_date||'All time',data.end_date,item.name,item.requests,'','','','','','','','','','','','','','','','','',''])
    downloadCsvFile('intenext-crm-analytics-'+period+'.csv',headers,[summary,...trendRows,...customerRows])
    notify('Analytics report exported')
  }
  return <div className="content analytics-page">
    <div className="page-heading analytics-heading"><div><div className="eyebrow">INSIGHTS & PERFORMANCE</div><h1>Analytics</h1><p>Understand service performance and customer activity across your workspace.</p></div><div className="analytics-actions"><select className="analytics-period" aria-label="Analytics date range" value={period} onChange={e=>setPeriod(e.target.value)}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="12m">Last 12 months</option><option value="all">All time</option></select><button className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={15}/>Refresh</button><button className="primary-button" onClick={exportReport} disabled={!data||loading}><Download size={15}/>Export report</button></div></div>
    {error&&<div className="analytics-error"><AlertCircle size={17}/><span>{error}</span><button onClick={load}>Try again</button></div>}
    {loading&&!data&&<div className="panel analytics-loading"><RefreshCw size={20}/>Loading your CRM analytics…</div>}
    {data&&<>
      <div className="analytics-meta"><span>Reporting period: <b>{data.start_date?dateLabel(data.start_date)+' – '+dateLabel(data.end_date):'All recorded data'}</b></span><span>{updatedAt?'Updated '+updatedAt.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):''}</span></div>
      <div className="analytics-metrics"><Metric label="Total requests" value={data.total_requests} note="Created in selected period" icon={<ListTodo/>} tone="violet"/><Metric label="Completion rate" value={data.completion_rate+'%'} note={data.completed+' completed requests'} icon={<Check/>} tone="green"/><Metric label="Overdue requests" value={data.overdue} note="Open requests past due date" icon={<AlertCircle/>} tone="red"/><Metric label="Customers added" value={data.total_customers} note="Created in selected period" icon={<Users/>} tone="blue"/></div>
      {comparison&&<section className="analytics-comparison-section"><div className="panel-head"><div><h3>Period comparison</h3><p>Selected period versus the previous {period==='7d'?'7 days':period==='30d'?'30 days':period==='90d'?'90 days':period==='12m'?'12 months':'equivalent period'} ({dateLabel(comparison.start_date)} – {dateLabel(comparison.end_date)})</p></div></div><div className="analytics-comparison-grid">{comparisonRows.map(row=><div className="analytics-comparison-card" key={row.label}><span>{row.label}</span><div className="analytics-comparison-values"><strong>{row.current}{row.suffix||''}</strong><small>Previous: {row.previous}{row.suffix||''}</small></div><b className={row.current>row.previous?'comparison-up':row.current<row.previous?'comparison-down':'comparison-flat'}>{comparisonText(row)}{row.previous===0&&row.current>0?' vs 0':''}</b></div>)}</div></section>}
      {resolution&&<section className="analytics-resolution-section">
        <div className="panel-head"><div><h3>Resolution time</h3><p>Time from request creation to its recorded Completed status</p></div><span className="analytics-total">{resolution.resolved_count} verified</span></div>
        <div className="analytics-resolution-layout">
          <div className="analytics-resolution-metrics">
            <div className="analytics-resolution-card"><span>Average resolution</span><strong>{formatDuration(resolution.average_minutes)}</strong><small>Across verified completed requests</small></div>
            <div className="analytics-resolution-card"><span>Fastest resolution</span><strong>{formatDuration(resolution.fastest_minutes)}</strong><small>Shortest recorded duration</small></div>
            <div className="analytics-resolution-card"><span>Longest resolution</span><strong>{formatDuration(resolution.longest_minutes)}</strong><small>Longest recorded duration</small></div>
          </div>
          <div className="analytics-resolution-trend">
            <div className="analytics-resolution-trend-head"><b>Resolution trend</b><small>Average resolution duration by request creation date</small></div>
            {resolutionTrend.length?<div className="analytics-resolution-bars">{resolutionTrend.map((item,i)=><div className="analytics-resolution-bar-row" key={item.label+"-"+i} title={item.label+": "+formatDuration(item.average_minutes)}><span>{item.label}</span><div><i style={{width:Math.max(3,(item.average_minutes||0)/maxResolution*100)+"%"}}/></div><b>{formatDuration(item.average_minutes)}</b></div>)}</div>:<div className="analytics-chart-empty">No verified resolutions in this reporting period yet.</div>}
          </div>
        </div>
        {resolution.untracked_completed>0&&<div className="analytics-resolution-note">{resolution.untracked_completed} completed {resolution.untracked_completed===1?"request has":"requests have"} no recorded completion timestamp and {resolution.untracked_completed===1?"is":"are"} excluded from resolution calculations.</div>}
      </section>}
      <div className="analytics-grid">
        <section className="panel analytics-trend-panel"><div className="panel-head"><div><h3>Request volume</h3><p>New requests created during this period</p></div><span className="analytics-total">{total} total</span></div><div className="analytics-bars" role="img" aria-label="New requests trend chart">{(data.trend||[]).map((item,i)=><div className="analytics-bar-column" key={item.label+'-'+i} title={item.label+': '+item.requests+' requests'}><div className="analytics-bar-track"><div className="analytics-bar-fill" style={{height:(item.requests?Math.max(5,item.requests/maxTrend*100):0)+'%'}}/></div><span>{item.label}</span></div>)}</div>{!total&&<div className="analytics-chart-empty">No requests were created in this reporting period.</div>}</section>
        <section className="panel analytics-status-panel"><div className="panel-head"><div><h3>Request status</h3><p>Current status of requests created in this period</p></div></div><div className="analytics-status-content"><div className="analytics-donut" style={{'--pending':total?data.pending/total*100:0,'--progress':total?(data.pending+data.in_progress)/total*100:0}}><div><strong>{total}</strong><small>Total</small></div></div><div className="analytics-legend">{statusRows.map(row=><div className="analytics-legend-row" key={row.label}><span><i className={'analytics-legend-dot '+row.cls}/>{row.label}</span><b>{row.value}<small>{total?' · '+(row.value/total*100).toFixed(0)+'%':''}</small></b></div>)}</div></div></section>
      </div>
      <div className="analytics-grid analytics-lower-grid">
        <section className="panel analytics-priority-panel"><div className="panel-head"><div><h3>Priority distribution</h3><p>Workload by request priority</p></div></div><div className="analytics-priorities">{priorityRows.map(row=><div className="analytics-priority-row" key={row.label}><div><span>{row.label} priority</span><b>{row.value}</b></div><div className="analytics-progress-track"><i className={'analytics-progress-fill '+row.cls} style={{width:(total?row.value/total*100:0)+'%'}}/></div></div>)}</div></section>
        <section className="panel analytics-customers-panel"><div className="panel-head"><div><h3>Top customers</h3><p>Customers with the most requests in this period</p></div></div>{(data.top_customers||[]).length?<div className="analytics-customer-list">{data.top_customers.map((customer,i)=><div className="analytics-customer-row" key={customer.name}><span className="analytics-rank">{i+1}</span><div><b>{customer.name}</b><small>{customer.requests} {customer.requests===1?'request':'requests'}</small></div><strong>{customer.requests}</strong></div>)}</div>:<div className="analytics-chart-empty">No customer requests in this period yet.</div>}</section>
      </div>
      <div className="analytics-footnote">Metrics are calculated from existing CRM records. Customer count reflects customers created in the selected period; top customers are ranked by requests created in that period.</div>
    </>}
  </div>
}

function Dashboard({dashboard:d, requests, customers, setPage, setSelected, onExportReport}) {
  const total=d?.total_requests||0, max=Math.max(...(d?.trend||[]).map(x=>x.count),1)
  const activityText = a => a.message
  return <div className="content">
    <div className="welcome-row"><div><div className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: "long" }).toUpperCase()}, YOUR WORKSPACE</div><h1>Hi, Himanshu</h1><p>Here’s what’s happening across your workspace today.</p></div><div className="analytics-actions"><button className="secondary-button" onClick={onExportReport}><Download size={15}/>Export CRM report</button><button className="primary-button" onClick={()=>setPage('Requests')}><Plus size={17}/> New request</button></div></div>
    <div className="status-banner"><div className="status-banner-icon"><Activity size={19}/></div><div><b>{d?.pending||0} requests need your attention</b><p>You have {d?.in_progress||0} in progress and {d?.completed||0} completed. Keep the momentum going.</p></div><button onClick={()=>setPage('Board')}>View board <ArrowUpRight size={15}/></button></div>
    <div className="metric-grid">
      <Metric label="Total requests" value={total} note="Across all customers" icon={<ListTodo/>} tone="violet"/>
      <Metric label="Total customers" value={d?.total_customers||0} note="Active relationships" icon={<Users/>} tone="blue"/>
      <Metric label="In progress" value={d?.in_progress||0} note="Currently being handled" icon={<Clock3/>} tone="amber"/>
      <Metric label="Overdue" value={d?.overdue||0} note="Past their due date" icon={<AlertCircle/>} tone="red"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel trend-panel"><div className="panel-head"><div><h3>Request activity</h3><p>New requests over the last 14 days</p></div><span className="period-pill">Last 14 days <ChevronDown size={13}/></span></div>
        <div className="trend-total"><strong>{total}</strong><span><TrendingUp size={14}/> Total requests</span></div>
        <div className="chart">{(d?.trend||[]).map((v,i)=><div className="chart-col" key={i}><div className="chart-bar-wrap"><div className="chart-bar" style={{height:`${Math.max(5,(v.count/max)*100)}%`}} title={`${v.count} requests`}/></div><small>{i%2===0?v.date.split(' ')[1]:''}</small></div>)}</div>
      </section>
      <section className="panel mix-panel"><div className="panel-head"><div><h3>Request mix</h3><p>Breakdown by current status</p></div><MoreHorizontal size={19}/></div>
        <div className="mix-total"><strong>{total}</strong><span>Total requests</span></div>
        <div className="mix-bar"><i style={{width:`${total?(d?.pending||0)/total*100:0}%`}}/><i style={{width:`${total?(d?.in_progress||0)/total*100:0}%`}}/><i style={{width:`${total?(d?.completed||0)/total*100:0}%`}}/></div>
        <div className="legend"><div><i className="dot pending-dot"/>Pending <b>{d?.pending||0}</b></div><div><i className="dot progress-dot"/>In progress <b>{d?.in_progress||0}</b></div><div><i className="dot complete-dot"/>Completed <b>{d?.completed||0}</b></div></div>
      </section>
    </div>
    <div className="dashboard-grid lower-grid">
      <section className="panel"><div className="panel-head"><div><h3>Latest requests</h3><p>The newest work across your team</p></div><button className="text-button" onClick={()=>setPage('Requests')}>View all <ArrowUpRight size={14}/></button></div>
        <div className="latest-list">{requests.slice(0,5).map(r=><button className="latest-row" key={r.id} onClick={()=>setSelected(r)}><div className="request-symbol"><ListTodo size={16}/></div><div className="latest-info"><b>{r.title}</b><small>{r.customer_name} · {dateLabel(r.due_date)}</small></div><StatusPill status={r.status}/></button>)}</div>
      </section>
      <section className="panel"><div className="panel-head"><div><h3>Latest activity</h3><p>Recent updates from your workspace</p></div><Activity size={18} className="muted-icon"/></div>
        <div className="activity-list">{(d?.latest_activity||[]).slice(0,6).map(a=><div className="activity-row" key={a.id}><div className={`activity-icon ${a.kind}`}><Activity size={14}/></div><div><p>{activityText(a)}</p><small>{timeLabel(a.created_at)}</small></div></div>)}</div>
      </section>
    </div>
  </div>
}
function Metric({label,value,note,icon,tone}) { return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></div> }

function Board({requests,onDrop,setSelected,onNew}) {
  const [dragId,setDragId]=useState(null)
  return <div className="content"><div className="page-heading"><div><div className="eyebrow">WORK MANAGEMENT</div><h1>Request board</h1><p>Move work forward by dragging requests between stages.</p></div><button className="primary-button" onClick={onNew}><Plus size={17}/> New request</button></div>
    <div className="kanban">{STATUSES.map(status=><div className="kanban-column" key={status} onDragOver={e=>e.preventDefault()} onDrop={()=>{if(dragId)onDrop(dragId,{status});setDragId(null)}}><div className="column-head"><div><span className={`status-dot ${status.toLowerCase().replace(' ','-')}`}/><b>{status}</b><span className="column-count">{requests.filter(r=>r.status===status).length}</span></div><MoreHorizontal size={18}/></div>
      {requests.filter(r=>r.status===status).map(r=><div className={`kanban-card ${r.is_overdue?'overdue':''}`} key={r.id} draggable onDragStart={()=>setDragId(r.id)} onClick={()=>setSelected(r)}><div className="card-top"><span className={`priority ${r.priority.toLowerCase()}`}>{r.priority}</span><GripVertical size={15}/></div><h4>{r.title}</h4><p>{r.description}</p><div className="card-customer"><div className="avatar avatar-tiny">{initials(r.customer_name)}</div>{r.customer_name}</div><div className="card-bottom"><span className={r.is_overdue?'due overdue-text':'due'}><CalendarDays size={13}/>{dateLabel(r.due_date)}</span><span className="card-open">Open <ArrowUpRight size={12}/></span></div></div>)}
      <button className="add-card" onClick={onNew}><Plus size={15}/> Add request</button>
    </div>)}</div>
  </div>
}

function RequestsPage({requests,setSelected,onNew,onExport,onDelete}) {
  return <div className="content"><div className="page-heading"><div><div className="eyebrow">CUSTOMER OPERATIONS</div><h1>Service requests</h1><p>Keep track of every customer issue and follow-up.</p></div><div className="heading-actions"><button className="secondary-button" onClick={onExport}><ArrowDownToLine size={16}/> Export CSV</button><button className="primary-button" onClick={onNew}><Plus size={17}/> New request</button></div></div>
    <section className="panel table-panel"><div className="table-meta"><b>All requests <span>{requests.length}</span></b><span>Sorted by most recent</span></div><div className="table-scroll"><table><thead><tr><th>REQUEST</th><th>CUSTOMER</th><th>PRIORITY</th><th>STATUS</th><th>DUE DATE</th><th/></tr></thead><tbody>{requests.map(r=><tr key={r.id} onClick={()=>setSelected(r)}><td><b>{r.title}</b><small>REQ-{String(r.id).padStart(4,'0')}</small></td><td><div className="table-person"><div className="avatar avatar-tiny">{initials(r.customer_name)}</div>{r.customer_name}</div></td><td><span className={`priority ${r.priority.toLowerCase()}`}>{r.priority}</span></td><td><StatusPill status={r.status}/></td><td><span className={r.is_overdue?'overdue-text':''}>{dateLabel(r.due_date)} {r.is_overdue?'· Overdue':''}</span></td><td><button className="row-action" onClick={e=>{e.stopPropagation();onDelete(r.id)}}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!requests.length&&<div className="empty-state">No requests found. Create your first request.</div>}</div></section>
  </div>
}
function CustomersPage({customers,onNew,onEdit,onDelete,onExport}) {
  return <div className="content"><div className="page-heading"><div><div className="eyebrow">RELATIONSHIPS</div><h1>Customers</h1><p>All your customer relationships, in one place.</p></div><div className="analytics-actions"><button className="secondary-button" onClick={onExport}><Download size={15}/>Export customers</button><button className="primary-button" onClick={onNew}><Plus size={17}/> Add customer</button></div></div>
    <section className="panel table-panel"><div className="table-meta"><b>All customers <span>{customers.length}</span></b><span>Customer directory</span></div><div className="table-scroll"><table><thead><tr><th>CUSTOMER</th><th>ORGANISATION</th><th>PHONE</th><th>EMAIL</th><th/></tr></thead><tbody>{customers.map(c=><tr key={c.id}><td><div className="table-person"><div className="avatar">{initials(c.name)}</div><b>{c.name}</b></div></td><td>{c.organisation||'—'}</td><td>{c.phone||'—'}</td><td>{c.email}</td><td><div className="inline-actions"><button className="row-action" onClick={()=>onEdit(c)}><Pencil size={15}/></button><button className="row-action" onClick={()=>onDelete(c.id)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{!customers.length&&<div className="empty-state">No customers found.</div>}</div></section>
  </div>
}
function StatusPill({status}) { return <span className={`status-pill ${status.toLowerCase().replace(' ','-')}`}><i/>{status}</span> }

function RequestDrawer({request:r,onClose,onUpdate,onNote,onDelete}) {
  const [note,setNote]=useState('')
  if(!r)return null
  return <div className="drawer-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><aside className="drawer"><div className="drawer-head"><div><span className="eyebrow">REQUEST · REQ-{String(r.id).padStart(4,'0')}</span><h2>Request details</h2></div><button className="icon-button" onClick={onClose}><X size={19}/></button></div>
    <div className="drawer-body"><div className="drawer-title"><span className={`priority ${r.priority.toLowerCase()}`}>{r.priority} priority</span><h2>{r.title}</h2><p>{r.description||'No description provided.'}</p></div>
      <div className="detail-grid"><div><label>STATUS</label><select value={r.status} onChange={e=>onUpdate(r.id,{status:e.target.value})}>{STATUSES.map(s=><option>{s}</option>)}</select></div><div><label>PRIORITY</label><select value={r.priority} onChange={e=>onUpdate(r.id,{priority:e.target.value})}>{priorities.map(p=><option>{p}</option>)}</select></div><div><label>CUSTOMER</label><b>{r.customer_name}</b></div><div><label>DUE DATE</label><input type="date" value={r.due_date||''} onChange={e=>onUpdate(r.id,{due_date:e.target.value||null})}/></div></div>
      {r.is_overdue&&<div className="overdue-callout"><AlertCircle size={16}/> This request is overdue.</div>}
      <div className="section-divider"/><div className="timeline-head"><h3>Activity timeline</h3><span>{r.activities?.length||0} updates</span></div>
      <form className="note-form" onSubmit={e=>{e.preventDefault();if(note.trim()){onNote(r.id,note.trim());setNote('')}}}><input value={note} onChange={e=>setNote(e.target.value)} placeholder="Add a note or update..."/><button disabled={!note.trim()}><Send size={15}/></button></form>
      <div className="timeline">{(r.activities||[]).map(a=><div className="timeline-item" key={a.id}><div className={`timeline-marker ${a.kind}`}>{a.kind==='note'?<MessageSquare size={13}/>:a.kind==='status'?<Activity size={13}/>:<Check size={13}/>}</div><div><p>{a.message}</p><small>{timeLabel(a.created_at)}</small></div></div>)}</div>
    </div><div className="drawer-footer"><button className="danger-button" onClick={()=>onDelete(r.id)}><Trash2 size={15}/> Delete request</button><button className="secondary-button" onClick={onClose}>Close</button></div>
  </aside></div>
}

function Modal({type,item,customers,onClose,onSave}) {
  const [form,setForm]=useState(item||{title:'',description:'',status:'Pending',priority:'Medium',customer_id:customers[0]?.id||'',due_date:'',name:'',email:'',phone:'',organisation:''})
  const change=e=>setForm({...form,[e.target.name]:e.target.value})
  const isReq=type==='request'
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><form className="modal" onSubmit={e=>{e.preventDefault();onSave(isReq?{...form,customer_id:Number(form.customer_id),due_date:form.due_date||null}:form,item?.id)}}><div className="modal-head"><div><span className="eyebrow">PRAGATI WORKSPACE</span><h2>{item?'Edit':'Create'} {isReq?'request':'customer'}</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={18}/></button></div>
    {isReq?<><label>Request title<input name="title" value={form.title||''} onChange={change} required placeholder="e.g. Website login issue"/></label><label>Description<textarea name="description" value={form.description||''} onChange={change} rows="3" placeholder="Add some context..."/></label><div className="form-row"><label>Customer<select name="customer_id" value={form.customer_id} onChange={change} required>{customers.map(c=><option value={c.id}>{c.name}</option>)}</select></label><label>Due date<input type="date" name="due_date" value={form.due_date||''} onChange={change}/></label></div><div className="form-row"><label>Priority<select name="priority" value={form.priority} onChange={change}>{priorities.map(p=><option>{p}</option>)}</select></label><label>Status<select name="status" value={form.status} onChange={change}>{STATUSES.map(s=><option>{s}</option>)}</select></label></div></>:<><label>Full name<input name="name" value={form.name||''} onChange={change} required/></label><label>Email address<input type="email" name="email" value={form.email||''} onChange={change} required/></label><div className="form-row"><label>Organisation<input name="organisation" value={form.organisation||''} onChange={change}/></label><label>Phone<input name="phone" value={form.phone||''} onChange={change}/></label></div></>}
    {isReq&&customers.length===0&&<p className="form-warning">Add a customer before creating a service request.</p>}
    <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={isReq&&customers.length===0}>{item?'Save changes':`Create ${isReq?'request':'customer'}`}</button></div>
  </form></div>
}
export default App
