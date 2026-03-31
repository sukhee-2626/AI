
const { useState, useEffect, useCallback, useRef } = React;
const API = window.GitHubAPI;
const Analyzer = window.CodeAnalyzer;
const FixerMod = window.Fixer;

/* ── Toast system ───────────────────────────────────────── */
let _setToasts = null;
const toast = (title, body = '', type = 'info') => {
  if (!_setToasts) return;
  const id = Date.now();
  _setToasts(t => [...t, { id, title, body, type }]);
  setTimeout(() => _setToasts(t => t.filter(x => x.id !== id)), 4500);
};

function ToastContainer({ toasts }) {
  const icons = { success:'✅', error:'❌', warning:'⚠️', info:'ℹ️' };
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>
          <span className="toast-icon">{icons[t.type]}</span>
          <div className="toast-msg">
            <div className="toast-title">{t.title}</div>
            {t.body && <div className="toast-body">{t.body}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Auth Page ──────────────────────────────────────────── */
function AuthPage({ onConnect }) {
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const connect = async () => {
    if (!token.trim()) { setErr('Please enter a GitHub Personal Access Token.'); return; }
    setErr(''); setLoading(true);
    try {
      API.setToken(token.trim());
      const user = await API.validateToken();
      toast('Connected!', `Welcome, ${user.login}`, 'success');
      onConnect(user);
    } catch (e) {
      setErr(e.message);
      toast('Connection Failed', e.message, 'error');
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">🛡️</div>
          <h1>Code<span>Guard</span></h1>
          <p>Intelligent Code Security & Review Platform</p>
        </div>
        <div className="features-list">
          {[['🔍','Scan GitHub repos for security flaws'],['🤖','Auto-fix issues & push back to GitHub'],['📊','Security scoring with grade A-F'],['🔗','VS Code & cross-platform ready']].map(([icon,text])=>(
            <div key={text} className="feature-item"><div className="feature-icon">{icon}</div>{text}</div>
          ))}
        </div>
        <div className="form-group">
          <label className="form-label">GitHub Personal Access Token</label>
          <div className="form-input-icon">
            <span className="icon">🔑</span>
            <input className="form-input" type="password" placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
              value={token} onChange={e=>setToken(e.target.value)}
              onKeyDown={e=>e.key==='Enter'&&connect()} />
          </div>
          {err && <span className="form-error">{err}</span>}
          <span className="form-hint">Needs <code>repo</code> + <code>read:user</code> scopes. <a href="https://github.com/settings/tokens/new" target="_blank" style={{color:'var(--primary)'}}>Create token →</a></span>
        </div>
        <button className={`btn btn-primary w-full btn-lg ${loading?'btn-loading':''}`} onClick={connect} disabled={loading}>
          {loading ? 'Connecting…' : '🚀 Connect GitHub'}
        </button>
      </div>
    </div>
  );
}

/* ── Sidebar ────────────────────────────────────────────── */
function Sidebar({ page, setPage, user, issueCount, onDisconnect }) {
  const nav = [
    { id:'dashboard', icon:'📊', label:'Dashboard' },
    { id:'repos',     icon:'📁', label:'Repositories' },
    { id:'scan',      icon:'🔍', label:'Scan & Analyze', badge: issueCount||null },
    { id:'results',   icon:'🛡️', label:'Security Results', badge: issueCount||null },
    { id:'fixes',     icon:'🔧', label:'Auto-Fix & Push' },
    { id:'vscode',    icon:'💻', label:'VS Code Setup' },
    { id:'settings',  icon:'⚙️', label:'Settings' },
  ];
  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">🛡️</div>
        <div className="logo-text">Code<span>Guard</span></div>
      </div>
      <div className="sidebar-nav">
        {nav.map(n=>(
          <button key={n.id} className={`nav-item ${page===n.id?'active':''}`} onClick={()=>setPage(n.id)}>
            <span className="nav-icon">{n.icon}</span>
            <span>{n.label}</span>
            {n.badge>0 && <span className="nav-badge">{n.badge>99?'99+':n.badge}</span>}
          </button>
        ))}
      </div>
      <div className="sidebar-footer">
        {user && (
          <div style={{display:'flex',alignItems:'center',gap:10,padding:'12px',background:'rgba(255,255,255,0.04)',borderRadius:'var(--radius-md)',marginBottom:8}}>
            <img src={user.avatar_url} alt="" style={{width:32,height:32,borderRadius:'50%'}}/>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:13,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{user.login}</div>
              <div style={{fontSize:11,color:'var(--text-muted)'}}>Connected</div>
            </div>
          </div>
        )}
        <button className="btn btn-ghost w-full" onClick={onDisconnect}>🚪 Disconnect</button>
      </div>
    </div>
  );
}

/* ── Dashboard Page ─────────────────────────────────────── */
function DashboardPage({ user, summary, repoCount, onScan, lastScanned }) {
  const { counts={}, score=null, grade=null, total=0, fixable=0 } = summary || {};
  const gradeColor = {A:'var(--green)',B:'var(--cyan)',C:'var(--yellow)',D:'var(--orange)',F:'var(--red)'};
  return (
    <div className="page-content">
      <div style={{marginBottom:28}}>
        <h2 style={{fontSize:24,fontWeight:900}}>Welcome back, {user?.name||user?.login} 👋</h2>
        <p style={{color:'var(--text-secondary)',marginTop:4}}>
          {lastScanned ? `Last scan: ${lastScanned}` : 'Connect a repo and run your first scan below.'}
        </p>
      </div>
      <div className="stats-grid">
        {[
          {icon:'📁',label:'Repos Tracked',value:repoCount||0,cls:'blue'},
          {icon:'🔴',label:'Critical Issues',value:counts.critical||0,cls:'red'},
          {icon:'🟠',label:'High Issues',value:counts.high||0,cls:'yellow'},
          {icon:'✅',label:'Auto-Fixable',value:fixable,cls:'green'},
          {icon:'🏆',label:'Security Score',value:score!=null?`${score}/100`:'—',cls:'purple'},
        ].map(s=>(
          <div key={s.label} className="stat-card">
            <div className={`stat-icon ${s.cls}`}>{s.icon}</div>
            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
          </div>
        ))}
      </div>

      {grade && (
        <div className="card" style={{marginBottom:24,display:'flex',alignItems:'center',gap:24,flexWrap:'wrap'}}>
          <div style={{textAlign:'center'}}>
            <div style={{fontSize:72,fontWeight:900,lineHeight:1,color:gradeColor[grade]||'#fff'}}>{grade}</div>
            <div style={{fontSize:13,color:'var(--text-secondary)'}}>Security Grade</div>
          </div>
          <div style={{flex:1,minWidth:200}}>
            <div style={{fontSize:18,fontWeight:700,marginBottom:8}}>Overall Security Score: {score}/100</div>
            <div style={{background:'var(--border)',borderRadius:99,height:8,overflow:'hidden'}}>
              <div style={{height:'100%',width:`${score}%`,background:`linear-gradient(90deg,var(--primary),${gradeColor[grade]})`,borderRadius:99,transition:'width 1s ease'}}/>
            </div>
            <div style={{marginTop:8,fontSize:13,color:'var(--text-secondary)'}}>
              {total} total issues · {fixable} auto-fixable · {total-fixable} manual review needed
            </div>
          </div>
          <button className="btn btn-primary" onClick={onScan}>🔍 Re-Scan</button>
        </div>
      )}

      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(300px,1fr))',gap:16}}>
        <div className="card">
          <div className="card-header"><span>🚀</span><div className="card-title">Quick Actions</div></div>
          {[{icon:'🔍',label:'Scan a Repository',desc:'Analyze code for issues',action:()=>onScan()},
            {icon:'🔧',label:'Apply Auto-Fixes',desc:'Fix issues automatically',action:()=>onScan()},
            {icon:'📊',label:'View Results',desc:'See all detected issues',action:()=>onScan()},
          ].map(a=>(
            <button key={a.label} onClick={a.action} style={{display:'flex',alignItems:'center',gap:12,width:'100%',background:'rgba(255,255,255,0.03)',border:'1px solid var(--border)',borderRadius:'var(--radius-md)',padding:'12px 16px',cursor:'pointer',marginBottom:8,transition:'var(--transition)',color:'var(--text-primary)',textAlign:'left'}}
              onMouseEnter={e=>e.currentTarget.style.borderColor='var(--primary)'}
              onMouseLeave={e=>e.currentTarget.style.borderColor='var(--border)'}>
              <span style={{fontSize:22}}>{a.icon}</span>
              <div><div style={{fontWeight:600,fontSize:14}}>{a.label}</div><div style={{fontSize:12,color:'var(--text-secondary)'}}>{a.desc}</div></div>
            </button>
          ))}
        </div>
        <div className="card">
          <div className="card-header"><span>🔐</span><div className="card-title">Security Checklist</div></div>
          {[['No hardcoded secrets',!counts.critical],['No SQL injection',!(counts.critical>0)],['No XSS vulnerabilities',!(counts.high>2)],['HTTPS enforced','unknown'],['Auth properly secured','unknown']].map(([label,ok])=>(
            <div key={label} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderBottom:'1px solid var(--border)',fontSize:14}}>
              <span>{ok===true?'✅':ok===false?'❌':'❓'}</span>{label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Repos Page ─────────────────────────────────────────── */
function ReposPage({ onSelectRepo, selectedRepo }) {
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => { fetchRepos(); }, []);

  const fetchRepos = async () => {
    setLoading(true);
    try {
      const data = await API.listRepos(1, 50);
      setRepos(data);
    } catch(e) { toast('Error',e.message,'error'); }
    finally { setLoading(false); }
  };

  const filtered = repos.filter(r=>r.full_name.toLowerCase().includes(search.toLowerCase())||r.description?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="page-content">
      <div style={{display:'flex',alignItems:'center',gap:16,marginBottom:24,flexWrap:'wrap'}}>
        <h2 style={{fontSize:22,fontWeight:800,flex:1}}>📁 Repositories</h2>
        <div className="form-input-icon" style={{width:260}}>
          <span className="icon">🔍</span>
          <input className="form-input" placeholder="Search repos…" value={search} onChange={e=>setSearch(e.target.value)} />
        </div>
        <button className="btn btn-secondary" onClick={fetchRepos}>🔄 Refresh</button>
      </div>
      {loading ? (
        <div style={{textAlign:'center',padding:60,color:'var(--text-muted)'}}>
          <div className="scan-spinner" style={{margin:'0 auto 16px'}}/>Loading repositories…
        </div>
      ) : (
        <div className="repo-grid">
          {filtered.map(repo=>(
            <div key={repo.id} className={`repo-card ${selectedRepo?.id===repo.id?'':''}` } onClick={()=>onSelectRepo(repo)}
              style={selectedRepo?.id===repo.id?{borderColor:'var(--primary)',background:'rgba(59,130,246,0.06)'}:{}}>
              <div className="repo-card-header">
                <span style={{fontSize:22}}>📦</span>
                <span className="repo-name">{repo.name}</span>
                <span className={repo.private?'repo-private':'repo-public'}>{repo.private?'Private':'Public'}</span>
              </div>
              {repo.description && <p className="repo-desc">{repo.description}</p>}
              <div className="repo-meta">
                {repo.language && <span><span className="repo-lang-dot" style={{background:API.getLangColor(repo.language)}}/>{repo.language}</span>}
                <span>⭐ {repo.stargazers_count}</span>
                <span>🍴 {repo.forks_count}</span>
                <span style={{marginLeft:'auto',fontSize:11}}>{repo.default_branch}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Scan Page ──────────────────────────────────────────── */
function ScanPage({ selectedRepo, user, onScanComplete }) {
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logLines, setLogLines] = useState([]);
  const [branch, setBranch] = useState('main');
  const [branches, setBranches] = useState([]);
  const [fileLimit, setFileLimit] = useState(50);
  const logRef = useRef(null);

  useEffect(()=>{
    if(selectedRepo) {
      API.listBranches(selectedRepo.owner.login, selectedRepo.name)
        .then(b=>{ setBranches(b); setBranch(selectedRepo.default_branch||'main'); })
        .catch(()=>{});
    }
  },[selectedRepo]);

  const addLog = (msg, type='info') => setLogLines(l=>[...l,{msg,type,t:Date.now()}]);

  const runScan = async () => {
    if (!selectedRepo) { toast('No Repo','Please select a repository first.','warning'); return; }
    setScanning(true); setProgress(0); setLogLines([]);
    try {
      addLog(`🔍 Fetching file tree for ${selectedRepo.full_name}@${branch}…`,'info');
      const tree = await API.getTree(selectedRepo.owner.login, selectedRepo.name, branch);
      const scannable = tree.tree.filter(f=>f.type==='blob'&&/\.(js|jsx|ts|tsx|py|php|rb|java|go|cs|env|json|yml|yaml|sh|html)$/.test(f.path));
      const limited = scannable.slice(0, fileLimit);
      addLog(`📂 Found ${scannable.length} files — scanning ${limited.length}`,'ok');

      const files = [];
      for (let i=0;i<limited.length;i++) {
        const f = limited[i];
        setProgress(Math.round((i/limited.length)*60));
        addLog(`  ↳ Reading ${f.path}`,'info');
        try {
          const data = await API.getFileContent(selectedRepo.owner.login, selectedRepo.name, f.path, branch);
          if (data.decoded) files.push({path:f.path, content:data.decoded});
        } catch(e) { addLog(`  ⚠ Skip ${f.path}: ${e.message}`,'warn'); }
        await new Promise(r=>setTimeout(r,80));
      }

      addLog(`\n🔬 Running security analysis on ${files.length} files…`,'info');
      setProgress(65);

      // Also fetch GitHub's own alerts
      const [ghAlerts, secretAlerts, depAlerts] = await Promise.allSettled([
        API.getCodeScanningAlerts(selectedRepo.owner.login, selectedRepo.name),
        API.getSecretScanningAlerts(selectedRepo.owner.login, selectedRepo.name),
        API.getDependabotAlerts(selectedRepo.owner.login, selectedRepo.name),
      ]);
      if (ghAlerts.value?.length) addLog(`  🚨 GitHub Code Scanning: ${ghAlerts.value.length} alert(s)`,'warn');
      if (secretAlerts.value?.length) addLog(`  🔑 Secret Scanning: ${secretAlerts.value.length} alert(s)`,'error');
      if (depAlerts.value?.length) addLog(`  📦 Dependabot: ${depAlerts.value.length} vulnerable dep(s)`,'warn');

      const results = await Analyzer.analyzeFiles(files, ({current,total,file})=>{
        setProgress(65+Math.round((current/total)*30));
        addLog(`  ✓ Analyzed ${file}`,'info');
      });

      setProgress(98);
      const summary = Analyzer.summarize(results);
      addLog(`\n✅ Scan complete! Found ${summary.total} issues (${summary.counts.critical||0} critical, ${summary.counts.high||0} high)`,'ok');
      addLog(`📊 Security Score: ${summary.score}/100 — Grade ${summary.grade}`, summary.score>=75?'ok':'error');
      setProgress(100);

      onScanComplete({ results, summary, files, repo: selectedRepo, branch,
        ghAlerts: ghAlerts.value||[], secretAlerts: secretAlerts.value||[], depAlerts: depAlerts.value||[] });
      toast('Scan Complete',`${summary.total} issues found · Grade ${summary.grade}`,'success');
    } catch(e) {
      addLog(`❌ Error: ${e.message}`,'error');
      toast('Scan Failed', e.message, 'error');
    } finally { setScanning(false); }
  };

  return (
    <div className="page-content">
      <h2 style={{fontSize:22,fontWeight:800,marginBottom:24}}>🔍 Scan Repository</h2>
      <div className="card" style={{marginBottom:24}}>
        <div className="card-header"><span>⚙️</span><div className="card-title">Scan Configuration</div></div>
        {!selectedRepo ? (
          <div style={{textAlign:'center',padding:24,color:'var(--text-muted)'}}>← Select a repository from the Repositories tab first</div>
        ) : (
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
            <div className="form-group">
              <label className="form-label">Repository</label>
              <input className="form-input" value={selectedRepo.full_name} readOnly />
            </div>
            <div className="form-group">
              <label className="form-label">Branch</label>
              <select className="form-select" value={branch} onChange={e=>setBranch(e.target.value)}>
                {branches.length ? branches.map(b=><option key={b.name}>{b.name}</option>)
                  : <option>{branch}</option>}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Max Files to Scan</label>
              <select className="form-select" value={fileLimit} onChange={e=>setFileLimit(+e.target.value)}>
                {[20,50,100,200,500].map(n=><option key={n}>{n}</option>)}
              </select>
            </div>
            <div style={{display:'flex',alignItems:'flex-end'}}>
              <button className={`btn btn-primary btn-lg w-full ${scanning?'btn-loading':''}`} onClick={runScan} disabled={scanning}>
                {scanning?'Scanning…':'🚀 Run Full Scan'}
              </button>
            </div>
          </div>
        )}
      </div>

      {(scanning || logLines.length>0) && (
        <div className="scan-progress">
          {scanning && <div className="scan-spinner"/>}
          <div>
            <div style={{fontSize:18,fontWeight:700,marginBottom:4}}>{scanning?'Scanning…':'Scan Complete'}</div>
            <div style={{color:'var(--text-secondary)',fontSize:13}}>{progress}% complete</div>
          </div>
          <div className="progress-bar-wrap" style={{width:'100%',maxWidth:500}}>
            <div className="progress-bar-fill" style={{width:`${progress}%`}}/>
          </div>
          <div className="scan-log" ref={logRef}>
            {logLines.map((l,i)=>(
              <div key={i} className={`scan-log-line ${l.type}`}>{l.msg}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Results Page ───────────────────────────────────────── */
function ResultsPage({ scanData, onGoFix }) {
  const [filter, setFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [expanded, setExpanded] = useState(null);

  if (!scanData) return (
    <div className="page-content" style={{textAlign:'center',paddingTop:80}}>
      <div style={{fontSize:64,marginBottom:16}}>🔍</div>
      <h3 style={{fontSize:22,marginBottom:8}}>No Scan Results Yet</h3>
      <p style={{color:'var(--text-secondary)'}}>Run a scan from the Scan tab to see results here.</p>
    </div>
  );

  const { summary, ghAlerts=[], secretAlerts=[], depAlerts=[] } = scanData;
  const { allIssues, counts, score, grade, fixable } = summary;

  const categories = ['all', ...new Set(allIssues.map(i=>i.category))];
  const severities = ['all','critical','high','medium','low','info'];
  const gradeColor = {A:'var(--green)',B:'var(--cyan)',C:'var(--yellow)',D:'var(--orange)',F:'var(--red)'};

  let displayed = allIssues;
  if (filter!=='all') displayed = displayed.filter(i=>i.severity===filter);
  if (catFilter!=='all') displayed = displayed.filter(i=>i.category===catFilter);

  return (
    <div className="page-content">
      <div style={{display:'flex',alignItems:'center',gap:16,marginBottom:24,flexWrap:'wrap'}}>
        <h2 style={{fontSize:22,fontWeight:800,flex:1}}>🛡️ Security Results</h2>
        <button className="btn btn-success" onClick={onGoFix}>🔧 Apply Fixes →</button>
      </div>

      {/* Score card */}
      <div className="card" style={{marginBottom:24,display:'flex',gap:24,alignItems:'center',flexWrap:'wrap'}}>
        <div style={{textAlign:'center',minWidth:80}}>
          <div style={{fontSize:56,fontWeight:900,lineHeight:1,color:gradeColor[grade]||'#fff'}}>{grade}</div>
          <div style={{fontSize:12,color:'var(--text-secondary)'}}>Grade</div>
        </div>
        <div style={{flex:1,minWidth:200}}>
          <div style={{fontSize:16,fontWeight:700,marginBottom:8}}>Security Score: {score}/100</div>
          <div style={{background:'var(--border)',borderRadius:99,height:8,overflow:'hidden',marginBottom:12}}>
            <div style={{height:'100%',width:`${score}%`,background:`linear-gradient(90deg,var(--primary),${gradeColor[grade]})`,borderRadius:99}}/>
          </div>
          <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
            {[['critical','🔴',counts.critical],['high','🟠',counts.high],['medium','🟡',counts.medium],['low','🟢',counts.low],['info','🔵',counts.info]].map(([s,e,c])=>(
              <span key={s} className={`severity-badge ${s}`}>{e} {c} {s}</span>
            ))}
          </div>
        </div>
        <div style={{textAlign:'right'}}>
          <div style={{fontSize:28,fontWeight:800,color:'var(--green)'}}>{fixable}</div>
          <div style={{fontSize:12,color:'var(--text-secondary)'}}>Auto-fixable</div>
        </div>
      </div>

      {/* GitHub Alerts */}
      {(ghAlerts.length>0||secretAlerts.length>0||depAlerts.length>0) && (
        <div className="card" style={{marginBottom:20,borderColor:'rgba(239,68,68,0.3)'}}>
          <div className="card-header"><span>🚨</span><div className="card-title">GitHub Security Alerts</div></div>
          <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
            {ghAlerts.length>0 && <span className="severity-badge critical">🔴 {ghAlerts.length} Code Scanning</span>}
            {secretAlerts.length>0 && <span className="severity-badge critical">🔑 {secretAlerts.length} Secrets Exposed</span>}
            {depAlerts.length>0 && <span className="severity-badge high">📦 {depAlerts.length} Vulnerable Deps</span>}
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{display:'flex',gap:12,marginBottom:16,flexWrap:'wrap',alignItems:'center'}}>
        <div className="tabs">
          {severities.map(s=>(
            <button key={s} className={`tab ${filter===s?'active':''}`} onClick={()=>setFilter(s)}>
              {s==='all'?'All':s.charAt(0).toUpperCase()+s.slice(1)}
              {s!=='all'&&<span style={{marginLeft:4,fontSize:11,opacity:0.7}}>{counts[s]||0}</span>}
            </button>
          ))}
        </div>
        <select className="form-select" style={{width:'auto'}} value={catFilter} onChange={e=>setCatFilter(e.target.value)}>
          {categories.map(c=><option key={c} value={c}>{c==='all'?'All Categories':c}</option>)}
        </select>
        <span style={{marginLeft:'auto',fontSize:13,color:'var(--text-muted)'}}>{displayed.length} shown</span>
      </div>

      <div className="issue-list">
        {displayed.length===0 ? (
          <div style={{textAlign:'center',padding:40,color:'var(--text-muted)'}}>No issues match the current filter 🎉</div>
        ) : displayed.map(issue=>(
          <div key={issue.id} className={`issue-card ${expanded===issue.id?'expanded':''}`}
            onClick={()=>setExpanded(expanded===issue.id?null:issue.id)}>
            <span className={`severity-badge ${issue.severity}`}>{issue.severity}</span>
            <div className="issue-meta">
              <div className="issue-title">{issue.title}</div>
              <div className="issue-desc">{issue.description}</div>
              <div className="issue-location">
                📄 {issue.file} · Line {issue.line}
                {issue.fixable && <span className="chip green" style={{marginLeft:8}}>⚡ Auto-fixable</span>}
                <span className="chip" style={{marginLeft:4}}>{issue.category}</span>
              </div>
              {expanded===issue.id && (
                <div className="issue-detail" onClick={e=>e.stopPropagation()}>
                  {issue.snippet && (
                    <div className="code-snippet">
                      <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:8}}>📄 {issue.file}:{issue.line}</div>
                      <code style={{color:'var(--red)'}}>{issue.snippet}</code>
                    </div>
                  )}
                  <div style={{background:'rgba(34,197,94,0.06)',border:'1px solid rgba(34,197,94,0.2)',borderRadius:'var(--radius-md)',padding:14}}>
                    <div style={{fontSize:13,fontWeight:700,color:'var(--green)',marginBottom:6}}>💡 How to Fix</div>
                    <pre style={{fontSize:12,fontFamily:'var(--font-mono)',whiteSpace:'pre-wrap',color:'var(--text-primary)'}}>{issue.fix}</pre>
                  </div>
                </div>
              )}
            </div>
            <span style={{color:'var(--text-muted)',fontSize:18,flexShrink:0}}>{expanded===issue.id?'▲':'▼'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Fixes Page ─────────────────────────────────────────── */
function FixesPage({ scanData }) {
  const [pushing, setPushing] = useState(false);
  const [fixedFiles, setFixedFiles] = useState(null);
  const [commitMsg, setCommitMsg] = useState('');
  const [pushed, setPushed] = useState(false);

  if (!scanData) return (
    <div className="page-content" style={{textAlign:'center',paddingTop:80}}>
      <div style={{fontSize:64,marginBottom:16}}>🔧</div>
      <h3>Run a scan first to see auto-fixes.</h3>
    </div>
  );

  const { summary, files, repo, branch } = scanData;
  const { allIssues, fixable } = summary;
  const autoFixable = allIssues.filter(i=>i.fixable&&i.autoFix);

  const preview = () => {
    const fixed = Analyzer.applyFixes(files, autoFixable);
    setFixedFiles(fixed.filter(f=>f.fixed));
    const msg = FixerMod.generateCommitMessage(fixed, summary);
    setCommitMsg(msg);
  };

  const pushToGitHub = async () => {
    if (!fixedFiles || fixedFiles.length===0) { toast('Nothing to push','No auto-fixable files.','warning'); return; }
    setPushing(true);
    try {
      const commit = await API.pushFixes(repo.owner.login, repo.name, branch, fixedFiles, commitMsg);
      toast('Pushed!', `Commit: ${commit.sha.substring(0,7)} — ${fixedFiles.length} files fixed`, 'success');
      setPushed(true);
    } catch(e) {
      toast('Push Failed', e.message, 'error');
    } finally { setPushing(false); }
  };

  const report = FixerMod.generateMarkdownReport(repo.full_name, branch, summary);

  return (
    <div className="page-content">
      <h2 style={{fontSize:22,fontWeight:800,marginBottom:24}}>🔧 Auto-Fix & Push to GitHub</h2>

      <div className="stats-grid" style={{marginBottom:24}}>
        <div className="stat-card"><div className="stat-icon green">⚡</div><div><div className="stat-value">{fixable}</div><div className="stat-label">Auto-Fixable</div></div></div>
        <div className="stat-card"><div className="stat-icon red">🔧</div><div><div className="stat-value">{allIssues.length-fixable}</div><div className="stat-label">Manual Required</div></div></div>
        <div className="stat-card"><div className="stat-icon blue">📁</div><div><div className="stat-value">{fixedFiles?.length||'—'}</div><div className="stat-label">Files Changed</div></div></div>
      </div>

      <div className="card" style={{marginBottom:20}}>
        <div className="card-header"><span>⚡</span><div className="card-title">Auto-Fixable Issues ({autoFixable.length})</div></div>
        {autoFixable.length===0 ? <p style={{color:'var(--text-muted)'}}>No auto-fixable issues found. All issues require manual review.</p>
          : autoFixable.slice(0,15).map(i=>(
            <div key={i.id} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderBottom:'1px solid var(--border)',fontSize:13}}>
              <span className={`severity-badge ${i.severity}`} style={{flexShrink:0}}>{i.severity}</span>
              <span style={{flex:1}}>{i.title}</span>
              <span style={{fontFamily:'var(--font-mono)',fontSize:11,color:'var(--text-muted)'}}>{i.file}:{i.line}</span>
            </div>
          ))
        }
        {autoFixable.length>15 && <div style={{marginTop:8,fontSize:12,color:'var(--text-muted)'}}>+ {autoFixable.length-15} more…</div>}
      </div>

      <div style={{display:'flex',gap:12,marginBottom:20,flexWrap:'wrap'}}>
        <button className="btn btn-secondary" onClick={preview}>👁️ Preview Fixes</button>
        {fixedFiles && (
          <button className={`btn btn-primary ${pushing?'btn-loading':''}`} onClick={pushToGitHub} disabled={pushing||pushed}>
            {pushed?'✅ Pushed!':pushing?'Pushing…':'🚀 Push Fixes to GitHub'}
          </button>
        )}
        <button className="btn btn-secondary" onClick={()=>{
          const blob=new Blob([report],{type:'text/markdown'});
          const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='codeguard-report.md';a.click();
        }}>📥 Download Report</button>
      </div>

      {fixedFiles && fixedFiles.length>0 && (
        <div className="card">
          <div className="card-header"><span>📝</span><div className="card-title">Commit Preview</div></div>
          <textarea className="form-textarea" value={commitMsg} onChange={e=>setCommitMsg(e.target.value)} style={{marginBottom:16}} rows={6}/>
          <div style={{fontSize:13,fontWeight:700,marginBottom:10}}>Files to be modified ({fixedFiles.length}):</div>
          {fixedFiles.map(f=>(
            <div key={f.path} style={{display:'flex',alignItems:'center',gap:8,padding:'8px 12px',background:'rgba(34,197,94,0.06)',border:'1px solid rgba(34,197,94,0.15)',borderRadius:'var(--radius-sm)',marginBottom:6,fontFamily:'var(--font-mono)',fontSize:12}}>
              <span style={{color:'var(--green)'}}>✚</span>{f.path} — {f.fixCount} fix(es)
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── VS Code Integration Page ───────────────────────────── */
function VSCodePage() {
  const [copied, setCopied] = useState('');
  const copy = (key, text)=>{ navigator.clipboard.writeText(text).then(()=>{ setCopied(key); setTimeout(()=>setCopied(''),2000); }); };

  const launchCmd = 'code --install-extension dbaeumer.vscode-eslint && code --install-extension ms-vscode.vscode-typescript-next';
  const vsSettings = JSON.stringify({"editor.formatOnSave":true,"editor.defaultFormatter":"esbenp.prettier-vscode","eslint.validate":["javascript","typescript"],"typescript.tsdk":"node_modules/typescript/lib","editor.codeActionsOnSave":{"source.fixAll.eslint":true}},null,2);

  return (
    <div className="page-content">
      <h2 style={{fontSize:22,fontWeight:800,marginBottom:24}}>💻 VS Code Integration</h2>
      <div className="vscode-panel" style={{marginBottom:24}}>
        <svg className="vscode-logo" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M74.5 6.5L37 40.5L15.5 24 6 30l23 20L6 70l9.5 6L37 59.5l37.5 34 12.5-6.5V13L74.5 6.5z" fill="#007ACC"/>
        </svg>
        <div>
          <div style={{fontSize:18,fontWeight:800,marginBottom:6}}>Connect CodeGuard with VS Code</div>
          <p style={{color:'var(--text-secondary)',fontSize:14}}>Install recommended extensions and apply optimal settings for security-aware development.</p>
        </div>
      </div>

      {[{
        title:'1. Install Extensions', key:'ext', code: launchCmd,
        desc:'Run in your terminal to install ESLint and TypeScript next extensions.',
      },{
        title:'2. VS Code Settings (.vscode/settings.json)', key:'set', code: vsSettings,
        desc:'Add to your project\'s .vscode/settings.json for auto-fix on save.',
      },{
        title:'3. Open Repo in VS Code', key:'open', code: 'code C:\\Users\\HP\\r\\codeguard',
        desc:'Open the CodeGuard project directly in VS Code.',
      }].map(item=>(
        <div key={item.key} className="card" style={{marginBottom:16}}>
          <div className="card-header">
            <div className="card-title">{item.title}</div>
            <button className="btn btn-secondary btn-sm" onClick={()=>copy(item.key, item.code)}>
              {copied===item.key?'✅ Copied!':'📋 Copy'}
            </button>
          </div>
          <p style={{fontSize:13,color:'var(--text-secondary)',marginBottom:12}}>{item.desc}</p>
          <div className="terminal-preview">
            <pre style={{whiteSpace:'pre-wrap',fontSize:12,color:'#ce9178'}}>{item.code}</pre>
          </div>
        </div>
      ))}

      <div className="card" style={{borderColor:'rgba(59,130,246,0.3)'}}>
        <div className="card-header"><span>📱</span><div className="card-title">Run on Other Platforms</div></div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12}}>
          {[['🌐','Web Browser','Open index.html directly in Chrome/Firefox/Edge'],['🪟','Windows App','Package with Electron: npm i -g electron'],['🤖','Android App','Wrap with Capacitor: npx cap add android'],['🍎','iOS App','Wrap with Capacitor: npx cap add ios']].map(([icon,name,desc])=>(
            <div key={name} style={{background:'rgba(255,255,255,0.03)',border:'1px solid var(--border)',borderRadius:'var(--radius-md)',padding:16}}>
              <div style={{fontSize:28,marginBottom:8}}>{icon}</div>
              <div style={{fontWeight:700,fontSize:14,marginBottom:4}}>{name}</div>
              <div style={{fontSize:12,color:'var(--text-secondary)'}}>{desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Settings Page ──────────────────────────────────────── */
function SettingsPage({ user }) {
  return (
    <div className="page-content">
      <h2 style={{fontSize:22,fontWeight:800,marginBottom:24}}>⚙️ Settings</h2>
      <div className="card" style={{marginBottom:16}}>
        <div className="card-header"><span>👤</span><div className="card-title">GitHub Account</div></div>
        {user && <div style={{display:'flex',alignItems:'center',gap:14}}>
          <img src={user.avatar_url} alt="" style={{width:56,height:56,borderRadius:'50%'}}/>
          <div>
            <div style={{fontWeight:700,fontSize:16}}>{user.name||user.login}</div>
            <div style={{color:'var(--text-secondary)',fontSize:13}}>{user.email||'@'+user.login}</div>
            <div style={{marginTop:6}}><span className="chip green">✅ Connected</span></div>
          </div>
        </div>}
      </div>
      <div className="card" style={{marginBottom:16}}>
        <div className="card-header"><span>🛡️</span><div className="card-title">Analysis Rules</div></div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
          {[['Security Rules',`${window.CodeAnalyzer.SECURITY_RULES.length} active`,'green'],['Bug Rules',`${window.CodeAnalyzer.BUG_RULES.length} active`,'blue'],['Quality Rules',`${window.CodeAnalyzer.QUALITY_RULES.length} active`,'purple']].map(([name,val,cls])=>(
            <div key={name} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px 16px',background:'rgba(255,255,255,0.03)',borderRadius:'var(--radius-md)',border:'1px solid var(--border)'}}>
              <span style={{fontSize:14,fontWeight:600}}>{name}</span>
              <span className={`chip ${cls}`}>{val}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Main App ───────────────────────────────────────────── */
function App() {
  const [toasts, setToasts] = useState([]);
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [selectedRepo, setSelectedRepo] = useState(null);
  const [scanData, setScanData] = useState(null);
  const [lastScanned, setLastScanned] = useState(null);
  _setToasts = setToasts;

  // Persist token
  useEffect(()=>{
    const saved = localStorage.getItem('cg_token');
    const savedUser = localStorage.getItem('cg_user');
    if (saved && savedUser) {
      API.setToken(saved);
      try { setUser(JSON.parse(savedUser)); } catch(e) {}
    }
  },[]);

  const handleConnect = (u) => {
    setUser(u);
    localStorage.setItem('cg_token', API.getToken());
    localStorage.setItem('cg_user', JSON.stringify(u));
    setPage('repos');
  };

  const handleDisconnect = () => {
    setUser(null); API.setToken(null);
    localStorage.removeItem('cg_token'); localStorage.removeItem('cg_user');
    setScanData(null); setSelectedRepo(null); setPage('dashboard');
  };

  const handleSelectRepo = (repo) => {
    setSelectedRepo(repo);
    setPage('scan');
    toast('Repo Selected', repo.full_name, 'info');
  };

  const handleScanComplete = (data) => {
    setScanData(data);
    setLastScanned(new Date().toLocaleString());
    setPage('results');
  };

  if (!user) return (
    <>
      <div className="bg-animated"/><div className="grid-overlay"/>
      <AuthPage onConnect={handleConnect}/>
      <ToastContainer toasts={toasts}/>
    </>
  );

  const issueCount = scanData?.summary?.counts ? Object.values(scanData.summary.counts).reduce((a,b)=>a+b,0) : 0;

  const pages = {
    dashboard: <DashboardPage user={user} summary={scanData?.summary} repoCount={0} lastScanned={lastScanned} onScan={()=>setPage('scan')}/>,
    repos:     <ReposPage onSelectRepo={handleSelectRepo} selectedRepo={selectedRepo}/>,
    scan:      <ScanPage selectedRepo={selectedRepo} user={user} onScanComplete={handleScanComplete}/>,
    results:   <ResultsPage scanData={scanData} onGoFix={()=>setPage('fixes')}/>,
    fixes:     <FixesPage scanData={scanData}/>,
    vscode:    <VSCodePage/>,
    settings:  <SettingsPage user={user}/>,
  };

  const titles = {dashboard:'Dashboard',repos:'Repositories',scan:'Scan & Analyze',results:'Security Results',fixes:'Auto-Fix & Push',vscode:'VS Code Integration',settings:'Settings'};

  return (
    <>
      <div className="bg-animated"/><div className="grid-overlay"/>
      <div className="app-wrapper">
        <Sidebar page={page} setPage={setPage} user={user} issueCount={issueCount} onDisconnect={handleDisconnect}/>
        <div className="main-content">
          <div className="topbar">
            <div className="topbar-title">{titles[page]}<span>{selectedRepo&&`/ ${selectedRepo.name}`}</span></div>
            {selectedRepo && <span className="chip blue">📦 {selectedRepo.name}</span>}
          </div>
          {pages[page]}
        </div>
      </div>
      <ToastContainer toasts={toasts}/>
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
