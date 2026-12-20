import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  LayoutDashboard, Building2, Layers3, Calculator, FileText, Users, Settings,
  Search, Bell, Plus, ArrowUpRight, Wallet, Home, Menu, X, ChevronDown,
  Sparkles, Download, MessageCircle, RefreshCw, CircleHelp
} from "lucide-react";
import { isSupabaseConfigured } from "../lib/supabase";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TAJ MISR | Offer Studio" },
      { name: "description", content: "TAJ MISR real estate offer management workspace." },
    ],
  }),
  component: Index,
});

type Section = "Overview" | "Projects" | "Units & Availability" | "Cut Plans" | "Payment Plans" | "Offer Studio" | "Clients";

const navigation: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Projects", icon: Building2 },
  { label: "Units & Availability", icon: Home },
  { label: "Cut Plans", icon: Layers3 },
  { label: "Payment Plans", icon: Calculator },
  { label: "Offer Studio", icon: FileText },
  { label: "Clients", icon: Users },
];

function Index() {
  const [active, setActive] = useState<Section>("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projects, setProjects] = useState<string[]>([]);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [search, setSearch] = useState("");
  const [price, setPrice] = useState("9784375");
  const [down, setDown] = useState("5");
  const [years, setYears] = useState("15");
  const [installment, setInstallment] = useState("quarterly");

  const plan = useMemo(() => {
    const total = Math.max(0, Number(price) || 0);
    const percent = Math.min(100, Math.max(0, Number(down) || 0));
    const upfront = total * percent / 100;
    const balance = total - upfront;
    const count = Math.max(1, (Number(years) || 1) * (installment === "monthly" ? 12 : installment === "quarterly" ? 4 : 1));
    return { upfront, balance, payment: balance / count, count };
  }, [price, down, years, installment]);

  const money = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
  const addProject = () => {
    const name = projectName.trim();
    if (!name) return;
    setProjects((current) => current.includes(name) ? current : [...current, name]);
    setProjectName("");
    setShowProjectForm(false);
  };

  const pageTitle = active === "Overview" ? "Good evening" : active;
  const pageSubtitle = active === "Overview"
    ? "Your real estate sales workspace, all in one place."
    : "Manage your property inventory and sales workflow.";

  return (
    <div className="min-h-screen bg-[#11110f] text-[#f4f0e7]">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[258px] flex-col border-r border-[#383326] bg-[#171713] transition-transform lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-[88px] items-center justify-between border-b border-[#383326] px-6">
          <div>
            <div className="font-display text-[27px] tracking-[0.18em] text-[#d7b66a]">TAJ MISR</div>
            <div className="mt-0.5 text-[9px] tracking-[0.28em] text-[#8d846f]">OFFER STUDIO</div>
          </div>
          <button className="text-[#a69b82] lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={19}/></button>
        </div>
        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#77705f]">Workspace</p>
          <nav className="space-y-1">
            {navigation.map(({ label, icon: Icon }) => (
              <button key={label} onClick={() => { setActive(label); setSidebarOpen(false); }} className={`flex w-full items-center gap-3 rounded-md px-3 py-3 text-left text-[13px] transition ${active === label ? "bg-[#3a3221] text-[#e4c477]" : "text-[#aaa391] hover:bg-[#24231d] hover:text-[#f4f0e7]"}`}>
                <Icon size={17} strokeWidth={1.7}/><span>{label}</span>
                {label === "Overview" && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#d7b66a]"/>}
              </button>
            ))}
          </nav>
        </div>
        <div className="mt-auto border-t border-[#383326] p-4">
          <div className="rounded-md border border-[#3b3527] bg-[#201f19] p-3">
            <div className="flex items-center gap-2 text-xs text-[#d7b66a]"><Sparkles size={14}/> Premium workspace</div>
            <p className="mt-2 text-[11px] leading-5 text-[#938b79]">A focused space for projects, inventory and client offers.</p>
          </div>
          <button className="mt-4 flex w-full items-center gap-3 px-3 py-2 text-xs text-[#938b79] hover:text-white"><Settings size={16}/> Settings</button>
          <div className="mt-3 flex items-center gap-3 border-t border-[#383326] pt-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#8b7544] bg-[#342d1e] text-xs text-[#e2c477]">TM</div>
            <div><div className="text-xs font-medium">TAJ MISR</div><div className="mt-0.5 text-[10px] text-[#817967]">Administrator</div></div>
            <ChevronDown className="ml-auto text-[#817967]" size={15}/>
          </div>
        </div>
      </aside>

      {sidebarOpen && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)}/>}

      <main className="min-h-screen lg:ml-[258px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[#302d25] bg-[#11110f]/95 px-5 backdrop-blur md:px-9">
          <div className="flex items-center gap-3">
            <button className="text-[#b8ad96] lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={21}/></button>
            <div className="hidden text-[10px] uppercase tracking-[0.2em] text-[#817967] sm:block">TAJ MISR <span className="mx-2 text-[#665a3d]">/</span> {active}</div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 rounded-full border border-[#373326] px-3 py-1.5 sm:flex">
              <span className={`h-1.5 w-1.5 rounded-full ${isSupabaseConfigured ? "bg-emerald-400" : "bg-amber-400"}`}/>
              <span className="text-[10px] text-[#aaa18e]">{isSupabaseConfigured ? "Cloud configured" : "Cloud setup needed"}</span>
            </div>
            <button className="relative text-[#a99f8a]" aria-label="Notifications"><Bell size={18}/><span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[#d7b66a]"/></button>
            <div className="h-8 w-8 rounded-full border border-[#7c6940] bg-[#342d1e] flex items-center justify-center text-[10px] text-[#e1c477]">TM</div>
          </div>
        </header>

        <div className="mx-auto max-w-[1450px] px-5 py-8 md:px-9 md:py-10">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">PROPERTY MANAGEMENT</p>
              <h1 className="mt-2 text-4xl font-medium text-[#f0eadc] md:text-[42px]">{pageTitle}<span className="text-[#d7b66a]">.</span></h1>
              <p className="mt-2 text-sm text-[#898371]">{pageSubtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { setActive("Projects"); setShowProjectForm(true); }} className="flex items-center gap-2 rounded-sm border border-[#6e5c35] px-4 py-2.5 text-xs text-[#dfc27b] transition hover:bg-[#2b261b]"><Plus size={15}/> Add project</button>
              <button onClick={() => setActive("Offer Studio")} className="flex items-center gap-2 rounded-sm bg-[#d7b66a] px-4 py-2.5 text-xs font-semibold text-[#17150f] transition hover:bg-[#e7ca83]"><Sparkles size={15}/> Create an offer</button>
            </div>
          </div>

          {active === "Overview" && <>
            <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Total projects", value: String(projects.length), note: "Added to your workspace", icon: Building2 },
                { label: "Units in inventory", value: "—", note: "Connect your inventory sheet", icon: Home },
                { label: "Available units", value: "—", note: "Live availability sync pending", icon: Layers3 },
                { label: "Offers created", value: "0", note: "Your offer activity", icon: FileText },
              ].map(({ label, value, note, icon: Icon }) => <div key={label} className="rounded-sm border border-[#393529] bg-[#191915] p-5">
                <div className="flex items-center justify-between"><span className="text-[11px] tracking-wide text-[#938b79]">{label}</span><Icon size={17} className="text-[#b89b5b]"/></div>
                <div className="mt-5 font-display text-4xl text-[#e8d9b6]">{value}</div>
                <div className="mt-2 text-[10px] text-[#777160]">{note}</div>
              </div>)}
            </div>

            <div className="mt-7 grid gap-5 xl:grid-cols-[1.45fr_1fr]">
              <section className="rounded-sm border border-[#393529] bg-[#191915] p-6 md:p-7">
                <div className="flex items-center justify-between">
                  <div><p className="eyebrow">GET STARTED</p><h2 className="mt-2 text-2xl text-[#eee6d5]">Your workspace</h2></div>
                  <span className="rounded-full border border-[#4a402a] px-3 py-1 text-[10px] text-[#c4a969]">01 / 04</span>
                </div>
                <p className="mt-2 max-w-lg text-xs leading-6 text-[#8e8776]">Set up your project inventory first. Then build payment plans and prepare branded offers for your clients.</p>
                <div className="mt-7 space-y-4">
                  {[
                    ["01", "Add your projects", "Create the projects you market."],
                    ["02", "Import units & availability", "Bring in your Excel or Google Sheets data."],
                    ["03", "Prepare a payment plan", "Calculate down payments and installments."],
                    ["04", "Create a branded offer", "Prepare a client-ready offer to share."],
                  ].map(([n, title, desc], i) => <button key={n} onClick={() => setActive(i === 0 ? "Projects" : i === 1 ? "Units & Availability" : i === 2 ? "Payment Plans" : "Offer Studio")} className="group flex w-full items-center gap-4 border-b border-[#302e26] pb-4 text-left last:border-0 last:pb-0">
                    <span className="font-display text-xl text-[#b89b5b]">{n}</span><span className="flex-1"><span className="block text-xs text-[#e4ddce]">{title}</span><span className="mt-1 block text-[10px] text-[#7e7868]">{desc}</span></span><ArrowUpRight size={16} className="text-[#70664f] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#d7b66a]"/>
                  </button>)}
                </div>
              </section>

              <section className="rounded-sm border border-[#393529] bg-[#191915] p-6 md:p-7">
                <p className="eyebrow">QUICK PAYMENT ESTIMATOR</p><h2 className="mt-2 text-2xl text-[#eee6d5]">Calculate a plan</h2>
                <div className="mt-5 space-y-3">
                  <label className="block text-[10px] text-[#938b79]">Unit total price (EGP)<input value={price} onChange={e=>setPrice(e.target.value)} inputMode="numeric" className="mt-1.5 w-full rounded-sm border border-[#464031] bg-[#11110f] px-3 py-2.5 text-sm text-[#eee6d5] outline-none focus:border-[#b89b5b]"/></label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-[10px] text-[#938b79]">Down payment %<input value={down} onChange={e=>setDown(e.target.value)} type="number" min="0" max="100" className="mt-1.5 w-full rounded-sm border border-[#464031] bg-[#11110f] px-3 py-2.5 text-sm text-[#eee6d5] outline-none focus:border-[#b89b5b]"/></label>
                    <label className="block text-[10px] text-[#938b79]">Years<input value={years} onChange={e=>setYears(e.target.value)} type="number" min="1" className="mt-1.5 w-full rounded-sm border border-[#464031] bg-[#11110f] px-3 py-2.5 text-sm text-[#eee6d5] outline-none focus:border-[#b89b5b]"/></label>
                  </div>
                  <label className="block text-[10px] text-[#938b79]">Installment frequency<select value={installment} onChange={e=>setInstallment(e.target.value)} className="mt-1.5 w-full rounded-sm border border-[#464031] bg-[#11110f] px-3 py-2.5 text-xs text-[#eee6d5] outline-none"><option value="quarterly">Quarterly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
                </div>
                <div className="mt-5 rounded-sm border border-[#55482e] bg-[#242117] p-4">
                  <div className="flex justify-between text-[10px] text-[#a79c83]"><span>Down payment</span><strong className="text-[#e3c77e]">{money(plan.upfront)} EGP</strong></div>
                  <div className="mt-2 flex justify-between text-[10px] text-[#a79c83]"><span>Remaining balance</span><strong className="text-[#e3c77e]">{money(plan.balance)} EGP</strong></div>
                  <div className="mt-4 border-t border-[#4b422d] pt-3"><div className="text-[10px] text-[#a79c83]">Equal {installment} installment · {plan.count} payments</div><div className="mt-1 font-display text-3xl text-[#e9d39b]">{money(plan.payment)} <span className="font-sans text-[10px]">EGP</span></div></div>
                </div>
              </section>
            </div>

            <section className="mt-5 rounded-sm border border-[#393529] bg-[#191915] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">RECENT ACTIVITY</p><h2 className="mt-2 text-xl text-[#eee6d5]">Workspace activity</h2></div><span className="text-[10px] text-[#777160]">Updates will appear here</span></div>
              <div className="mt-6 flex items-center gap-3 rounded-sm border border-dashed border-[#464031] px-4 py-5 text-xs text-[#817967]"><CircleHelp size={17} className="text-[#b89b5b]"/> Your activity will show here as you add projects and create offers.</div>
            </section>
          </>}

          {active === "Projects" && <section className="mt-8 rounded-sm border border-[#393529] bg-[#191915] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">PORTFOLIO</p><h2 className="mt-2 text-2xl">Projects</h2></div><button onClick={()=>setShowProjectForm(v=>!v)} className="flex items-center gap-2 bg-[#d7b66a] px-4 py-2.5 text-xs font-semibold text-[#17150f]"><Plus size={15}/> New project</button></div>
            {showProjectForm && <div className="mt-6 flex flex-col gap-2 sm:flex-row"><input autoFocus value={projectName} onChange={e=>setProjectName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addProject()} placeholder="Enter project name" className="flex-1 rounded-sm border border-[#464031] bg-[#11110f] px-3 py-3 text-xs outline-none focus:border-[#b89b5b]"/><button onClick={addProject} className="bg-[#d7b66a] px-5 py-3 text-xs font-semibold text-[#17150f]">Save project</button></div>}
            <div className="mt-6">{projects.length===0 ? <div className="rounded-sm border border-dashed border-[#464031] py-14 text-center"><Building2 size={25} className="mx-auto text-[#9f8750]"/><p className="mt-3 text-sm text-[#d9d0bd]">No projects added yet</p><p className="mt-1 text-[11px] text-[#817967]">Add your first project to start organizing inventory.</p></div> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{projects.map(p=><div key={p} className="border border-[#464031] bg-[#201f19] p-4"><Building2 size={18} className="text-[#c3a45e]"/><p className="mt-4 text-sm">{p}</p><p className="mt-1 text-[10px] text-[#817967]">Project workspace</p></div>)}</div>}</div>
          </section>}

          {active === "Units & Availability" && <section className="mt-8 rounded-sm border border-[#393529] bg-[#191915] p-7"><p className="eyebrow">INVENTORY MANAGEMENT</p><h2 className="mt-2 text-2xl">Units & Availability</h2><p className="mt-3 max-w-xl text-xs leading-6 text-[#8e8776]">The inventory importer will map your Excel columns, update prices and areas, and sync availability from your connected Google Sheet. Existing manual edits can be protected during updates.</p><div className="mt-6 flex flex-wrap gap-3"><button className="flex items-center gap-2 border border-[#6e5c35] px-4 py-3 text-xs text-[#dfc27b]"><Download size={15}/> Import Excel (coming next)</button><button className="flex items-center gap-2 border border-[#464031] px-4 py-3 text-xs text-[#aaa18e]"><RefreshCw size={15}/> Google Sheets sync setup</button></div></section>}

          {active === "Payment Plans" && <section className="mt-8 rounded-sm border border-[#393529] bg-[#191915] p-6"><p className="eyebrow">FINANCIAL TOOLS</p><h2 className="mt-2 text-2xl">Payment Plans</h2><p className="mt-2 text-xs text-[#8e8776]">Use the live estimator on your Overview page to calculate equal monthly, quarterly or yearly installments.</p><button onClick={()=>setActive("Overview")} className="mt-5 border border-[#6e5c35] px-4 py-2.5 text-xs text-[#dfc27b]">Open payment estimator</button></section>}

          {active === "Cut Plans" && <section className="mt-8 rounded-sm border border-[#393529] bg-[#191915] p-7"><p className="eyebrow">UNIT VISUALIZATION</p><h2 className="mt-2 text-2xl">Cut Plans</h2><p className="mt-3 text-xs leading-6 text-[#8e8776]">Upload a project cut plan to select units, highlight availability and prepare a visual unit offer. The interactive plan viewer is the next module to connect.</p></section>}

          {active === "Offer Studio" && <section className="mt-8 rounded-sm border border-[#393529] bg-[#191915] p-7"><p className="eyebrow">CLIENT PRESENTATION</p><h2 className="mt-2 text-2xl">Offer Studio</h2><p className="mt-3 text-xs leading-6 text-[#8e8776]">Create branded property offers with project details, unit area, view, price, payment plan and delivery information. PDF export and WhatsApp sharing will be connected after the inventory module.</p><div className="mt-6 flex flex-wrap gap-3"><button className="flex items-center gap-2 bg-[#d7b66a] px-4 py-3 text-xs font-semibold text-[#17150f]"><FileText size={15}/> Offer builder (coming next)</button><button className="flex items-center gap-2 border border-[#464031] px-4 py-3 text-xs text-[#aaa18e]"><MessageCircle size={15}/> WhatsApp sharing</button></div></section>}

          {active === "Clients" && <section className="mt-8 rounded-sm border border-[#393529] bg-[#191915] p-7"><p className="eyebrow">RELATIONSHIP MANAGEMENT</p><h2 className="mt-2 text-2xl">Clients</h2><div className="mt-5 flex max-w-md items-center gap-2 border border-[#464031] bg-[#11110f] px-3"><Search size={15} className="text-[#817967]"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search clients..." className="w-full bg-transparent py-3 text-xs outline-none"/></div><p className="mt-6 text-xs text-[#817967]">Your client list will appear here when client records are enabled.</p></section>}

          <footer className="mt-10 flex flex-col justify-between gap-2 border-t border-[#302d25] py-5 text-[10px] text-[#6f695b] sm:flex-row"><span>© 2026 TAJ MISR · OFFER STUDIO</span><span>Private real estate workspace</span></footer>
        </div>
      </main>
    </div>
  );
}
