import { useEffect, useMemo, useState } from 'react';
import { Activity, BadgePercent, BriefcaseBusiness, Building2, Check, ClipboardList, FileText, Gauge, LogOut, MapPinned, Menu, Plus, RefreshCw, ShieldCheck, Users, Wallet, X, Search, CalendarDays, Eye, UserRoundCog, ClipboardCheck } from 'lucide-react';

type Role = 'Administrateur'|'Superviseur';
type Item = Record<string, any>;
const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/v1';

function readToken(){ return sessionStorage.getItem('bo_token') || ''; }
async function request(path:string, method='GET', body?:any){
  const token=readToken();
  const response=await fetch(`${API}${path}`,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await response.json().catch(()=>({message:'Réponse serveur illisible'}));
  if(!response.ok) throw new Error(data.message || `Erreur HTTP ${response.status}`);
  return data;
}
const rows=(data:any):Item[]=>Array.isArray(data)?data:(data?.donnees||data?.data||[]);
const money=(n:any)=>`${Number(n||0).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})} TND`;
const date=(d:any)=>d?new Date(d).toLocaleDateString('fr-FR'):'—';

export default function App(){
 const [role,setRole]=useState<Role|null>(null),[token,setToken]=useState(readToken()),[page,setPage]=useState('dashboard'),[data,setData]=useState<any>({}),[loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[mobileNav,setMobileNav]=useState(false);
 const [form,setForm]=useState<any>({});
 const admin=role==='Administrateur';
 const nav=useMemo(()=>[
  {id:'dashboard',label:'Vue générale',icon:Gauge},
  ...(admin?[{id:'offres',label:'Offres & tarifs',icon:Wallet},{id:'promotions',label:'Promotions',icon:BadgePercent},{id:'gestionnaires',label:'Gestionnaires',icon:Users},{id:'superviseurs',label:'Superviseurs',icon:ShieldCheck},{id:'audit',label:'Journal d’audit',icon:ClipboardList}]:[{id:'equipe',label:'Mon équipe',icon:Users},{id:'reconciliation',label:'Réconciliation',icon:ClipboardCheck}]),
  {id:'candidatures',label:'Candidatures',icon:FileText},
  {id:'demandes',label:'Demandes',icon:BriefcaseBusiness},
  {id:'affectations',label:'Affectations exceptionnelles',icon:Activity},
  {id:'zones',label:'Zones & saturation',icon:MapPinned},
 ],[admin]);
 async function load(){ if(!role)return; setLoading(true);setError('');try{
   if(page==='dashboard') setData(await request('/backoffice/dashboard'));
   else if(page==='offres') setData(rows(await request('/types-abonnement?taille=100')));
   else if(page==='promotions') setData(await request('/backoffice/promotions'));
   else if(page==='gestionnaires'||page==='equipe'||page==='reconciliation') setData(rows(await request('/backoffice/gestionnaires?taille=100')));
   else if(page==='superviseurs') setData(await request('/backoffice/superviseurs'));
   else if(page==='candidatures') setData(rows(await request('/backoffice/candidatures?taille=100')));
   else if(page==='demandes') setData(rows(await request('/backoffice/demandes?taille=100')));
   else if(page==='affectations') setData(rows(await request('/backoffice/affectations-exceptionnelles?taille=100')));
   else if(page==='zones') setData(await request('/backoffice/zones'));
   else if(page==='audit') setData(rows(await request('/audit?taille=100')));
 }catch(e:any){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[page,role]);
 async function login(email:string,password:string){setError('');try{
   const result=await request('/auth/login','POST',{email,password});
   // Correction (bug signalé) — le back-office acceptait n'importe quel rôle renvoyé par
   // /auth/login et l'affichait par défaut comme "Superviseur" (role!=='Administrateur'),
   // y compris pour un compte Bénéficiaire ou Gestionnaire (comptes mobile uniquement) : la
   // session démarrait avec un habillage trompeur, puis chaque appel /backoffice/* échouait
   // en 403 sans que l'utilisateur comprenne pourquoi. On refuse désormais explicitement ici,
   // avant même de stocker le jeton, tout rôle qui n'a pas accès au back-office.
   if(result.role!=='Administrateur'&&result.role!=='Superviseur'){
     setError(`Ce compte (${result.role}) n'a pas accès au back-office. Les comptes Bénéficiaire et Gestionnaire se connectent depuis l'application mobile.`);
     return;
   }
   sessionStorage.setItem('bo_token',result.token);setToken(result.token);setRole(result.role as Role);setPage('dashboard')
 }catch(e:any){setError(e.message)}}
 function logout(){sessionStorage.removeItem('bo_token');setToken('');setRole(null);setData({})}
 // Correction (bug confirmé) — changer de page appelait seulement setPage(), et React réaffichait
 // aussitôt le nouveau composant (ex. Offers) AVEC LES DONNÉES DE L'ANCIENNE PAGE (ex. l'objet
 // du dashboard), le temps que l'effet [page,role] déclenche load() et bascule loading à true.
 // Chaque composant de page suppose que `data` est déjà dans la forme attendue pour LUI (un
 // tableau, pour la plupart), d'où `(data||[]).map is not a function` et un écran blanc dès le
 // clic. On force désormais `loading` à true dans le même clic que setPage, pour que le rendu
 // affiche le spinner (et jamais la page avec des données d'une autre forme) le temps que load()
 // ramène les bonnes données.
 function irVersPage(p:string){setLoading(true);setPage(p)}
 async function action(path:string,method='POST',body?:any,success='Opération effectuée avec succès'){try{await request(path,method,body);setNotice(success);setForm({});await load()}catch(e:any){setError(e.message)}}
 if(!role||!token)return <Login onLogin={login} error={error}/>;
 const current=nav.find(n=>n.id===page);
 return <div className="shell">
  <aside className={`sidebar ${mobileNav?'open':''}`}><div className="brand"><div className="brandmark">Ax</div><div><b>ABONEX</b><small>BACK-OFFICE</small></div></div><div className="workspace"><span className="dot"/> ENVIRONNEMENT DE TEST</div><div className="navlabel">ESPACE DE TRAVAIL</div><nav>{nav.map(n=><button key={n.id} className={page===n.id?'navitem active':'navitem'} onClick={()=>{irVersPage(n.id);setMobileNav(false)}}><n.icon size={18}/><span>{n.label}</span>{page===n.id&&<i/>}</button>)}</nav><div className="sidebottom"><div className="profile"><div className="avatar">{admin?'AD':'SU'}</div><div><b>{admin?'Administrateur':'Superviseur'}</b><small>Accès de démonstration</small></div><button title="Déconnexion" onClick={logout}><LogOut size={17}/></button></div><small className="version">Abonex · v1.0</small></div></aside>
  <main className="main"><header className="topbar"><button className="iconbtn mobilemenu" onClick={()=>setMobileNav(!mobileNav)}><Menu/></button><div className="crumb">Back-office <span>/</span> <b>{current?.label||'Vue générale'}</b></div><div className="topright"><span className="rolepill"><ShieldCheck size={14}/>{role}</span><button className="iconbtn" onClick={load} title="Actualiser"><RefreshCw size={17}/></button><div className="avatar smallavatar">{admin?'AD':'SU'}</div></div></header>
  <section className="content"><div className="pagehead"><div><div className="eyebrow">PILOTAGE & ADMINISTRATION</div><h1>{current?.label||'Vue générale'}</h1><p>{pageDescription(page,admin)}</p></div><div className="headactions"><span className="live"><i/> API connectée</span></div></div>
   {error&&<div className="alert error"><X size={17}/>{error}<button onClick={()=>setError('')}>Fermer</button></div>}{notice&&<div className="alert success"><Check size={17}/>{notice}<button onClick={()=>setNotice('')}>Fermer</button></div>}
   {loading?<div className="loading"><span className="spinner"/>Chargement des données…</div>:<>
    {page==='dashboard'&&<Dashboard data={data} admin={admin} go={irVersPage}/>}
    {page==='offres'&&<Offers data={data} form={form} setForm={setForm} action={action}/>}
    {page==='promotions'&&<Promotions data={data} form={form} setForm={setForm} action={action}/>}
    {(page==='gestionnaires'||page==='equipe')&&<Managers data={data} admin={admin} form={form} setForm={setForm} action={action}/>}
    {page==='superviseurs'&&<Supervisors data={data} action={action}/>}
    {page==='candidatures'&&<Applications data={data} action={action}/>}
    {page==='demandes'&&<Requests data={data} action={action} admin={admin}/>}
    {page==='affectations'&&<Assignments data={data} action={action}/>}
    {page==='zones'&&<Zones data={data} action={action} admin={admin}/>}
    {page==='audit'&&<Audit data={data}/>}{page==='reconciliation'&&<Reconciliation data={data} action={action}/>}
   </>}
   <footer>© {new Date().getFullYear()} Module Gestion des Abonnements <span>•</span> Conforme au périmètre fonctionnel du rapport</footer>
  </section></main>
 </div>
}
function pageDescription(p:string,admin:boolean){const m:any={dashboard:'Synthèse opérationnelle et indicateurs clés de votre périmètre.',offres:'Configurez les types d’abonnement, leurs avantages et leur tarification.',promotions:'Créez et suivez les campagnes promotionnelles.',gestionnaires:'Administration des comptes, régions et portefeuilles des gestionnaires.',equipe:'Suivi des gestionnaires rattachés à votre supervision.',superviseurs:'Consultez les superviseurs et leurs équipes.',candidatures:'Examinez les candidatures, scores et décisions de validation.',demandes:'Suivi des demandes d’abonnement et réaffectation opérationnelle.',affectations:'Arbitrage des affectations exceptionnelles en attente.',zones:'Référentiel géographique, capacité et signalement de saturation.',audit:'Traçabilité des opérations sensibles : acteur, action, date et motif.',reconciliation:'Contrôlez les encaissements hors ligne et lancez la réconciliation quotidienne de votre équipe.'};return m[p]||''}

function Login({onLogin,error}:{onLogin:(email:string,password:string)=>void,error:string}){
 const [mode,setMode]=useState<'login'|'register'>('login');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('');
 const [role,setRole]=useState<Role>('Superviseur'),[invite,setInvite]=useState('');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function register(){
  setBusy(true);setMessage('');
  try{
   const response=await fetch(`${API}/auth/register`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,name,role,adminInviteCode:invite})});
   const data=await response.json().catch(()=>({message:'Réponse serveur illisible'}));
   if(!response.ok)throw new Error(data.message||'Création impossible');
   setMessage(data.message||'Compte créé. Connectez-vous.');
   setMode('login');setPassword('');setInvite('');
  }catch(e:any){setMessage(e.message)}finally{setBusy(false)}
 }
 return <div className="loginwrap">
  <div className="loginleft"><div className="brand light"><div className="brandmark">GA</div><div><b>GESTION</b><small>ABONNEMENTS</small></div></div>
   <div className="loginhero"><div className="eyebrow">PLATEFORME DE PILOTAGE</div><h1>Gérez vos abonnements.<br/><em>Pilotez votre réseau.</em></h1><p>Un espace centralisé pour administrer les offres, accompagner les gestionnaires et superviser les opérations.</p><div className="herofoot"><span><ShieldCheck size={16}/> Accès sécurisé</span><span><Activity size={16}/> Suivi opérationnel</span></div></div>
   <div className="loginlegal">ITDEV Space · Module Gestion des Abonnements</div>
  </div>
  <div className="loginright"><div className="loginbox">
   <div className="eyebrow">{mode==='login'?'ESPACE SÉCURISÉ':'NOUVEAU PROFIL'}</div>
   <h2>{mode==='login'?'Connexion au back-office':'Créer votre compte'}</h2>
   <p className="muted">{mode==='login'?'Saisissez les identifiants associés à votre compte.':'Complétez les informations pour enregistrer votre compte.'}</p>
   <div className="auth-tabs"><button className={mode==='login'?'selected':''} onClick={()=>{setMode('login');setMessage('')}}>Se connecter</button><button className={mode==='register'?'selected':''} onClick={()=>{setMode('register');setMessage('')}}>Créer un compte</button></div>
   {mode==='register'&&<label>Nom complet<input value={name} onChange={e=>setName(e.target.value)} placeholder="Votre nom et prénom" autoComplete="name"/></label>}
   <label>Adresse e-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nom@entreprise.com" autoComplete="email"/></label>
   <label>Mot de passe<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='register'?'8 caractères minimum':'Votre mot de passe'} autoComplete={mode==='login'?'current-password':'new-password'}/></label>
   {mode==='register'&&<>
    <label>Type de compte<select value={role} onChange={e=>setRole(e.target.value as Role)}><option value="Superviseur">Superviseur</option><option value="Administrateur">Administrateur</option></select></label>
    {role==='Administrateur'&&<label>Code d’invitation administrateur<input type="password" value={invite} onChange={e=>setInvite(e.target.value)} placeholder="Code fourni par l’administrateur système"/></label>}
    <p className="auth-hint">Les comptes administrateur nécessitent un code d’invitation configuré sur le serveur.</p>
   </>}
   {error&&mode==='login'&&<div className="alert error">{error}</div>}
   {message&&<div className={`alert ${message.toLowerCase().includes('créé')?'success':'error'}`}>{message}</div>}
   {mode==='login'?<button className="auth-submit" disabled={busy||!email.trim()||!password} onClick={()=>onLogin(email,password)}>{busy?'Vérification…':'SE CONNECTER'} <span>→</span></button>
   :<button className="auth-submit" disabled={busy||!email.trim()||!password||!name.trim()||password.length<8} onClick={register}>{busy?'Création…':'CRÉER LE COMPTE'} <span>→</span></button>}
   <div className="loginseed">Accès réservé aux comptes enregistrés. Aucun accès automatique ou identifiant de démonstration n’est accepté.</div>
  </div></div>
 </div>
}
function Stat({label,value,icon:Icon,sub}:{label:string,value:any,icon:any,sub:string}){return <div className="stat"><div className="stathead"><span>{label}</span><div><Icon size={18}/></div></div><strong>{value??'—'}</strong><small>{sub}</small></div>}
function Dashboard({data,admin,go}:{data:any,admin:boolean,go:(p:string)=>void}){
 const k=data.indicateurs||{};
 const cards=admin?[
  ['Gestionnaires',k.nbGestionnaires,Users,'Réseau global'],['Superviseurs',k.nbSuperviseurs,ShieldCheck,'Équipes encadrées'],['Stagiaires',k.nbStagiaires,UserRoundCog,'En parcours probatoire'],['Candidatures',k.nbCandidatures,FileText,'Dossiers reçus'],['Demandes',k.nbDemandes,BriefcaseBusiness,'Toutes les demandes'],['Abonnements actifs',k.nbAbonnementsActifs,Activity,'En cours'],['Paiements en attente',k.nbPaiementsEnAttente,Wallet,'À contrôler'],['Offres actives',k.nbOffres,ClipboardList,'Catalogue commercial'],['Zones',k.nbZones,MapPinned,'Couverture terrain']
 ]:[
  ['Gestionnaires',k.nbGestionnaires,Users,'Votre équipe'],['Stagiaires',k.nbStagiaires,UserRoundCog,'À accompagner'],['Candidatures',k.nbCandidatures,FileText,'Dossiers suivis'],['Demandes',k.nbDemandes,BriefcaseBusiness,'Périmètre de l’équipe'],['Abonnements actifs',k.nbAbonnementsActifs,Activity,'Bénéficiaires actifs'],['Paiements en attente',k.nbPaiementsEnAttente,Wallet,'À réconcilier'],['Zones',k.nbZones,MapPinned,'Couverture terrain']
 ];
 return <>
  <div className="dashboard-intro"><div><span className="eyebrow">INDICATEURS EN TEMPS RÉEL</span><h2>{admin?'Vue globale de la plateforme':'Pilotage de votre équipe'}</h2><p>{admin?'Suivez les performances, les ressources et les opérations du module.':'Suivez les dossiers, les gestionnaires et les encaissements de votre périmètre.'}</p></div><div className="dashboard-date"><CalendarDays size={16}/>{new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})}</div></div>
  <div className="statsgrid extended-stats">{cards.map(([label,value,Icon,sub]:any)=><Stat key={label} label={label} value={value??0} icon={Icon} sub={sub}/>)}</div>
  <div className="dashgrid"><div className="panel"><div className="paneltitle"><div><h3>Demandes récentes</h3><p>Dernières demandes enregistrées dans votre périmètre</p></div><button className="textbtn" onClick={()=>go('demandes')}>Tout voir →</button></div><Table headers={['Bénéficiaire','Offre','Montant','Statut','Date']} data={(data.demandesRecentes||[]).map((x:Item)=>[x.beneficiaireId?.slice(0,12)+'…',x.typeAbonnement?.nom,money(x.montantFinal),<Pill value={x.statut}/>,date(x.dateCreation)])}/></div>
   <div className="panel"><div className="paneltitle"><div><h3>Candidatures récentes</h3><p>État d’avancement et score de présélection</p></div><button className="textbtn" onClick={()=>go('candidatures')}>Examiner →</button></div>{(data.candidaturesRecentes||[]).length?(data.candidaturesRecentes||[]).map((x:Item)=><div className="activityrow" key={x.id}><div className="activityicon"><FileText size={17}/></div><div><b>Dossier {x.id.slice(0,8)}</b><small>Score : {x.scoreGlobal??'En cours'} / 100 · {date(x.dateDepot)}</small></div><Pill value={x.statut}/></div>):<Empty text="Aucune candidature récente."/>}</div>
  </div>
  <div className="panel payment-panel"><div className="paneltitle"><div><h3>Activité des encaissements</h3><p>Derniers paiements enregistrés</p></div>{!admin&&<button className="textbtn" onClick={()=>go('reconciliation')}>Ouvrir la réconciliation →</button>}</div>{(data.paiementsRecents||[]).length?<Table headers={['Paiement','Demande','Montant','Mode','Confirmation','Date']} data={(data.paiementsRecents||[]).map((x:Item)=>[x.id?.slice(0,10),x.demandeAbonnementId?.slice(0,10),money(x.montant),x.methode,<Pill value={x.statutConfirmation}/>,date(x.dateEncaissement)])}/>:<Empty text="Aucun encaissement récent."/>}</div>
  <div className="quickgrid"><button onClick={()=>go(admin?'offres':'equipe')}><Wallet/><b>{admin?'Configurer les offres':'Voir mon équipe'}</b><span>Accéder au module →</span></button><button onClick={()=>go('affectations')}><Activity/><b>Affectations exceptionnelles</b><span>Consulter et arbitrer →</span></button><button onClick={()=>go('zones')}><MapPinned/><b>Zones & saturation</b><span>Suivre la capacité terrain →</span></button></div>
 </>;
}
function cellText(value:any):string{
 if(value===null||value===undefined)return '';
 if(typeof value==='string'||typeof value==='number')return String(value);
 if(Array.isArray(value))return value.map(cellText).join(' ');
 if(value?.props?.children)return cellText(value.props.children);
 return '';
}
function Table({headers,data}:{headers:string[],data:any[][]}){
 const [query,setQuery]=useState('');
 const filtered=useMemo(()=>data.filter(row=>!query.trim()||row.some(cell=>cellText(cell).toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr')))),[data,query]);
 return <div className="table-area"><div className="table-toolbar"><label className="table-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher dans ce tableau…"/></label><span>{filtered.length} résultat{filtered.length>1?'s':''}</span></div><div className="tablewrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{filtered.length?filtered.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c??'—'}</td>)}</tr>):<tr><td colSpan={headers.length} className="emptycell">{data.length?'Aucun résultat pour cette recherche.':'Aucune donnée disponible.'}</td></tr>}</tbody></table></div></div>
}
function Pill({value}:{value:any}){const v=String(value??'Inconnu');const good=['Actif','Validee','Valide','Certifie','Confirmee','Payee'].includes(v);const warn=['EnAttente','EnPrefiltrage','Stagiaire','EnCours','A traiter'].includes(v);return <span className={`pill ${good?'good':warn?'warn':'neutral'}`}>{v.replaceAll('_',' ')}</span>}
function Empty({text}:{text:string}){return <div className="empty">{text}</div>}
function Field({label,children}:{label:string,children:any}){return <label className="field"><span>{label}</span>{children}</label>}
function Offers({data,form,setForm,action}:any){
 const [editing,setEditing]=useState<Item|null>(null);
 const beginEdit=(x:Item)=>{setEditing(x);setForm({nom:x.nom,description:x.description||'',avantages:(x.avantages||[]).join('\n'),duree:x.duree,essaiGratuitJours:x.essaiGratuitJours||''})};
 const submit=(e:any)=>{e.preventDefault();const payload={...form,avantages:String(form.avantages||'').split('\n').map((v:string)=>v.trim()).filter(Boolean),essaiGratuitJours:form.essaiGratuitJours?Number(form.essaiGratuitJours):undefined};if(editing)action(`/types-abonnement/${editing.id}`,'PATCH',payload,'Offre mise à jour');else action('/types-abonnement','POST',{...payload,prixInitial:{montant:Number(form.prixInitial),devise:'TND'}},'Offre créée');setEditing(null)};
 return <div className="twocol"><div className="panel"><div className="paneltitle"><div><h3>Catalogue des offres</h3><p>Offres actives, avantages, durée et historique tarifaire</p></div><div className="panel-kpi"><b>{(data||[]).length}</b><span>offres</span></div></div><Table headers={['Offre','Durée','Tarif actuel','Essai','Avantages','Statut','Actions']} data={(data||[]).map((x:Item)=>[<b>{x.nom}</b>,x.duree,money(x.historiquePrix?.[0]?.montant),x.essaiGratuitJours?`${x.essaiGratuitJours} jours`:'—',(x.avantages||[]).length,<Pill value={x.statut}/>,<div className="actions"><button className="mini" onClick={()=>beginEdit(x)}>Modifier</button><button className="mini" onClick={()=>{const montant=window.prompt('Nouveau tarif en TND :');if(montant!==null&&montant.trim()!==''&&Number(montant)>0)action(`/types-abonnement/${x.id}/prix`,'POST',{montant:Number(montant),devise:'TND'},'Nouveau tarif enregistré dans l’historique')}}>Tarif</button><button className="mini reject" onClick={()=>action(`/types-abonnement/${x.id}/archiver`,'POST',{},'Offre archivée')}>Archiver</button></div>])}/></div>
 <div className="panel formpanel"><h3><Plus size={18}/>{editing?'Modifier l’offre':'Nouvelle offre'}</h3><p>{editing?'UC-02 · Modification des paramètres commerciaux':'UC-01 · Création d’un type d’abonnement'}</p><form onSubmit={submit}><Field label="Nom commercial"><input required maxLength={80} value={form.nom||''} onChange={e=>setForm({...form,nom:e.target.value})} placeholder="Ex. Premium"/></Field><Field label="Description"><textarea required value={form.description||''} onChange={e=>setForm({...form,description:e.target.value})}/></Field><Field label="Avantages (un par ligne)"><textarea required value={form.avantages||''} onChange={e=>setForm({...form,avantages:e.target.value})} placeholder={'Support prioritaire\nAccès illimité'}/></Field><div className="formrow"><Field label="Durée"><select value={form.duree||'Mensuel'} onChange={e=>setForm({...form,duree:e.target.value})}><option>Mensuel</option><option>Trimestriel</option><option>Annuel</option></select></Field><Field label="Essai gratuit (jours)"><input type="number" min="1" value={form.essaiGratuitJours||''} onChange={e=>setForm({...form,essaiGratuitJours:e.target.value?Number(e.target.value):undefined})}/></Field></div>{!editing&&<Field label="Prix initial (TND)"><input type="number" min="0" step="0.01" required value={form.prixInitial||''} onChange={e=>setForm({...form,prixInitial:e.target.value})}/></Field>}<div className="actions"><button className="primary" type="submit">{editing?'Enregistrer les modifications':'Créer l’offre'}</button>{editing&&<button type="button" className="mini" onClick={()=>{setEditing(null);setForm({})}}>Annuler</button>}</div></form><div className="note">Chaque changement de tarif doit passer par l’action « Tarif » afin de conserver l’historique des prix.</div></div></div>
}
function Promotions({data,form,setForm,action}:any){return <div className="twocol"><div className="panel"><div className="paneltitle"><div><h3>Campagnes promotionnelles</h3><p>Conditions et périodes de validité</p></div></div><Table headers={['Code','Remise','Valeur','Début','Fin','Portée']} data={(data||[]).map((x:Item)=>[x.codePromo||'Sans code',x.typeRemise,x.typeRemise==='Pourcentage'?`${x.valeur}%`:money(x.valeur),date(x.dateDebut),date(x.dateFin),x.portee])}/></div><div className="panel formpanel"><h3><BadgePercent size={18}/> Créer une promotion</h3><p>UC-04 · Paramétrage d’une remise</p><form onSubmit={e=>{e.preventDefault();action('/promotions','POST',{...form,valeur:Number(form.valeur),dateDebut:new Date(form.dateDebut).toISOString(),dateFin:new Date(form.dateFin).toISOString()},'Promotion créée')}}><div className="formrow"><Field label="Type de remise"><select value={form.typeRemise||'Pourcentage'} onChange={e=>setForm({...form,typeRemise:e.target.value})}><option>Pourcentage</option><option>MontantFixe</option></select></Field><Field label="Valeur"><input required type="number" min="0.01" step="0.01" value={form.valeur||''} onChange={e=>setForm({...form,valeur:e.target.value})}/></Field></div><Field label="Code promo (facultatif)"><input value={form.codePromo||''} onChange={e=>setForm({...form,codePromo:e.target.value})}/></Field><div className="formrow"><Field label="Date de début"><input type="date" required value={form.dateDebut||''} onChange={e=>setForm({...form,dateDebut:e.target.value})}/></Field><Field label="Date de fin"><input type="date" required value={form.dateFin||''} onChange={e=>setForm({...form,dateFin:e.target.value})}/></Field></div><Field label="Condition"><select value={form.conditionApplication||'PremiereSouscription'} onChange={e=>setForm({...form,conditionApplication:e.target.value})}><option value="PremiereSouscription">Première souscription</option><option value="OperationLimitee">Opération limitée</option><option value="PalierFidelite">Palier fidélité</option></select></Field>{form.conditionApplication==='PalierFidelite'&&<Field label="Palier requis"><select value={form.palierFideliteRequis||'Bronze'} onChange={e=>setForm({...form,palierFideliteRequis:e.target.value})}><option>Bronze</option><option>Argent</option><option>Or</option></select></Field>}<Field label="Portée"><select value={form.portee||'Nationale'} onChange={e=>setForm({...form,portee:e.target.value})}><option>Nationale</option><option>Ciblee</option></select></Field><button className="primary">Créer la promotion</button></form></div></div>}
function Managers({data,admin,form,setForm,action}:any){
 const [mentoring,setMentoring]=useState<Item|null>(null),[mentoringLoading,setMentoringLoading]=useState(false);
 async function showMentoring(x:Item){setMentoringLoading(true);setMentoring({identite:x.identite,loading:true});try{const result=await request(`/gestionnaires/${x.id}/indicateurs-mentorat`,'POST');setMentoring({...result,identite:x.identite})}catch(e:any){setMentoring({identite:x.identite,erreur:e.message})}finally{setMentoringLoading(false)}}
 return <><div className="panel"><div className="paneltitle"><div><h3>{admin?'Réseau des gestionnaires':'Gestionnaires de votre équipe'}</h3><p>Statut, région, superviseur, portefeuille et suivi du mentorat</p></div><div className="panel-kpi"><b>{data.length}</b><span>gestionnaires</span></div></div><Table headers={['Identité','Statut','Région','Superviseur','Mentor','Créé le','Suivi',...(admin?['Actions']:[])]} data={(data||[]).map((x:Item)=>[<b>{x.identite}</b>,<Pill value={x.statut}/>,x.region||'—',x.superviseur?.identite||'—',x.mentor?.identite||'—',date(x.dateCreation),<button className="mini" onClick={()=>showMentoring(x)}>Indicateurs</button>,...(admin?[<div className="actions">{x.statut==='Stagiaire'&&<button className="mini approve" onClick={()=>action(`/gestionnaires/${x.id}/certifier`,'POST',{},'Évaluation de certification exécutée')}>Certifier</button>}<button className="mini" onClick={()=>{const region=window.prompt('Région opérationnelle :',x.region||'');if(region?.trim())action(`/gestionnaires/${x.id}/region`,'POST',{region:region.trim()},'Région mise à jour')}}>Région</button><button className="mini" onClick={()=>{const gestionnaireCibleId=window.prompt('ID du gestionnaire destinataire du portefeuille :');if(gestionnaireCibleId)action(`/gestionnaires/${x.id}/reaffecter-portefeuille`,'POST',{gestionnaireCibleId},'Portefeuille réaffecté')}}>Réaffecter portefeuille</button></div>]:[])])}/></div>
 {mentoring&&<div className="panel detail-panel"><div className="paneltitle"><div><span className="eyebrow">SUIVI DU MENTORAT</span><h3>{mentoring.identite}</h3><p>Indicateurs calculés par le backend à partir de l’activité réelle.</p></div><button className="iconbtn" onClick={()=>setMentoring(null)}><X/></button></div>{mentoringLoading?<div className="loading"><span className="spinner"/>Calcul des indicateurs…</div>:mentoring.erreur?<div className="alert error">{mentoring.erreur}</div>:<div className="detail-grid">{Object.entries(mentoring).filter(([k])=>k!=='identite').map(([k,v])=><div key={k}><small>{k.replace(/([A-Z])/g,' $1')}</small><b>{typeof v==='object'?JSON.stringify(v):String(v??'—')}</b></div>)}</div>}</div>}
 {admin&&<div className="panel formpanel inlineform"><h3><Plus size={18}/> Créer un compte gestionnaire</h3><p>UC-05 · Création directe et rattachement à un superviseur</p><form onSubmit={e=>{e.preventDefault();action('/gestionnaires','POST',{identite:form.identite, superviseurId:form.superviseurId||undefined},'Compte gestionnaire créé')}}><Field label="Identité complète"><input required value={form.identite||''} onChange={e=>setForm({...form,identite:e.target.value})} placeholder="Nom complet"/></Field><Field label="ID superviseur (facultatif)"><input value={form.superviseurId||''} onChange={e=>setForm({...form,superviseurId:e.target.value})} placeholder="Identifiant du superviseur"/></Field><button className="primary">Créer le compte</button></form><div className="note">Le modèle métier stocke l’identité et le rattachement. La création des identifiants de connexion relève du module Authentification externe.</div></div>}</>;
}
function Supervisors({data,action}:any){const [name,setName]=useState('');return <><div className="statsgrid recon-stats"><Stat label="Superviseurs" value={data.length} icon={ShieldCheck} sub="Comptes d’encadrement"/><Stat label="Gestionnaires rattachés" value={data.reduce((n:number,x:Item)=>n+(x.gestionnaires?.length||0),0)} icon={Users} sub="Effectif cumulé"/><Stat label="Équipes actives" value={data.filter((x:Item)=>x.statut==='Actif').length} icon={Activity} sub="Superviseurs actifs"/></div><div className="panel"><div className="paneltitle"><div><h3>Organisation des équipes</h3><p>Superviseurs, statut et composition de chaque équipe</p></div></div><Table headers={['Superviseur','Statut','Effectif','Gestionnaires rattachés']} data={(data||[]).map((x:Item)=>[<b>{x.identite}</b>,<Pill value={x.statut}/>,x.gestionnaires?.length||0,<div className="team-chips">{(x.gestionnaires||[]).length?(x.gestionnaires||[]).map((g:Item)=><span key={g.id}>{g.identite} · {g.statut}</span>):<small>Aucun gestionnaire rattaché</small>}</div>])}/></div><div className="panel formpanel inlineform"><h3><Plus size={18}/> Créer un superviseur</h3><p>Administration des responsables d’équipe</p><form onSubmit={e=>{e.preventDefault();action('/backoffice/superviseurs','POST',{identite:name},'Superviseur créé');setName('')}}><Field label="Identité complète"><input required value={name} onChange={e=>setName(e.target.value)} placeholder="Nom complet"/></Field><button className="primary">Créer le superviseur</button></form><div className="note">La création du compte d’accès sécurisé reste gérée par le module Authentification externe. L’affectation des gestionnaires est réalisée depuis leur fiche.</div></div></>}

function Applications({data,action}:any){
 const [selected,setSelected]=useState<Item|null>(null),[detail,setDetail]=useState<Item|null>(null),[busy,setBusy]=useState(false),[mentor,setMentor]=useState(''),[duration,setDuration]=useState('30');
 async function inspect(x:Item){setSelected(x);setDetail(null);setBusy(true);try{setDetail(await request(`/candidatures/${x.id}/score`))}catch(e:any){setDetail({erreur:e.message})}finally{setBusy(false)}}
 return <><div className="panel"><div className="paneltitle"><div><h3>Dossiers de candidature</h3><p>Préfiltrage automatique, score sur 100, avis et validation · UC-06 à UC-11</p></div><div className="panel-kpi"><b>{data.length}</b><span>dossiers chargés</span></div></div><Table headers={['Dossier','Bénéficiaire','Voie','Région','Score','Statut','Actions']} data={(data||[]).map((x:Item)=>[x.id.slice(0,8),x.beneficiaireId?.slice(0,12)+'…',x.voieAcces,x.regionCandidat,`${x.scoreGlobal??'—'} / 100`,<Pill value={x.statut}/>,<div className="actions"><button className="mini" onClick={()=>inspect(x)}><Eye size={13}/> Détails</button><button className="mini approve" onClick={()=>{setSelected(x);setDetail(null)}}>Accepter</button><button className="mini reject" onClick={()=>action(`/candidatures/${x.id}/decision`,'POST',{decision:'Refusee'},'Décision de refus enregistrée')}>Refuser</button></div>])}/></div>
 {selected&&<div className="panel detail-panel"><div className="paneltitle"><div><span className="eyebrow">DOSSIER SÉLECTIONNÉ</span><h3>Candidature {selected.id.slice(0,12)}</h3><p>Consultez le score détaillé et finalisez la décision.</p></div><button className="iconbtn" onClick={()=>{setSelected(null);setDetail(null)}}><X/></button></div>
  {busy ? <div className="loading"><span className="spinner"/>Chargement du dossier…</div>
   : detail?.erreur ? <div className="alert error">{detail.erreur}</div>
   : detail ? <>
      <div className="detail-grid">
       <div><small>Bénéficiaire</small><b>{detail.beneficiaireId||selected.beneficiaireId}</b></div>
       <div><small>Score global</small><b className="score-number">{detail.scoreGlobal??selected.scoreGlobal??'—'} / 100</b></div>
       <div><small>Région déclarée</small><b>{detail.regionCandidat||selected.regionCandidat||'—'}</b></div>
       <div><small>Statut du dossier</small><b><Pill value={detail.statut||selected.statut}/></b></div>
      </div>
      <h4>Évaluation et observations</h4>
      {(detail.notes||[]).length ? <Table headers={['Évaluateur','Avis','Commentaire','Date']} data={detail.notes.map((n:Item)=>[n.evaluateurId?.slice(0,12),n.avis,n.commentaire||'—',date(n.dateCreation)])}/> : <Empty text="Aucun avis enregistré pour le moment."/>}
     </>
   : <div className="decision-form">
      <div className="field"><span>Identifiant du mentor (facultatif)</span><input value={mentor} onChange={e=>setMentor(e.target.value)} placeholder="ID du gestionnaire mentor"/></div>
      <div className="field"><span>Durée du mentorat (jours)</span><input type="number" min="1" max="180" value={duration} onChange={e=>setDuration(e.target.value)}/></div>
      <button className="primary" onClick={()=>action(`/candidatures/${selected.id}/decision`,'POST',{decision:'Acceptee',mentorId:mentor||undefined,dureeMentoratJours:Number(duration)},'Candidature acceptée et compte stagiaire créé')}>Confirmer l’acceptation</button>
     </div>}
 </div>}
 </>;
}
function Requests({data,action,admin}:any){const [targets,setTargets]=useState<Record<string,string>>({});return <div className="panel"><div className="paneltitle"><div><h3>Demandes d’abonnement</h3><p>Suivi du cycle de souscription, des paiements et réaffectation manuelle · UC-14 à UC-20</p></div><div className="panel-kpi"><b>{data.length}</b><span>demandes chargées</span></div></div><Table headers={['Référence','Bénéficiaire','Offre','Montant final','Gestionnaire','Paiements','Statut','Réaffectation']} data={(data||[]).map((x:Item)=>[x.id.slice(0,8),x.beneficiaireId?.slice(0,12)+'…',x.typeAbonnement?.nom,money(x.montantFinal),x.gestionnaireRattacheId?.slice(0,10)||'—',<div className="payment-stack">{(x.paiements||[]).length?(x.paiements||[]).map((p:Item)=><span key={p.id}>{money(p.montant)} · <Pill value={p.statutConfirmation}/></span>):'Aucun paiement'}</div>,<Pill value={x.statut}/>,<div className="actions"><input className="tinyinput" placeholder="ID gestionnaire" value={targets[x.id]||''} onChange={e=>setTargets({...targets,[x.id]:e.target.value})}/><button className="mini" disabled={!targets[x.id]?.trim()} onClick={()=>action(`/demandes-abonnement/${x.id}/reaffecter`,'POST',{nouveauGestionnaireId:targets[x.id]},'Demande réaffectée')}>Affecter</button></div>])}/>{!admin&&<div className="note">Le superviseur ne voit que les demandes rattachées aux gestionnaires de son équipe. Les réaffectations sont historisées par le backend.</div>}</div>}

function Assignments({data,action}:any){return <div className="panel"><div className="paneltitle"><div><h3>Affectations exceptionnelles</h3><p>Valider ou rejeter les dossiers soumis à arbitrage</p></div></div><Table headers={['Candidature','Gestionnaire traitant','Motif','Statut','Décision']} data={(data||[]).map((x:Item)=>[x.candidatureId?.slice(0,8),x.gestionnaireTraitantId?.slice(0,12)||'Non affecté',x.motif,<Pill value={x.statut}/>,<div className="actions"><button className="mini approve" onClick={()=>action(`/affectations/${x.id}/valider`,'POST',{decision:'Validee',commentaire:'Validée depuis le back-office'},'Affectation validée')}>Valider</button><button className="mini reject" onClick={()=>action(`/affectations/${x.id}/valider`,'POST',{decision:'Rejetee',commentaire:'Rejetée depuis le back-office'},'Affectation rejetée')}>Rejeter</button></div>])}/></div>}
function Zones({data,action,admin}:any){return <div className="panel"><div className="paneltitle"><div><h3>Zones géographiques & secteurs</h3><p>Capacité théorique et bénéficiaires rattachés</p></div><div className="actions">{admin&&<button className="primary compact" onClick={()=>{const nom=window.prompt('Nom de la nouvelle zone :');if(!nom)return;const type=window.prompt('Type : Geographique ou Secteur','Geographique')||'Geographique';const seuil=Number(window.prompt('Seuil de saturation','50')||50);action('/zones','POST',{nom,type,seuilSaturation:seuil},'Zone créée')}}>Nouvelle zone</button>}<button className="primary compact" onClick={()=>action('/zones/signaler-saturation','POST',{},'Analyse de saturation déclenchée')}>Analyser</button></div></div><Table headers={['Zone','Type','Bénéficiaires','Seuil','Occupation','État']} data={(data||[]).map((x:Item)=>{const count=x.beneficiaires?.length||0;const pct=x.seuilSaturation?Math.round(count/x.seuilSaturation*100):0;return [<b>{x.nom}</b>,x.type,count,x.seuilSaturation,`${pct}%`,<div className="actions"><Pill value={pct>=100?'Saturée':pct>=80?'À surveiller':'Normale'}/>{<button className="mini" onClick={()=>action(`/zones/${x.id}/scinder`,'POST',{},'Zone scindée')}>Scinder</button>}</div>]})}/>{admin&&<div className="note">Utilisez « Nouvelle zone » ci-dessus pour créer une zone et « Scinder » sur une ligne pour la diviser en deux.</div>}</div>}
function Reconciliation({data,action}:any){
 const [manager,setManager]=useState(''),[day,setDay]=useState(new Date().toISOString().slice(0,10));
 return <><div className="statsgrid recon-stats"><Stat label="Gestionnaires dans l’équipe" value={data.length} icon={Users} sub="Périmètre supervisé"/><Stat label="Stagiaires" value={data.filter((x:Item)=>x.statut==='Stagiaire').length} icon={UserRoundCog} sub="Suivi renforcé"/><Stat label="Gestionnaires certifiés" value={data.filter((x:Item)=>x.statut==='Actif').length} icon={ShieldCheck} sub="Statut actif"/></div><div className="twocol"><div className="panel"><div className="paneltitle"><div><h3>Gestionnaires concernés</h3><p>Sélectionnez un gestionnaire pour contrôler ses encaissements hors ligne.</p></div></div><Table headers={['Gestionnaire','Région','Statut','Superviseur']} data={data.map((x:Item)=>[<b>{x.identite}</b>,x.region||'—',<Pill value={x.statut}/>,x.superviseur?.identite||'Vous'])}/></div><div className="panel formpanel"><h3><ClipboardCheck size={18}/> Réconciliation quotidienne</h3><p>UC-17 · Contrôle des encaissements hors ligne</p><form onSubmit={e=>{e.preventDefault();action('/reconciliations','POST',{gestionnaireId:manager,date:new Date(`${day}T12:00:00`).toISOString()},'Réconciliation déclenchée. Consultez le résultat dans les journaux du backend.')}}><Field label="Gestionnaire à réconcilier"><select required value={manager} onChange={e=>setManager(e.target.value)}><option value="">Sélectionner un gestionnaire</option>{data.map((x:Item)=><option key={x.id} value={x.id}>{x.identite}</option>)}</select></Field><Field label="Date à réconcilier"><input type="date" required value={day} onChange={e=>setDay(e.target.value)}/></Field><button className="primary"><ClipboardCheck size={15}/> Lancer la réconciliation</button></form><div className="note">Le rapprochement est exécuté pour le gestionnaire et la date sélectionnés. Le backend calcule les montants déclarés, confirmés et l’éventuel écart, puis historise l’opération.</div></div></div></>;
}
function Audit({data}:any){return <div className="panel"><div className="paneltitle"><div><h3>Journal de traçabilité</h3><p>Historique des opérations sensibles conformément au §3.7</p></div></div><Table headers={['Horodatage','Acteur','Type','Action','Cible','Motif']} data={(data||[]).map((x:Item)=>[new Date(x.horodatage).toLocaleString('fr-FR'),x.acteurId?.slice(0,12),x.typeActeur,x.action,`${x.cibleType} ${x.cibleId?.slice(0,8)||''}`,x.motif||'—'])}/></div>}