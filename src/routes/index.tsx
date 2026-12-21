import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  LayoutDashboard, Building2, Layers3, Calculator, FileText, Users, Settings,
  Search, Plus, ArrowUpRight, Wallet, Home, Menu, X, Download, MessageCircle,
  RefreshCw, Upload, Trash2, Eye, Copy, Printer, FileSpreadsheet, Save,
  ChevronRight, Image as ImageIcon, CheckCircle2, CircleHelp, Pencil, ExternalLink
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "TAJ MISR | Offer Studio" }, { name: "description", content: "TAJ MISR real estate offer management workspace." }] }),
  component: Index,
});

type Project = { id: string; name: string; developer: string; location: string; };
type Unit = { id: string; project: string; code: string; type: string; area: number; floor: string; view: string; price: number; status: string; delivery: string; };
type Client = { id: string; name: string; phone: string; email: string; source: string; notes: string; };
type Offer = { id: string; project: string; unit: string; area: number; type: string; view: string; floor: string; price: number; discount: number; down: number; after: number; years: number; frequency: string; client: string; created: string; status: string; };
const STORE = "taj-misr-offer-studio-v1";
const money = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number.isFinite(n) ? n : 0);
const uid = () => Math.random().toString(36).slice(2, 10);
const demoProjects: Project[] = [
  { id: "p1", name: "De Joya 4", developer: "Taj Misr", location: "New Administrative Capital" },
  { id: "p2", name: "De Joya Residence", developer: "Taj Misr", location: "New Administrative Capital" },
  { id: "p3", name: "Taj Tower 1", developer: "Taj Misr", location: "CBD, New Administrative Capital" },
  { id: "p4", name: "Taj Tower 2", developer: "Taj Misr", location: "CBD, New Administrative Capital" },
];
const demoUnits: Unit[] = [
  { id: "u1", project: "De Joya 4", code: "DJ4-A-145", type: "Apartment", area: 145, floor: "3", view: "Pool View", price: 6552000, status: "Available", delivery: "2028" },
  { id: "u2", project: "De Joya Residence", code: "DJR-B-108", type: "Apartment", area: 108, floor: "2", view: "Pool View - Corner", price: 7200000, status: "Available", delivery: "2028" },
  { id: "u3", project: "Taj Tower 2", code: "T2-02-031", type: "Hotel Unit", area: 31, floor: "2", view: "Iconic Tower View", price: 9784375, status: "Available", delivery: "2028" },
  { id: "u4", project: "Taj Tower 1", code: "T1-02-029", type: "Commercial", area: 29, floor: "2", view: "Food Court View", price: 12325000, status: "Available", delivery: "2028" },
];

function Index() {
  const [active, setActive] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>(demoProjects);
  const [units, setUnits] = useState<Unit[]>(demoUnits);
  const [clients, setClients] = useState<Client[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [projectForm, setProjectForm] = useState(false);
  const [unitForm, setUnitForm] = useState(false);
  const [clientForm, setClientForm] = useState(false);
  const [projectDraft, setProjectDraft] = useState({ name: "", developer: "Taj Misr", location: "" });
  const [unitDraft, setUnitDraft] = useState({ project: demoProjects[0].name, code: "", type: "Apartment", area: "145", floor: "", view: "", price: "", status: "Available", delivery: "" });
  const [clientDraft, setClientDraft] = useState({ name: "", phone: "", email: "", source: "WhatsApp", notes: "" });
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [cutPlans, setCutPlans] = useState<{name:string;url:string;project:string}[]>([]);
  const [cutProject, setCutProject] = useState(demoProjects[0].name);
  const [cutUrl, setCutUrl] = useState("");
  const [cutName, setCutName] = useState("");
  const [offer, setOffer] = useState({ project: demoProjects[0].name, unit: "", area: "145", type: "Apartment", view: "Pool View", floor: "3", price: "6552000", discount: "0", down: "5", after: "5", years: "10", frequency: "quarterly", client: "", delivery: "2028" });
  const [editingOffer, setEditingOffer] = useState<string | null>(null);
  const [offerStatus, setOfferStatus] = useState("Draft");
  const importRef = useRef<HTMLInputElement>(null);
  const cutRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const d = JSON.parse(raw);
        setProjects(d.projects || demoProjects); setUnits(d.units || demoUnits);
        setClients(d.clients || []); setOffers(d.offers || []); setCutPlans(d.cutPlans || []);
      }
    } catch { /* start with demo data */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORE, JSON.stringify({ projects, units, clients, offers, cutPlans }));
  }, [loaded, projects, units, clients, offers, cutPlans]);

  const notify = (s: string) => { setNotice(s); window.setTimeout(() => setNotice(""), 3200); };
  const price = Math.max(0, Number(offer.price) || 0);
  const discount = Math.min(price, Math.max(0, Number(offer.discount) || 0));
  const net = price - discount;
  const downAmount = net * Math.max(0, Math.min(100, Number(offer.down) || 0)) / 100;
  const afterAmount = net * Math.max(0, Math.min(100, Number(offer.after) || 0)) / 100;
  const balance = Math.max(0, net - downAmount - afterAmount);
  const periods = Math.max(1, (Number(offer.years) || 1) * (offer.frequency === "monthly" ? 12 : offer.frequency === "quarterly" ? 4 : 1));
  const installment = balance / periods;
  const filteredUnits = units.filter(u => (!query || [u.code,u.project,u.type,u.view,u.status].join(" ").toLowerCase().includes(query.toLowerCase())));
  const availableCount = units.filter(u => u.status === "Available").length;
  const selectedProjectUnits = units.filter(u => u.project === offer.project && u.status !== "Sold");
  const selectUnit = (id: string) => {
    const u = units.find(x => x.id === id); if (!u) return;
    setOffer(o => ({ ...o, unit: id, project: u.project, area: String(u.area), type: u.type, view: u.view, floor: u.floor, price: String(u.price), delivery: u.delivery }));
  };
  const saveOffer = () => {
    if (!offer.project || !price || !offer.area) { notify("Enter project, area and unit price first."); return; }
    const row: Offer = { id: editingOffer || uid(), project: offer.project, unit: units.find(u=>u.id===offer.unit)?.code || offer.unit || "Custom unit", area: Number(offer.area), type: offer.type, view: offer.view, floor: offer.floor, price: net, discount, down: Number(offer.down)||0, after: Number(offer.after)||0, years: Number(offer.years)||1, frequency: offer.frequency, client: offer.client, created: new Date().toISOString(), status: offerStatus };
    setOffers(old => editingOffer ? old.map(x=>x.id===editingOffer?row:x) : [row,...old]);
    setEditingOffer(null); notify("Offer saved on this device."); setActive("Offers");
  };
  const openOffer = (o: Offer) => {
    const match = units.find(u=>u.code===o.unit);
    setOffer({ project:o.project, unit:match?.id || "", area:String(o.area), type:o.type, view:o.view, floor:o.floor, price:String(o.price), discount:"0", down:String(o.down), after:String(o.after), years:String(o.years), frequency:o.frequency, client:o.client, delivery:match?.delivery || "" });
    setEditingOffer(o.id); setOfferStatus(o.status); setActive("Offer Studio");
  };
  const exportCsv = () => {
    const rows = [["Project","Unit","Type","Area","Floor","View","Price EGP","Status","Delivery"], ...units.map(u=>[u.project,u.code,u.type,u.area,u.floor,u.view,u.price,u.status,u.delivery])];
    const csv = rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
    const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"})); a.download="taj-misr-inventory.csv"; a.click(); URL.revokeObjectURL(a.href);
  };
  const importCsv = async (file?: File) => {
    if (!file) return;
    const text = await file.text();
    const lines = text.replace(/^\ufeff/,"").split(/\r?\n/).filter(Boolean);
    const parse = (line:string) => { const out:string[]=[]; let cur="",q=false; for(let i=0;i<line.length;i++){const c=line[i]; if(c==='"'&&line[i+1]==='"'){cur+='"';i++;}else if(c==='"')q=!q;else if(c===","&&!q){out.push(cur.trim());cur="";}else cur+=c;}out.push(cur.trim());return out; };
    const headers = parse(lines[0]).map(x=>x.toLowerCase().replace(/[\s_-]/g,""));
    const idx=(...names:string[])=>headers.findIndex(h=>names.includes(h));
    const col=(r:string[],...names:string[])=>r[idx(...names)]||"";
    const next:Unit[]=[];
    for(const line of lines.slice(1)){const r=parse(line); const code=col(r,"unit","unitcode","code","unitnumber","number"); const project=col(r,"project","projectname"); if(!code||!project)continue; next.push({id:uid(),project,code,type:col(r,"type","unittype")||"Apartment",area:Number(col(r,"area","sqm","size"))||0,floor:col(r,"floor","level"),view:col(r,"view","facing"),price:Number(col(r,"price","priceegp","totalprice"))||0,status:col(r,"status","availability")||"Available",delivery:col(r,"delivery","deliverydate")});}
    if(next.length){setUnits(old=>[...old.filter(u=>!next.some(n=>n.code===u.code)),...next]);setProjects(old=>{const names=new Set(old.map(p=>p.name));return [...old,...[...new Set(next.map(u=>u.project))].filter(n=>!names.has(n)).map(name=>({id:uid(),name,developer:"",location:""}))]});notify(next.length+" units imported successfully.");}else notify("No units found. Check the CSV column names.");
  };
  const addProject = () => { if(!projectDraft.name.trim())return; setProjects(p=>[...p,{id:uid(),...projectDraft}]);setProjectDraft({name:"",developer:"Taj Misr",location:""});setProjectForm(false);notify("Project added."); };
  const addUnit = () => { if(!unitDraft.code.trim()||!unitDraft.project)return; setUnits(u=>[...u,{id:uid(),...unitDraft,area:Number(unitDraft.area)||0,price:Number(unitDraft.price)||0}]);setUnitForm(false);setUnitDraft(d=>({...d,code:"",price:"",view:"",floor:""}));notify("Unit added."); };
  const addClient = () => { if(!clientDraft.name.trim())return;setClients(c=>[...c,{id:uid(),...clientDraft}]);setClientDraft({name:"",phone:"",email:"",source:"WhatsApp",notes:""});setClientForm(false);notify("Client saved."); };
  const uploadCut = (file?:File) => { if(!file)return; const url=URL.createObjectURL(file);setCutPlans(p=>[...p,{name:file.name,url,project:cutProject}]);setCutName(file.name);notify("Cut plan added for this session."); };

  const nav = [
    ["Overview",LayoutDashboard],["Projects",Building2],["Units & Availability",Home],["Cut Plans",Layers3],
    ["Offer Studio",FileText],["Offers",Wallet],["Clients",Users],["Settings",Settings]
  ] as const;
  const title = active === "Overview" ? "Your workspace" : active;
  const subtitle = active === "Overview" ? "Manage your property inventory and create client-ready offers." : "TAJ MISR · Property sales workspace";
  const inputClass = "mt-1.5 w-full rounded-sm border border-[#464031] bg-[#11110f] px-3 py-2.5 text-sm text-[#eee6d5] outline-none focus:border-[#b89b5b]";
  const labelClass = "block text-[11px] text-[#a99f8a]";
  const cardClass = "rounded-sm border border-[#393529] bg-[#191915] p-5 md:p-6";
  const btnGold = "inline-flex items-center justify-center gap-2 rounded-sm bg-[#d7b66a] px-4 py-2.5 text-xs font-semibold text-[#17150f] transition hover:bg-[#e7ca83]";
  const btnOutline = "inline-flex items-center justify-center gap-2 rounded-sm border border-[#6e5c35] px-4 py-2.5 text-xs text-[#dfc27b] transition hover:bg-[#2b261b]";
  const openPrint = () => { window.print(); };
  const shareWhatsApp = () => {
    const msg = "TAJ MISR PROPERTY OFFER\n"+offer.project+"\n"+offer.type+" | "+offer.area+" m² | "+offer.view+"\nUnit price: "+money(net)+" EGP\nDown payment ("+offer.down+"%): "+money(downAmount)+" EGP\nAfter 3 months ("+offer.after+"%): "+money(afterAmount)+" EGP\n"+offer.frequency+" installment: "+money(installment)+" EGP\nDuration: "+offer.years+" years\nPresented by Abdelrahman Elmansy | Senior Property Consultant";
    window.open("https://wa.me/?text="+encodeURIComponent(msg),"_blank","noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-[#11110f] text-[#f4f0e7]">
      <aside className={"fixed inset-y-0 left-0 z-40 flex w-[258px] flex-col border-r border-[#383326] bg-[#171713] transition-transform lg:translate-x-0 "+(sidebarOpen?"translate-x-0":"-translate-x-full")}>
        <div className="flex h-[88px] items-center justify-between border-b border-[#383326] px-6">
          <div><div className="font-display text-[27px] tracking-[0.18em] text-[#d7b66a]">TAJ MISR</div><div className="mt-0.5 text-[9px] tracking-[0.28em] text-[#8d846f]">OFFER STUDIO</div></div>
          <button className="text-[#a69b82] lg:hidden" onClick={()=>setSidebarOpen(false)}><X size={19}/></button>
        </div>
        <div className="px-4 pt-7"><p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#77705f]">Workspace</p><nav className="space-y-1">
          {nav.map(([label,Icon])=><button key={label} onClick={()=>{setActive(label);setSidebarOpen(false);}} className={"flex w-full items-center gap-3 rounded-md px-3 py-3 text-left text-[13px] transition "+(active===label?"bg-[#3a3221] text-[#e4c477]":"text-[#aaa391] hover:bg-[#24231d] hover:text-[#f4f0e7]")}><Icon size={17} strokeWidth={1.7}/><span>{label}</span>{active===label&&<span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#d7b66a]"/>}</button>)}
        </nav></div>
        <div className="mt-auto border-t border-[#383326] p-4"><div className="rounded-md border border-[#3b3527] bg-[#201f19] p-3"><div className="text-xs text-[#d7b66a]">✦ Private workspace</div><p className="mt-2 text-[11px] leading-5 text-[#938b79]">Your records are saved in this browser. Export your inventory regularly.</p></div><div className="mt-4 flex items-center gap-3 border-t border-[#383326] pt-4"><div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#8b7544] bg-[#342d1e] text-xs text-[#e2c477]">AE</div><div><div className="text-xs font-medium">Abdelrahman Elmansy</div><div className="mt-0.5 text-[10px] text-[#817967]">Senior Property Consultant</div></div></div></div>
      </aside>
      {sidebarOpen&&<button className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={()=>setSidebarOpen(false)} aria-label="Close menu"/>}
      <main className="min-h-screen lg:ml-[258px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[#302d25] bg-[#11110f]/95 px-5 backdrop-blur md:px-9 no-print">
          <div className="flex items-center gap-3"><button className="text-[#b8ad96] lg:hidden" onClick={()=>setSidebarOpen(true)}><Menu size={21}/></button><div className="hidden text-[10px] uppercase tracking-[0.2em] text-[#817967] sm:block">TAJ MISR <span className="mx-2 text-[#665a3d]">/</span> {active}</div></div>
          <div className="flex items-center gap-3"><span className="flex items-center gap-2 rounded-full border border-[#373326] px-3 py-1.5 text-[10px] text-[#aaa18e]"><span className="h-1.5 w-1.5 rounded-full bg-amber-400"/> Local workspace</span><button onClick={()=>setActive("Offer Studio")} className={btnGold}><Plus size={14}/> New offer</button></div>
        </header>
        <div className="mx-auto max-w-[1450px] px-5 py-8 md:px-9 md:py-10">
          <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end no-print"><div><p className="eyebrow">PROPERTY MANAGEMENT</p><h1 className="mt-2 text-4xl font-medium text-[#f0eadc] md:text-[42px]">{title}<span className="text-[#d7b66a]">.</span></h1><p className="mt-2 text-sm text-[#898371]">{subtitle}</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>{setActive("Projects");setProjectForm(true);}} className={btnOutline}><Plus size={14}/> Add project</button><button onClick={()=>setActive("Offer Studio")} className={btnGold}><FileText size={14}/> Create offer</button></div></div>

          {active==="Overview"&&<>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[["Projects",projects.length,Building2],["Units in inventory",units.length,Home],["Available units",availableCount,Layers3],["Offers created",offers.length,FileText]].map(([label,value,Icon]:any)=><div key={label} className={cardClass}><div className="flex items-center justify-between"><span className="text-[11px] text-[#938b79]">{label}</span><Icon size={17} className="text-[#b89b5b]"/></div><div className="mt-5 font-display text-4xl text-[#e8d9b6]">{value}</div><div className="mt-2 text-[10px] text-[#777160]">Workspace records</div></div>)}
            </div>
            <div className="mt-7 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
              <section className={cardClass}><p className="eyebrow">QUICK ACTIONS</p><h2 className="mt-2 text-2xl">Build your next offer</h2><p className="mt-2 text-xs leading-6 text-[#8e8776]">Choose a project and unit, calculate the payment plan, then print a branded offer or share it on WhatsApp.</p><div className="mt-6 grid gap-3 sm:grid-cols-2">{[["Create an offer","Offer Studio",FileText],["Manage projects","Projects",Building2],["Update availability","Units & Availability",Home],["Add a client","Clients",Users]].map(([label,target,Icon]:any)=><button key={label} onClick={()=>{setActive(target);if(target==="Clients")setClientForm(true);}} className="flex items-center gap-3 border border-[#393529] bg-[#201f19] p-4 text-left hover:border-[#8a7445]"><Icon size={18} className="text-[#c3a45e]"/><span className="flex-1 text-xs">{label}</span><ArrowUpRight size={15} className="text-[#8a7445]"/></button>)}</div></section>
              <section className={cardClass}><p className="eyebrow">RECENT OFFERS</p><h2 className="mt-2 text-2xl">Latest activity</h2>{offers.length===0?<p className="mt-5 rounded-sm border border-dashed border-[#464031] p-5 text-xs text-[#817967]">No offers saved yet. Your saved offers will appear here.</p>:<div className="mt-4 space-y-3">{offers.slice(0,5).map(o=><button key={o.id} onClick={()=>openOffer(o)} className="flex w-full items-center justify-between border-b border-[#302e26] pb-3 text-left"><span><span className="block text-xs">{o.project} · {o.unit}</span><span className="mt-1 block text-[10px] text-[#817967]">{new Date(o.created).toLocaleDateString()}</span></span><strong className="text-xs text-[#d7b66a]">{money(o.price)} EGP</strong></button>)}</div>}</section>
            </div>
            <section className={cardClass+" mt-5"}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">STARTER INVENTORY</p><h2 className="mt-2 text-xl">Demo records</h2></div><span className="text-[10px] text-[#9a8758]">Sample data · replace with your live inventory</span></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[650px] text-left text-xs"><thead className="text-[#8e8776]"><tr>{["Project","Unit","Area","View","Price","Status"].map(x=><th className="border-b border-[#393529] p-3 font-normal" key={x}>{x}</th>)}</tr></thead><tbody>{units.slice(0,5).map(u=><tr key={u.id} className="border-b border-[#302e26]"><td className="p-3">{u.project}</td><td className="p-3">{u.code}</td><td className="p-3">{u.area} m²</td><td className="p-3">{u.view}</td><td className="p-3">{money(u.price)} EGP</td><td className="p-3 text-emerald-300">{u.status}</td></tr>)}</tbody></table></div></section>
          </>}

          {active==="Projects"&&<section className={cardClass}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">PORTFOLIO</p><h2 className="mt-2 text-2xl">Projects</h2></div><button className={btnGold} onClick={()=>setProjectForm(v=>!v)}><Plus size={14}/> New project</button></div>
            {projectForm&&<div className="mt-5 grid gap-3 rounded-sm border border-[#51452e] bg-[#201f19] p-4 sm:grid-cols-3"><label className={labelClass}>Project name<input className={inputClass} value={projectDraft.name} onChange={e=>setProjectDraft({...projectDraft,name:e.target.value})} placeholder="Project name"/></label><label className={labelClass}>Developer<input className={inputClass} value={projectDraft.developer} onChange={e=>setProjectDraft({...projectDraft,developer:e.target.value})}/></label><label className={labelClass}>Location<input className={inputClass} value={projectDraft.location} onChange={e=>setProjectDraft({...projectDraft,location:e.target.value})} placeholder="New Capital / New Cairo"/></label><div className="sm:col-span-3 flex gap-2"><button className={btnGold} onClick={addProject}><Save size={14}/> Save project</button><button className={btnOutline} onClick={()=>setProjectForm(false)}>Cancel</button></div></div>}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{projects.map(p=><div key={p.id} className="border border-[#393529] bg-[#201f19] p-5"><Building2 size={20} className="text-[#c3a45e]"/><h3 className="mt-4 text-lg">{p.name}</h3><p className="mt-1 text-[11px] text-[#817967]">{p.developer} · {p.location}</p><div className="mt-4 flex justify-between border-t border-[#393529] pt-3 text-[10px] text-[#9a927f]"><span>{units.filter(u=>u.project===p.name).length} units</span><button onClick={()=>{setOffer(o=>({...o,project:p.name,unit:""}));setActive("Offer Studio");}} className="text-[#d7b66a]">Create offer <ChevronRight size={12} className="inline"/></button></div></div>)}</div>
          </section>}

          {active==="Units & Availability"&&<section className={cardClass}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">INVENTORY MANAGEMENT</p><h2 className="mt-2 text-2xl">Units & Availability</h2></div><div className="flex flex-wrap gap-2"><button className={btnOutline} onClick={()=>importRef.current?.click()}><Upload size={14}/> Import CSV</button><button className={btnOutline} onClick={exportCsv}><Download size={14}/> Export CSV</button><button className={btnGold} onClick={()=>setUnitForm(v=>!v)}><Plus size={14}/> Add unit</button><input ref={importRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e=>importCsv(e.target.files?.[0])}/></div></div>
            <p className="mt-3 text-[11px] leading-5 text-[#817967]">Import a CSV exported from Excel or Google Sheets. Suggested columns: Project, Unit, Type, Area, Floor, View, Price, Status, Delivery.</p>
            {unitForm&&<div className="mt-5 grid gap-3 rounded-sm border border-[#51452e] bg-[#201f19] p-4 sm:grid-cols-3">{[["Project","project"],["Unit code","code"],["Unit type","type"],["Area m²","area"],["Floor","floor"],["View","view"],["Price EGP","price"],["Status","status"],["Delivery","delivery"]].map(([lab,key])=><label key={key} className={labelClass}>{lab}{key==="project"?<select className={inputClass} value={unitDraft.project} onChange={e=>setUnitDraft({...unitDraft,project:e.target.value})}>{projects.map(p=><option key={p.id}>{p.name}</option>)}</select>:key==="type"?<select className={inputClass} value={unitDraft.type} onChange={e=>setUnitDraft({...unitDraft,type:e.target.value})}>{["Apartment","Commercial","Office","Villa","Chalet","Hotel Unit"].map(x=><option>{x}</option>)}</select>:key==="status"?<select className={inputClass} value={unitDraft.status} onChange={e=>setUnitDraft({...unitDraft,status:e.target.value})}>{["Available","Reserved","Sold"].map(x=><option>{x}</option>)}</select>:<input className={inputClass} value={(unitDraft as any)[key]} onChange={e=>setUnitDraft({...unitDraft,[key]:e.target.value})}/>}</label>)}<div className="sm:col-span-3 flex gap-2"><button className={btnGold} onClick={addUnit}>Save unit</button><button className={btnOutline} onClick={()=>setUnitForm(false)}>Cancel</button></div></div>}
            <div className="mt-5 flex items-center gap-2 border border-[#464031] bg-[#11110f] px-3"><Search size={15} className="text-[#817967]"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search project, unit, view or status..." className="w-full bg-transparent py-3 text-xs outline-none"/></div>
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[850px] text-left text-xs"><thead className="text-[#8e8776]"><tr>{["Project","Unit","Type","Area","Floor","View","Price EGP","Status",""].map(x=><th key={x} className="border-b border-[#393529] p-3 font-normal">{x}</th>)}</tr></thead><tbody>{filteredUnits.map(u=><tr key={u.id} className="border-b border-[#302e26] hover:bg-[#201f19]"><td className="p-3">{u.project}</td><td className="p-3">{u.code}</td><td className="p-3">{u.type}</td><td className="p-3">{u.area} m²</td><td className="p-3">{u.floor}</td><td className="p-3">{u.view}</td><td className="p-3">{money(u.price)}</td><td className="p-3"><select value={u.status} onChange={e=>setUnits(old=>old.map(x=>x.id===u.id?{...x,status:e.target.value}:x))} className="rounded border border-[#51452e] bg-[#11110f] px-2 py-1 text-[10px]"><option>Available</option><option>Reserved</option><option>Sold</option></select></td><td className="p-3"><button onClick={()=>setUnits(old=>old.filter(x=>x.id!==u.id))} title="Delete unit" className="text-[#987d65] hover:text-red-300"><Trash2 size={14}/></button></td></tr>)}</tbody></table></div>
          </section>}

          {active==="Cut Plans"&&<section className={cardClass}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">UNIT VISUALIZATION</p><h2 className="mt-2 text-2xl">Cut Plans</h2></div><button className={btnGold} onClick={()=>cutRef.current?.click()}><Upload size={14}/> Upload plan</button><input ref={cutRef} type="file" accept="image/*,.pdf" className="hidden" onChange={e=>uploadCut(e.target.files?.[0])}/></div><p className="mt-3 text-xs leading-6 text-[#8e8776]">Upload floor plans or cut-plan images. Image plans can be previewed here. PDF files are stored for this browser session and can be opened separately.</p><div className="mt-5 flex flex-wrap items-center gap-3"><label className={labelClass}>Project<select className={inputClass+" min-w-[230px]"} value={cutProject} onChange={e=>setCutProject(e.target.value)}>{projects.map(p=><option key={p.id}>{p.name}</option>)}</select></label></div><div className="mt-6 grid gap-4 md:grid-cols-2">{cutPlans.filter(p=>p.project===cutProject).map((p,i)=><div key={i} className="overflow-hidden border border-[#393529] bg-[#201f19]"><div className="flex items-center justify-between p-3 text-xs"><span>{p.name}</span><button onClick={()=>setCutPlans(old=>old.filter(x=>x!==p))} className="text-red-300"><Trash2 size={14}/></button></div>{p.name.toLowerCase().endsWith(".pdf")?<div className="p-8 text-center text-xs text-[#a99f8a]"><FileText size={28} className="mx-auto mb-2"/>PDF uploaded · <a href={p.url} target="_blank" rel="noreferrer" className="text-[#d7b66a] underline">Open plan</a></div>:<img src={p.url} alt={p.name} className="max-h-[500px] w-full object-contain bg-[#11110f]"/>}</div>)}</div>{cutPlans.filter(p=>p.project===cutProject).length===0&&<div className="mt-5 rounded-sm border border-dashed border-[#464031] p-12 text-center text-xs text-[#817967]"><ImageIcon size={25} className="mx-auto mb-3 text-[#b89b5b]"/>No cut plan uploaded for this project yet.</div>}</section>}

          {active==="Offer Studio"&&<div className="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
            <section className={cardClass+" no-print"}><p className="eyebrow">OFFER BUILDER</p><h2 className="mt-2 text-2xl">Create property offer</h2><p className="mt-2 text-[11px] text-[#817967]">Choose an available unit or enter custom unit details.</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2"><label className={labelClass}>Project<select className={inputClass} value={offer.project} onChange={e=>setOffer(o=>({...o,project:e.target.value,unit:""}))}>{projects.map(p=><option key={p.id}>{p.name}</option>)}</select></label><label className={labelClass}>Select inventory unit<select className={inputClass} value={offer.unit} onChange={e=>selectUnit(e.target.value)}><option value="">Custom / select unit</option>{selectedProjectUnits.map(u=><option key={u.id} value={u.id}>{u.code} · {u.area} m² · {u.status}</option>)}</select></label>
              {[["Unit type","type"],["Area (m²)","area"],["Floor","floor"],["View","view"],["Unit price (EGP)","price"],["Discount (EGP)","discount"],["Delivery","delivery"]].map(([lab,key])=><label key={key} className={labelClass}>{lab}<input className={inputClass} value={(offer as any)[key]} onChange={e=>setOffer(o=>({...o,[key]:e.target.value}))}/></label>)}
              <label className={labelClass}>Client<select className={inputClass} value={offer.client} onChange={e=>setOffer(o=>({...o,client:e.target.value}))}><option value="">No client selected</option>{clients.map(c=><option key={c.id}>{c.name}</option>)}</select></label></div>
              <div className="mt-6 border-t border-[#393529] pt-5"><p className="eyebrow">PAYMENT PLAN</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className={labelClass}>Down payment %<input type="number" min="0" max="100" className={inputClass} value={offer.down} onChange={e=>setOffer(o=>({...o,down:e.target.value}))}/></label><label className={labelClass}>After 3 months %<input type="number" min="0" max="100" className={inputClass} value={offer.after} onChange={e=>setOffer(o=>({...o,after:e.target.value}))}/></label><label className={labelClass}>Installment period (years)<input type="number" min="1" className={inputClass} value={offer.years} onChange={e=>setOffer(o=>({...o,years:e.target.value}))}/></label><label className={labelClass}>Installment frequency<select className={inputClass} value={offer.frequency} onChange={e=>setOffer(o=>({...o,frequency:e.target.value}))}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></label></div>
              <div className="mt-5 rounded-sm border border-[#55482e] bg-[#242117] p-4"><div className="flex justify-between text-xs text-[#a79c83]"><span>Net unit price</span><strong className="text-[#e3c77e]">{money(net)} EGP</strong></div><div className="mt-2 flex justify-between text-xs text-[#a79c83]"><span>Down payment</span><strong>{money(downAmount)} EGP</strong></div><div className="mt-2 flex justify-between text-xs text-[#a79c83]"><span>After 3 months</span><strong>{money(afterAmount)} EGP</strong></div><div className="mt-2 flex justify-between text-xs text-[#a79c83]"><span>Remaining balance</span><strong>{money(balance)} EGP</strong></div><div className="mt-4 border-t border-[#4b422d] pt-3"><div className="text-[10px] text-[#a79c83]">Equal {offer.frequency} installments · {periods} payments</div><div className="mt-1 font-display text-3xl text-[#e9d39b]">{money(installment)} <span className="font-sans text-[10px]">EGP</span></div></div>{downAmount+afterAmount>net&&<p className="mt-2 text-[10px] text-red-300">Warning: down payment and second payment exceed the net price.</p>}</div>
              <div className="mt-5 flex flex-wrap gap-2"><button className={btnGold} onClick={saveOffer}><Save size={14}/>{editingOffer?"Update offer":"Save offer"}</button><button className={btnOutline} onClick={openPrint}><Printer size={14}/> Print / PDF</button><button className={btnOutline} onClick={shareWhatsApp}><MessageCircle size={14}/> WhatsApp</button><button className={btnOutline} onClick={()=>{navigator.clipboard?.writeText("TAJ MISR | "+offer.project+" | "+offer.area+" m² | "+money(net)+" EGP | Down "+offer.down+"% | "+money(installment)+" "+offer.frequency+" installments");notify("Offer text copied.");}}><Copy size={14}/> Copy</button></div>
            </section>
            <section className="min-w-0"><div className="mb-3 flex items-center justify-between no-print"><span className="eyebrow">LIVE OFFER PREVIEW</span><span className="text-[10px] text-[#817967]">Print-ready layout</span></div><div className="offer-page mx-auto w-full max-w-[760px] !h-auto min-h-[540px] p-7 md:p-10"><div className="flex items-start justify-between border-b border-[#655638] pb-5"><div><div className="font-display text-3xl tracking-[0.16em] text-[#d7b66a]">TAJ MISR</div><div className="mt-1 text-[9px] tracking-[0.28em] text-[#a99b7b]">REAL ESTATE OFFER</div></div><div className="text-right text-[9px] tracking-[0.16em] text-[#a99b7b]">EXCLUSIVE PROPERTY<br/>PRESENTATION</div></div><div className="mt-8"><p className="text-[10px] tracking-[0.25em] text-[#d7b66a]">YOUR NEXT ADDRESS</p><h2 className="mt-2 text-3xl text-[#f0e6d2]">{offer.project}</h2><p className="mt-2 text-xs text-[#b5aa94]">{offer.type} · {offer.view}</p></div><div className="mt-8 grid grid-cols-3 gap-3 border-y border-[#51452e] py-5"><div><p className="text-[9px] text-[#a99b7b]">UNIT AREA</p><p className="mt-2 text-xl text-[#f0e6d2]">{offer.area} m²</p></div><div><p className="text-[9px] text-[#a99b7b]">FLOOR</p><p className="mt-2 text-xl text-[#f0e6d2]">{offer.floor||"—"}</p></div><div><p className="text-[9px] text-[#a99b7b]">DELIVERY</p><p className="mt-2 text-xl text-[#f0e6d2]">{offer.delivery||"On request"}</p></div></div><div className="mt-7 rounded-sm border border-[#655638] bg-[#211f18] p-5"><p className="text-[9px] tracking-[0.2em] text-[#d7b66a]">TOTAL UNIT PRICE</p><p className="mt-2 font-display text-3xl text-[#f0dfb6]">{money(net)} EGP</p><div className="mt-5 grid grid-cols-2 gap-4 text-[10px]"><div><p className="text-[#a99b7b]">DOWN PAYMENT ({offer.down}%)</p><p className="mt-1 text-sm text-[#f0e6d2]">{money(downAmount)} EGP</p></div><div><p className="text-[#a99b7b]">AFTER 3 MONTHS ({offer.after}%)</p><p className="mt-1 text-sm text-[#f0e6d2]">{money(afterAmount)} EGP</p></div><div className="col-span-2 border-t border-[#51452e] pt-3"><p className="text-[#a99b7b]">{offer.frequency.toUpperCase()} INSTALLMENT · {offer.years} YEARS</p><p className="mt-1 text-xl text-[#e9d39b]">{money(installment)} EGP</p></div></div></div><div className="mt-8 flex items-end justify-between"><div><p className="text-[9px] tracking-[0.15em] text-[#d7b66a]">PRESENTED BY</p><p className="mt-1 text-sm text-[#f0e6d2]">Abdelrahman Elmansy</p><p className="mt-1 text-[9px] text-[#a99b7b]">Senior Property Consultant</p></div><div className="text-right text-[9px] text-[#8f846d]">TAJ MISR<br/>OFFER STUDIO</div></div></div></section>
          </div>}

          {active==="Offers"&&<section className={cardClass}><div className="flex items-center justify-between"><div><p className="eyebrow">SALES PIPELINE</p><h2 className="mt-2 text-2xl">Saved offers</h2></div><button className={btnGold} onClick={()=>{setEditingOffer(null);setActive("Offer Studio");}}><Plus size={14}/> New offer</button></div>{offers.length===0?<div className="mt-6 rounded-sm border border-dashed border-[#464031] p-12 text-center text-xs text-[#817967]">No saved offers yet. Create your first offer.</div>:<div className="mt-5 overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="text-[#8e8776]"><tr>{["Project","Unit","Client","Price","Created","Status","Actions"].map(x=><th key={x} className="border-b border-[#393529] p-3 font-normal">{x}</th>)}</tr></thead><tbody>{offers.map(o=><tr key={o.id} className="border-b border-[#302e26]"><td className="p-3">{o.project}</td><td className="p-3">{o.unit}</td><td className="p-3">{o.client||"—"}</td><td className="p-3">{money(o.price)} EGP</td><td className="p-3">{new Date(o.created).toLocaleDateString()}</td><td className="p-3"><select value={o.status} onChange={e=>setOffers(old=>old.map(x=>x.id===o.id?{...x,status:e.target.value}:x))} className="border border-[#51452e] bg-[#11110f] px-2 py-1"><option>Draft</option><option>Sent</option><option>Accepted</option><option>Rejected</option><option>Expired</option></select></td><td className="p-3"><div className="flex gap-2"><button onClick={()=>openOffer(o)} title="Edit"><Pencil size={14}/></button><button onClick={()=>setOffers(old=>[{...o,id:uid(),created:new Date().toISOString(),status:"Draft"},...old])} title="Duplicate"><Copy size={14}/></button><button onClick={()=>setOffers(old=>old.filter(x=>x.id!==o.id))} title="Delete" className="text-red-300"><Trash2 size={14}/></button></div></td></tr>)}</tbody></table></div>}</section>}

          {active==="Clients"&&<section className={cardClass}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">RELATIONSHIP MANAGEMENT</p><h2 className="mt-2 text-2xl">Clients</h2></div><button className={btnGold} onClick={()=>setClientForm(v=>!v)}><Plus size={14}/> Add client</button></div>{clientForm&&<div className="mt-5 grid gap-3 rounded-sm border border-[#51452e] bg-[#201f19] p-4 sm:grid-cols-2"><label className={labelClass}>Client name<input className={inputClass} value={clientDraft.name} onChange={e=>setClientDraft({...clientDraft,name:e.target.value})}/></label><label className={labelClass}>Phone<input className={inputClass} value={clientDraft.phone} onChange={e=>setClientDraft({...clientDraft,phone:e.target.value})}/></label><label className={labelClass}>Email<input className={inputClass} value={clientDraft.email} onChange={e=>setClientDraft({...clientDraft,email:e.target.value})}/></label><label className={labelClass}>Lead source<select className={inputClass} value={clientDraft.source} onChange={e=>setClientDraft({...clientDraft,source:e.target.value})}><option>WhatsApp</option><option>Facebook</option><option>Referral</option><option>Walk-in</option><option>Website</option><option>Other</option></select></label><label className={labelClass+" sm:col-span-2"}>Notes<textarea className={inputClass} value={clientDraft.notes} onChange={e=>setClientDraft({...clientDraft,notes:e.target.value})}/></label><div className="sm:col-span-2"><button className={btnGold} onClick={addClient}>Save client</button></div></div>}<div className="mt-5 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-xs"><thead className="text-[#8e8776]"><tr>{["Name","Phone","Email","Source","Notes",""].map(x=><th key={x} className="border-b border-[#393529] p-3 font-normal">{x}</th>)}</tr></thead><tbody>{clients.map(c=><tr key={c.id} className="border-b border-[#302e26]"><td className="p-3">{c.name}</td><td className="p-3">{c.phone}</td><td className="p-3">{c.email}</td><td className="p-3">{c.source}</td><td className="p-3">{c.notes}</td><td className="p-3"><button onClick={()=>setClients(old=>old.filter(x=>x.id!==c.id))} className="text-red-300"><Trash2 size={14}/></button></td></tr>)}</tbody></table>{clients.length===0&&<p className="py-12 text-center text-xs text-[#817967]">No clients saved yet.</p>}</div></section>}

          {active==="Settings"&&<section className={cardClass}><p className="eyebrow">WORKSPACE SETTINGS</p><h2 className="mt-2 text-2xl">Data & integrations</h2><div className="mt-5 grid gap-4 md:grid-cols-2"><div className="border border-[#393529] bg-[#201f19] p-5"><FileSpreadsheet size={20} className="text-[#c3a45e]"/><h3 className="mt-3">Google Sheets</h3><p className="mt-2 text-xs leading-5 text-[#817967]">Export your sheet as CSV, then import it from Units & Availability. Direct authenticated sync requires a Google connection and server-side configuration, which is not enabled yet.</p><button className={btnOutline+" mt-4"} onClick={()=>setActive("Units & Availability")}>Import inventory CSV</button></div><div className="border border-[#393529] bg-[#201f19] p-5"><RefreshCw size={20} className="text-[#c3a45e]"/><h3 className="mt-3">Local data backup</h3><p className="mt-2 text-xs leading-5 text-[#817967]">Your data is stored in this browser using local storage. Export units as CSV. For a full backup, use the backup button below.</p><button className={btnOutline+" mt-4"} onClick={()=>{const blob=new Blob([JSON.stringify({projects,units,clients,offers},null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="taj-misr-backup.json";a.click();URL.revokeObjectURL(a.href);}}>Download full backup</button></div><div className="border border-[#393529] bg-[#201f19] p-5"><h3>Reset demo data</h3><p className="mt-2 text-xs text-[#817967]">Restore the starter projects and units. This replaces current inventory and projects.</p><button className="mt-4 inline-flex items-center gap-2 border border-red-900 px-4 py-2.5 text-xs text-red-300" onClick={()=>{if(confirm("Replace current projects and units with demo data?")){setProjects(demoProjects);setUnits(demoUnits);notify("Demo data restored.");}}}>Restore demo data</button></div></div></section>}

          <footer className="mt-10 flex flex-col justify-between gap-2 border-t border-[#302d25] py-5 text-[10px] text-[#6f695b] sm:flex-row no-print"><span>© 2026 TAJ MISR · OFFER STUDIO</span><span>Private real estate workspace · Local browser storage</span></footer>
        </div>
      </main>
      {notice&&<div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 border border-[#78653c] bg-[#242117] px-4 py-3 text-xs text-[#e8d9b6] shadow-xl"><CheckCircle2 size={16} className="text-[#d7b66a]"/>{notice}</div>}
    </div>
  );
}
