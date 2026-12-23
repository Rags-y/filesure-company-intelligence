
import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowUpRight,
  Building2, CalendarDays, CheckCircle2, ChevronRight,
  FileText, Landmark, Menu, ShieldCheck, TrendingUp,
  Users, X
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from "recharts";
import "./App.css";

type Filing = {
  id: string;
  form: string;
  filed: string;
  financial_year?: string | null;
  unit?: string;
  revenue?: number;
  profit?: number;
  shareholders?: number;
  directors?: string[];
  name?: string;
  shares?: number;
  raised_inr?: number;
  lender?: string;
  amount_inr?: number;
  capital_inr?: number;
  note?: string;
};

type CompanyData = {
  note?: string;
  company: string;
  filings: Filing[];
};

type Financial = {
  year: string;
  revenue: number;
  profit: number;
  filing: string;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

const inCrores = (lakhs: number) =>
  `₹${(lakhs / 100).toFixed(2)} Cr`;

function normalizeAccounts(filings: Filing[]): Financial[] {
  const accounts = filings.filter((f) => f.form === "Accounts");

  const latestByYear = new Map<string, Filing>();

  for (const filing of accounts) {
    if (!filing.financial_year) continue;

    const existing = latestByYear.get(filing.financial_year);

    // Keep the later filing when a financial year has been revised.
    if (!existing || filing.filed > existing.filed) {
      latestByYear.set(filing.financial_year, filing);
    }
  }

  return [...latestByYear.entries()]
    .map(([year, filing]) => {
      let multiplier = 1;

      if (filing.unit === "rupees") multiplier = 1 / 100000;
      if (filing.unit === "crores") multiplier = 100;

      return {
        year,
        revenue: (filing.revenue ?? 0) * multiplier,
        profit: (filing.profit ?? 0) * multiplier,
        filing: filing.id,
      };
    })
    .sort((a, b) => a.year.localeCompare(b.year));
}


function validateCompanyData(value: unknown): CompanyData {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid JSON: expected a company data object.");
  }

  const candidate = value as Record<string, unknown>;

  if (typeof candidate.company !== "string" || !candidate.company.trim()) {
    throw new Error("Missing or invalid company name.");
  }

  if (!Array.isArray(candidate.filings) || candidate.filings.length === 0) {
    throw new Error("The JSON must contain a non-empty filings array.");
  }

  const allowedUnits = ["rupees", "lakhs", "crores"];

  candidate.filings.forEach((item: unknown, index: number) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`Filing ${index + 1} must be an object.`);
    }

    const filing = item as Record<string, unknown>;

    if (typeof filing.id !== "string" || !filing.id.trim()) {
      throw new Error(`Filing ${index + 1}: missing valid id.`);
    }

    if (typeof filing.form !== "string" || !filing.form.trim()) {
      throw new Error(`Filing ${index + 1}: missing valid form.`);
    }

    if (typeof filing.filed !== "string" || !filing.filed.trim()) {
      throw new Error(`Filing ${index + 1}: missing filing date.`);
    }

    if (filing.form === "Accounts") {
      if (
        typeof filing.financial_year !== "string" ||
        !filing.financial_year.trim()
      ) {
        throw new Error(`Filing ${filing.id}: missing financial year.`);
      }

      if (
        typeof filing.unit !== "string" ||
        !allowedUnits.includes(filing.unit)
      ) {
        throw new Error(`Filing ${filing.id}: unsupported financial unit.`);
      }

      for (const field of ["revenue", "profit"]) {
        if (
          typeof filing[field] !== "number" ||
          !Number.isFinite(filing[field])
        ) {
          throw new Error(`Filing ${filing.id}: ${field} must be a valid number.`);
        }
      }
    }

    for (const field of [
      "shares", "raised_inr", "amount_inr", "capital_inr", "shareholders"
    ]) {
      if (
        filing[field] !== undefined &&
        (typeof filing[field] !== "number" || !Number.isFinite(filing[field]))
      ) {
        throw new Error(`Filing ${filing.id}: invalid ${field} value.`);
      }
    }

    if (
      filing.note !== undefined &&
      typeof filing.note !== "string"
    ) {
      throw new Error(`Filing ${filing.id}: note must be text.`);
    }
  });

  return candidate as unknown as CompanyData;
}

function App() {
  const [data, setData] = useState<CompanyData | null>(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedFile, setSelectedFile] = useState("");
  const [sampleData, setSampleData] = useState<CompanyData | null>(null);
  const [sourceName, setSourceName] = useState("Sample dataset");
  const [uploadError, setUploadError] = useState("");


  useEffect(() => {
    fetch("/data/filings.json")
      .then((response) => {
        if (!response.ok) throw new Error("Could not load company filings.");
        return response.json();
      })
      .then((result: CompanyData) => {
        if (!result.company || !Array.isArray(result.filings)) {
          throw new Error("The JSON file has an invalid structure.");
        }
        const validated = validateCompanyData(result);
        setData(validated);
        setSampleData(validated);
        setSourceName("Sample dataset");
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const financials = useMemo(
    () => (data ? normalizeAccounts(data.filings) : []),
    [data]
  );

  const totalFilings = data?.filings.length ?? 0;
  const latest = financials[financials.length - 1];
  const previous = financials[financials.length - 2];
  const previousIsAnomaly = previous?.year === "2023-24";
const growth = previous && previous.revenue > 0
    ? ((latest.revenue - previous.revenue) / previous.revenue) * 100
    : 0;

  const timeline = data?.filings
    .filter((f) => f.form !== "Accounts")
    .sort((a, b) => a.filed.localeCompare(b.filed)) ?? [];





  if (error) {
    return <main className="loading-state"><AlertTriangle />{error}</main>;
  }

  if (!data || !latest) {
    return <main className="loading-state"><Activity />Loading company intelligence…</main>;
  }


  const alerts = (() => {
    const results: {
      type: "warning" | "info";
      title: string;
      detail: string;
      id: string;
    }[] = [];

    const parseDate = (value: string): number | null => {
      let normalized = value;

      if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
        normalized = `${value.slice(6)}-${value.slice(3, 5)}-${value.slice(0, 2)}`;
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;

      const timestamp = Date.parse(`${normalized}T00:00:00Z`);
      return Number.isNaN(timestamp) ? null : timestamp;
    };

    // Check for unusually low revenue compared with adjacent reported years.
    for (let i = 1; i < financials.length - 1; i++) {
      const previous = financials[i - 1];
      const current = financials[i];
      const next = financials[i + 1];

      if (
        previous.revenue > 0 &&
        current.revenue > 0 &&
        next.revenue > 0 &&
        current.revenue < previous.revenue * 0.25 &&
        next.revenue > current.revenue * 3
      ) {
        results.push({
          type: "warning",
          title: "Unusual revenue movement",
          detail: `FY${current.year} reports ${current.revenue.toFixed(2)} lakh revenue, substantially below the adjacent reported years. Verify the source filing before relying on this figure.`,
          id: current.filing,
        });
      }
    }

    // Identify filings explicitly marked as revised.
    for (const filing of data.filings) {
      if (filing.note?.toLowerCase().includes("revis")) {
        results.push({
          type: "info",
          title: "Revised financial statement",
          detail: `${filing.form} filing ${filing.id} is marked as revised. Review it alongside the original submission.`,
          id: filing.id,
        });
      }
    }

    // Identify repeated filing IDs.
    const idCounts = new Map<string, number>();

    for (const filing of data.filings) {
      idCounts.set(filing.id, (idCounts.get(filing.id) ?? 0) + 1);
    }

    for (const [id, count] of idCounts) {
      if (count > 1) {
        results.push({
          type: "info",
          title: "Duplicate filing ID detected",
          detail: `Filing ID ${id} appears ${count} times in the supplied records. Review the repeated entries.`,
          id,
        });
      }
    }

    // Compare loan registration and repayment filing dates.
    const registrations = data.filings.filter(
      (f) => f.form === "Loan registered"
    );
    const repayments = data.filings.filter(
      (f) => f.form === "Loan repaid"
    );

    for (const repayment of repayments) {
      const matchingRegistration = registrations.find(
        (registration) =>
          registration.lender?.trim().toLowerCase() === repayment.lender?.trim().toLowerCase() &&
          registration.amount_inr === repayment.amount_inr
      );

      if (!matchingRegistration) continue;

      const registrationDate = parseDate(matchingRegistration.filed);
      const repaymentDate = parseDate(repayment.filed);

      if (
        registrationDate !== null &&
        repaymentDate !== null &&
        repaymentDate < registrationDate
      ) {
        results.push({
          type: "warning",
          title: "Loan filing chronology",
          detail: `The repayment filing ${repayment.id} is dated before registration filing ${matchingRegistration.id} for the same lender and amount. The sequence needs verification.`,
          id: repayment.id,
        });
      }
    }

    return results;
  })();

  const incorporation = data.filings.find((f) => f.form === "Incorporation");
const shareAllotments = data.filings.filter((f) => f.form === "Share allotment");
const directorChanges = data.filings.filter(
  (f) => f.form === "Director joined" || f.form === "Director left"
);
const latestAccounts = financials[financials.length - 1];

const formatDate = (date: string) => {
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00`)
    : /^\d{2}\/\d{2}\/\d{4}$/.test(date)
      ? new Date(`${date.slice(6)}-${date.slice(3, 5)}-${date.slice(0, 2)}T00:00:00`)
      : null;

  return parsed && !Number.isNaN(parsed.getTime())
    ? parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : date;
};

const navItems = ["Overview", "Financials", "Timeline", "Filings"];

  const renderOverview = () => (
    <>
      <section className="hero">
        <div>
          <div className="eyebrow"><span className="live-dot" /> COMPANY INTELLIGENCE</div>
          <h1>{data.company}</h1>
          <p className="hero-subtitle">
            A clear view of the company's filings, financial journey and key events.
          </p>
          <div className="hero-meta">
            <span><Building2 size={15} /> Private limited company</span>
            {incorporation && (
              <span>
                <CalendarDays size={15} /> Incorporated {formatDate(incorporation.filed)}
              </span>
            )}
            <span><FileText size={15} /> {totalFilings} filings reviewed</span>
          </div>
        </div>
        <div className="hero-mark"><Landmark size={36} /></div>
      </section>

      <section className="metric-grid">
        <article className="metric-card">
          <div className="metric-label">LATEST REVENUE <TrendingUp size={17} /></div>
          <div className="metric-value">{inCrores(latest.revenue)}</div>
          <div className="metric-foot">
  {previousIsAnomaly ? (
    <span className="warning-text">YoY comparison unreliable · FY2023–24 anomaly</span>
  ) : (
    <><span className="positive"><ArrowUpRight size={14} /> {growth.toFixed(1)}%</span> vs previous reported year</>
  )}
</div>
        </article>
        <article className="metric-card">
          <div className="metric-label">LATEST PROFIT <Activity size={17} /></div>
          <div className="metric-value">{inCrores(latest.profit)}</div>
          <div className="metric-foot">Reported FY {latest.year}</div>
        </article>
        <article className="metric-card">
          <div className="metric-label">REPORTED YEARS <CalendarDays size={17} /></div>
          <div className="metric-value">{financials.length}</div>
          <div className="metric-foot">Financial statements available</div>
        </article>
        <article className="metric-card">
          <div className="metric-label">DATA QUALITY FLAGS <ShieldCheck size={17} /></div>
          <div className="metric-value">{alerts.length}</div>
          <div className="metric-foot"><span className="warning-text">Needs attention</span> across filings</div>
        </article>
      </section>

      <section className="content-grid">
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <div className="section-kicker">FINANCIAL PERFORMANCE</div>
              <h2>Revenue over time</h2>
              <p>Reported revenue, normalized to ₹ lakh</p>
            </div>
            <span className="chart-legend"><i /> Revenue</span>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={financials} margin={{ top: 12, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#287a67" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#287a67" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e9eee9" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: "#7a8580" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#7a8580" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`₹${Number(value).toFixed(2)} lakh`, "Revenue"]}
                  contentStyle={{ borderRadius: 12, border: "1px solid #e5ebe6", fontSize: 12 }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#287a67" strokeWidth={2.5} fill="url(#revenueFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-note"><AlertTriangle size={15} /> FY2023–24 contains an unusual reported value. It has not been silently adjusted.</div>
        </article>

        <article className="panel story-panel">
          <div className="panel-heading">
            <div>
              <div className="section-kicker">THE BIG PICTURE</div>
              <h2>Company at a glance</h2>
              <p>What the filings tell us</p>
            </div>
          </div>
          <div className="story-list">
            {incorporation && (
              <div className="story-item">
                <span className="story-icon"><Building2 /></span>
                <div>
                  <strong>Company incorporated</strong>
                  <p>
                    Incorporated on {formatDate(incorporation.filed)}
                    {incorporation.capital_inr !== undefined
                      ? ` with initial capital of ${money(incorporation.capital_inr)}.`
                      : "."}
                  </p>
                </div>
              </div>
            )}

            {shareAllotments.map((filing) => (
              <div className="story-item" key={filing.id}>
                <span className="story-icon"><TrendingUp /></span>
                <div>
                  <strong>Share allotment recorded</strong>
                  <p>
                    {filing.shares?.toLocaleString("en-IN") ?? "Unspecified"} shares
                    {filing.raised_inr !== undefined
                      ? `; ${money(filing.raised_inr)} raised`
                      : ""}
                    {" · "}{formatDate(filing.filed)}.
                  </p>
                </div>
              </div>
            ))}

            {directorChanges.length > 0 && (
              <div className="story-item">
                <span className="story-icon"><Users /></span>
                <div>
                  <strong>Leadership changes recorded</strong>
                  <p>
                    {directorChanges
                      .map((f) => `${f.name ?? "A director"} ${f.form === "Director joined" ? "joined" : "left"}`)
                      .join("; ")}.
                  </p>
                </div>
              </div>
            )}

            {latestAccounts && (
              <div className="story-item">
                <span className="story-icon"><Landmark /></span>
                <div>
                  <strong>Latest reported financial year</strong>
                  <p>
                    FY{latestAccounts.year} revenue: {inCrores(latestAccounts.revenue)},
                    {" "}profit: {inCrores(latestAccounts.profit)}.
                  </p>
                </div>
              </div>
            )}

            {!incorporation && shareAllotments.length === 0 && directorChanges.length === 0 && !latestAccounts && (
              <p>No major company events could be identified in the supplied filings.</p>
            )}
          </div>
        </article>
      </section>

      <section className="panel alerts-panel">
        <div className="panel-heading">
          <div><div className="section-kicker">REVIEW BEFORE YOU RELY</div><h2>Signals that need attention</h2><p>Transparent checks based on the supplied filings</p></div>
          <span className="alert-count">{alerts.length} signals</span>
        </div>
        <div className="alert-list">
          {alerts.map((alert) => (
            <button className="alert-row" key={alert.id + alert.title} onClick={() => { setActiveTab("Filings"); setSelectedFile(alert.id); }}>
              <span className={alert.type === "warning" ? "alert-icon warning" : "alert-icon info"}>
                <AlertTriangle size={17} />
              </span>
              <span className="alert-copy"><strong>{alert.title}</strong><small>{alert.detail}</small></span>
              <span className="alert-ref">{alert.id}</span><ChevronRight size={17} />
            </button>
          ))}
        </div>
      </section>
    </>
  );

  const renderFinancials = () => (
    <section className="panel page-panel">
      <div className="section-kicker">FINANCIAL RECORDS</div>
      <h2>Revenue & profitability</h2>
      <p className="page-description">All values converted to ₹ lakh. Revised FY2021–22 filing is used; duplicate records are counted once.</p>
      <div className="table-scroll"><table><thead><tr><th>Financial year</th><th>Revenue</th><th>Profit / loss</th><th>Source</th></tr></thead>
        <tbody>{financials.map((f) => <tr key={f.year}><td>FY {f.year}</td><td>{money(f.revenue * 100000)}</td><td className={f.profit < 0 ? "negative" : "positive"}>{money(f.profit * 100000)}</td><td>{f.filing}</td></tr>)}</tbody>
      </table></div>
      <div className="chart-note"><AlertTriangle size={15} /> FY2020–21 has no accounts filing in the supplied dataset. No value has been estimated.</div>
    </section>
  );

  const renderTimeline = () => (
    <section className="panel page-panel">
      <div className="section-kicker">CORPORATE HISTORY</div><h2>Key company events</h2>
      <p className="page-description">A chronological view of non-financial filings.</p>
      <div className="timeline">{timeline.map((f) => (
        <div className="timeline-row" key={f.id}><div className="timeline-marker" /><div className="timeline-date">{f.filed}</div><div className="timeline-content"><strong>{f.form}</strong><p>{f.form === "Incorporation" ? `Company incorporated with capital of ${money(f.capital_inr ?? 0)}.` : f.form === "Share allotment" ? `${(f.shares ?? 0).toLocaleString("en-IN")} shares; ${money(f.raised_inr ?? 0)} raised.` : f.form === "Director left" || f.form === "Director joined" ? `${f.name ?? "Director"} ${f.form === "Director left" ? "left the board." : "joined the board."}` : f.form.startsWith("Loan") ? `${f.form === "Loan registered" ? "Loan registered" : "Loan repayment recorded"}: ${money(f.amount_inr ?? 0)} — ${f.lender ?? "Lender not specified"}.` : `${f.shareholders ?? "—"} shareholders recorded.`}</p></div></div>
      ))}</div>
    </section>
  );

  const renderFilings = () => (
    <section className="panel page-panel">
      <div className="section-kicker">SOURCE REGISTER</div><h2>All company filings</h2>
      <p className="page-description">
        {data.filings.length} original records supplied, including any duplicate or revised submissions.
      </p>
      <div className="table-scroll"><table><thead><tr><th>Filing ID</th><th>Filing type</th><th>Date filed</th><th>Financial year</th><th>Details</th></tr></thead>
        <tbody>{data.filings.map((f, i) => <tr key={`${f.id}-${i}`} className={selectedFile === f.id ? "selected-row" : ""}><td><strong>{f.id}</strong></td><td>{f.form}</td><td>{f.filed}</td><td>{f.financial_year ?? "—"}</td><td>{f.form === "Accounts" ? `${f.unit}: ${f.revenue} revenue` : f.form === "Share allotment" ? `${f.shares?.toLocaleString("en-IN")} shares` : f.form.startsWith("Loan") ? `${f.lender}, ${money(f.amount_inr ?? 0)}` : f.name ?? f.directors?.join(", ") ?? "—"}</td></tr>)}</tbody>
      </table></div>
    </section>
  );

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand"><span className="brand-symbol">F</span><span>filesure<span className="brand-dot">.</span><small>COMPANY INTELLIGENCE</small></span></div>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace"><span className="workspace-icon"><Building2 size={17} /></span><span><strong>Company overview</strong><small>Research workspace</small></span></div>
        <div className="nav-label">ANALYSIS</div>
        <nav>{navItems.map((item) => <button key={item} className={activeTab === item ? "nav-item active" : "nav-item"} onClick={() => { setActiveTab(item); setMobileMenu(false); }}><span>{item === "Overview" ? <Activity /> : item === "Financials" ? <TrendingUp /> : item === "Timeline" ? <CalendarDays /> : <FileText />}</span>{item}{item === "Overview" && <i />}</button>)}</nav>
        <div className="sidebar-bottom"><div className="secure-label"><ShieldCheck size={16} /> SOURCE-BASED INSIGHTS</div><p>Figures are taken from the supplied fictional filings. Anomalies are flagged, not corrected.</p><div className="profile"><span>RK</span><div><strong>Research view</strong><small>Demo workspace</small></div></div></div>
      </aside>

      {mobileMenu && <button className="mobile-backdrop" onClick={() => setMobileMenu(false)} aria-label="Close menu" />}
      <main className="main-area">
        <header className="topbar"><button className="menu-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation">{mobileMenu ? <X /> : <Menu />}</button><div className="breadcrumb">Workspace <ChevronRight size={14} /> <strong>{activeTab}</strong></div><div className="topbar-right">
            <span className="fictional-tag">FICTIONAL DATASET</span>
            <label className="upload-button" htmlFor="company-json-upload">
              <FileText size={15} /> Upload JSON
            </label>
            <input
              id="company-json-upload"
              className="visually-hidden"
              type="file"
              accept=".json,application/json"
              onChange={async (event) => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                if (!file) return;

                setUploadError("");

                if (file.size > 2 * 1024 * 1024) {
                  setUploadError("File is too large. Maximum upload size is 2 MB.");
                  input.value = "";
                  return;
                }

                try {
                  const parsed: unknown = JSON.parse(await file.text());
                  const validated = validateCompanyData(parsed);

                  setData(validated);
                  setSourceName(file.name);
                  setSelectedFile("");
                  setActiveTab("Overview");
                  setMobileMenu(false);
                } catch (err) {
                  setUploadError(
                    err instanceof Error
                      ? err.message
                      : "Could not read this JSON file."
                  );
                }

                input.value = "";
              }}
            />
            <button
              className="reset-button"
              type="button"
              disabled={!sampleData}
              onClick={() => {
                if (!sampleData) return;
                setData(sampleData);
                setSourceName("Sample dataset");
                setUploadError("");
                setSelectedFile("");
                setActiveTab("Overview");
              }}
            >
              Reset sample
            </button>
            <span className="avatar">RK</span>
          </div></header>
        <div className="page-content">
          {uploadError && (
              <div className="upload-error" role="alert">
                <AlertTriangle size={16} /> {uploadError}
              </div>
            )}
            <div className="page-topline"><span>COMPANY PROFILE / INDIA</span><span><CheckCircle2 size={14} /> {sourceName}</span></div>
          {activeTab === "Overview" ? renderOverview() : activeTab === "Financials" ? renderFinancials() : activeTab === "Timeline" ? renderTimeline() : renderFilings()}
          <footer className="footer"><span>FILE SURE <b>·</b> COMPANY INTELLIGENCE</span><span>Built from source filings <b>·</b> Figures are fictional</span></footer>
        </div>
      </main>
    </div>
  );
}

export default App;
