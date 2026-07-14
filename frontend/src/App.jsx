import { useState, useEffect, useCallback } from "react";

// Backend base URL — set VITE_API_URL in .env for production
const API = import.meta.env.VITE_API_URL || "";

// ── Shared UI ──────────────────────────────────────────────────────────────

const Badge = ({ type, children }) => {
  const styles = {
    success: { background: "rgba(52,211,153,.15)",  color: "#34d399" },
    danger:  { background: "rgba(248,113,113,.15)", color: "#f87171" },
    info:    { background: "rgba(108,142,245,.15)", color: "#6c8ef5" },
    warning: { background: "rgba(251,191,36,.15)",  color: "#fbbf24" },
  };
  return (
    <span style={{
      ...(styles[type] || styles.info),
      padding: "2px 10px", borderRadius: 20,
      fontSize: 11, fontWeight: 600, display: "inline-block",
    }}>{children}</span>
  );
};

const Toast = ({ msg, type, visible }) => (
  <div style={{
    position: "fixed", bottom: 24, right: 24, zIndex: 9999,
    background: "#21253a",
    border: `1px solid ${type === "error" ? "#f87171" : "#34d399"}`,
    color: type === "error" ? "#f87171" : "#34d399",
    borderRadius: 10, padding: "10px 20px", fontSize: 13,
    transition: "all 0.3s", opacity: visible ? 1 : 0,
    transform: visible ? "translateY(0)" : "translateY(20px)",
    pointerEvents: "none",
  }}>{msg}</div>
);

const Modal = ({ open, title, children, onClose }) => {
  if (!open) return null;
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,.55)",
      zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center",
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: "#21253a", border: "1px solid #2e3350",
        borderRadius: 14, padding: "1.75rem", width: 420, maxWidth: "95vw",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 500 }}>{title}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#8892a4", fontSize: 22, lineHeight: 1 }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
};

const Field = ({ label, children }) => (
  <div style={{ marginBottom: "1rem" }}>
    <label style={{ display: "block", fontSize: 12, color: "#8892a4", marginBottom: 5 }}>{label}</label>
    {children}
  </div>
);

const iStyle = {
  width: "100%", background: "#1a1d27", border: "1px solid #2e3350",
  color: "#e2e8f0", borderRadius: 8, padding: "8px 12px", fontSize: 13,
  outline: "none", boxSizing: "border-box",
};

const StatCard = ({ label, value, color }) => (
  <div style={{ background: "#21253a", borderRadius: 10, padding: "1rem", minWidth: 120 }}>
    <div style={{ fontSize: 28, fontWeight: 500, color: color || "#e2e8f0" }}>{value ?? "—"}</div>
    <div style={{ fontSize: 12, color: "#8892a4", marginTop: 2 }}>{label}</div>
  </div>
);

const EmptyRow = ({ cols, msg }) => (
  <tr><td colSpan={cols} style={{ textAlign: "center", padding: "2.5rem", color: "#8892a4", fontSize: 13 }}>{msg}</td></tr>
);

const Th = ({ children }) => (
  <th style={{ textAlign: "left", padding: "10px 14px", color: "#8892a4", fontWeight: 500, fontSize: 12, borderBottom: "1px solid #2e3350" }}>{children}</th>
);
const Td = ({ children, style }) => (
  <td style={{ padding: "10px 14px", borderBottom: "1px solid #2e3350", fontSize: 13, ...style }}>{children}</td>
);

// ── API helper ─────────────────────────────────────────────────────────────

async function apiFetch(path, opts = {}) {
  const res = await fetch(API + path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const data = await res.json();
  return { ok: res.ok, data };
}

// ── Dashboard ──────────────────────────────────────────────────────────────

function Dashboard() {
  const [stats,  setStats]  = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    Promise.all([apiFetch("/api/stats"), apiFetch("/api/borrows")]).then(([s, b]) => {
      if (s.ok) setStats(s.data);
      if (b.ok) setRecent(b.data.slice(0, 8));
    });
  }, []);

  return (
    <div>
      <h2 style={{ fontSize: 18, fontWeight: 500, marginBottom: "1.5rem" }}>Dashboard</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 12, marginBottom: "2rem" }}>
        <StatCard label="Total Books"  value={stats?.total_books} />
        <StatCard label="Available"    value={stats?.avail_books}   color="#34d399" />
        <StatCard label="Members"      value={stats?.total_members} />
        <StatCard label="Active Loans" value={stats?.active_loans}  color="#6c8ef5" />
        <StatCard label="Overdue"      value={stats?.overdue}       color="#f87171" />
      </div>
      <h3 style={{ fontSize: 15, fontWeight: 500, marginBottom: "1rem" }}>Recent activity</h3>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><Th>Book</Th><Th>Member</Th><Th>Borrowed</Th><Th>Due</Th><Th>Status</Th></tr></thead>
          <tbody>
            {recent.length === 0
              ? <EmptyRow cols={5} msg="No activity yet." />
              : recent.map(b => (
                <tr key={b.id}>
                  <Td>{b.title}</Td>
                  <Td>{b.member_name}</Td>
                  <Td style={{ color: "#8892a4" }}>{b.borrow_date}</Td>
                  <Td style={{ color: "#8892a4" }}>{b.due_date}</Td>
                  <Td>
                    {b.status === "returned"
                      ? <Badge type="success">Returned</Badge>
                      : b.overdue
                      ? <Badge type="danger">Overdue</Badge>
                      : <Badge type="info">Borrowed</Badge>}
                  </Td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Books ──────────────────────────────────────────────────────────────────

function Books({ showToast }) {
  const [books,  setBooks]  = useState([]);
  const [search, setSearch] = useState("");
  const [modal,  setModal]  = useState(false);
  const [form,   setForm]   = useState({ title: "", author: "", isbn: "", genre: "Fiction", quantity: 1 });

  const load = useCallback(async (q = "") => {
    const { ok, data } = await apiFetch("/api/books?q=" + encodeURIComponent(q));
    if (ok) setBooks(data);
  }, []);

  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!form.title || !form.author || !form.isbn) { showToast("Fill all required fields", "error"); return; }
    const { ok, data } = await apiFetch("/api/books", { method: "POST", body: JSON.stringify(form) });
    if (ok) {
      showToast(data.message);
      setModal(false);
      setForm({ title: "", author: "", isbn: "", genre: "Fiction", quantity: 1 });
      load(search);
    } else {
      showToast(data.error, "error");
    }
  };

  const remove = async (id) => {
    if (!confirm("Remove this book?")) return;
    const { ok, data } = await apiFetch("/api/books/" + id, { method: "DELETE" });
    ok ? (showToast(data.message), load(search)) : showToast(data.error, "error");
  };

  const genres = ["Fiction", "Non-Fiction", "Technology", "Science", "History", "Self-Help", "Dystopian", "Biography", "Other"];
  const btn = (extra = {}) => ({
    padding: "8px 18px", borderRadius: 8, border: "1px solid #6c8ef5",
    background: "rgba(108,142,245,.15)", color: "#6c8ef5",
    cursor: "pointer", fontSize: 13, fontWeight: 500, ...extra,
  });

  return (
    <div>
      <h2 style={{ fontSize: 18, fontWeight: 500, marginBottom: "1.25rem" }}>Books</h2>
      <div style={{ display: "flex", gap: 10, marginBottom: "1rem", flexWrap: "wrap" }}>
        <input style={{ ...iStyle, flex: 1, minWidth: 200 }} placeholder="Search by title, author or genre…"
          value={search} onChange={e => { setSearch(e.target.value); load(e.target.value); }} />
        <button style={btn()} onClick={() => setModal(true)}>+ Add book</button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><Th>Title</Th><Th>Author</Th><Th>Genre</Th><Th>ISBN</Th><Th>Total</Th><Th>Available</Th><Th></Th></tr></thead>
          <tbody>
            {books.length === 0
              ? <EmptyRow cols={7} msg="No books found." />
              : books.map(b => (
                <tr key={b.id}>
                  <Td><strong style={{ fontWeight: 500 }}>{b.title}</strong></Td>
                  <Td style={{ color: "#8892a4" }}>{b.author}</Td>
                  <Td><Badge type="info">{b.genre || "—"}</Badge></Td>
                  <Td style={{ color: "#8892a4", fontSize: 12 }}>{b.isbn}</Td>
                  <Td>{b.quantity}</Td>
                  <Td><Badge type={b.available > 0 ? "success" : "danger"}>{b.available}</Badge></Td>
                  <Td>
                    <button onClick={() => remove(b.id)} style={{
                      background: "none", border: "1px solid #f87171", color: "#f87171",
                      borderRadius: 8, padding: "4px 10px", fontSize: 12, cursor: "pointer",
                    }}>Remove</button>
                  </Td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Modal open={modal} title="Add new book" onClose={() => setModal(false)}>
        <Field label="Title *"><input style={iStyle} value={form.title}  onChange={e => setForm({ ...form, title: e.target.value })}  placeholder="Book title" /></Field>
        <Field label="Author *"><input style={iStyle} value={form.author} onChange={e => setForm({ ...form, author: e.target.value })} placeholder="Author name" /></Field>
        <Field label="ISBN *"><input style={iStyle}   value={form.isbn}   onChange={e => setForm({ ...form, isbn: e.target.value })}   placeholder="e.g. 9780062316097" /></Field>
        <Field label="Genre">
          <select style={iStyle} value={form.genre} onChange={e => setForm({ ...form, genre: e.target.value })}>
            {genres.map(g => <option key={g}>{g}</option>)}
          </select>
        </Field>
        <Field label="Quantity">
          <input style={iStyle} type="number" min={1} value={form.quantity} onChange={e => setForm({ ...form, quantity: parseInt(e.target.value) || 1 })} />
        </Field>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: "1.25rem" }}>
          <button onClick={() => setModal(false)} style={{ background: "none", border: "1px solid #2e3350", color: "#8892a4", borderRadius: 8, padding: "8px 16px", fontSize: 13, cursor: "pointer" }}>Cancel</button>
          <button onClick={submit} style={btn()}>Add book</button>
        </div>
      </Modal>
    </div>
  );
}

// ── Members ────────────────────────────────────────────────────────────────

function Members({ showToast }) {
  const [members, setMembers] = useState([]);
  const [modal,   setModal]   = useState(false);
  const [form,    setForm]    = useState({ name: "", email: "", phone: "" });

  const load = async () => {
    const { ok, data } = await apiFetch("/api/members");
    if (ok) setMembers(data);
  };
  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (!form.name || !form.email) { showToast("Name and email required", "error"); return; }
    const { ok, data } = await apiFetch("/api/members", { method: "POST", body: JSON.stringify(form) });
    if (ok) {
      showToast(data.message);
      setModal(false);
      setForm({ name: "", email: "", phone: "" });
      load();
    } else {
      showToast(data.error, "error");
    }
  };

  const remove = async (id) => {
    if (!confirm("Remove this member?")) return;
    const { ok, data } = await apiFetch("/api/members/" + id, { method: "DELETE" });
    ok ? (showToast(data.message), load()) : showToast(data.error, "error");
  };

  const initials = name => name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const btn = () => ({ padding: "8px 18px", borderRadius: 8, border: "1px solid #6c8ef5", background: "rgba(108,142,245,.15)", color: "#6c8ef5", cursor: "pointer", fontSize: 13, fontWeight: 500 });

  return (
    <div>
      <h2 style={{ fontSize: 18, fontWeight: 500, marginBottom: "1.25rem" }}>Members</h2>
      <div style={{ marginBottom: "1rem" }}>
        <button style={btn()} onClick={() => setModal(true)}>+ Register member</button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><Th>Name</Th><Th>Email</Th><Th>Phone</Th><Th>Joined</Th><Th></Th></tr></thead>
          <tbody>
            {members.length === 0
              ? <EmptyRow cols={5} msg="No members yet." />
              : members.map(m => (
                <tr key={m.id}>
                  <Td>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(108,142,245,.2)", color: "#6c8ef5", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, flexShrink: 0 }}>{initials(m.name)}</div>
                      <strong style={{ fontWeight: 500 }}>{m.name}</strong>
                    </div>
                  </Td>
                  <Td style={{ color: "#8892a4" }}>{m.email}</Td>
                  <Td style={{ color: "#8892a4" }}>{m.phone || "—"}</Td>
                  <Td style={{ color: "#8892a4", fontSize: 12 }}>{m.joined_on}</Td>
                  <Td>
                    <button onClick={() => remove(m.id)} style={{ background: "none", border: "1px solid #f87171", color: "#f87171", borderRadius: 8, padding: "4px 10px", fontSize: 12, cursor: "pointer" }}>Remove</button>
                  </Td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Modal open={modal} title="Register member" onClose={() => setModal(false)}>
        <Field label="Full name *"><input style={iStyle} value={form.name}  onChange={e => setForm({ ...form, name: e.target.value })}  placeholder="Member name" /></Field>
        <Field label="Email *"><input style={iStyle} type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="email@example.com" /></Field>
        <Field label="Phone"><input style={iStyle} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="10-digit number" /></Field>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: "1.25rem" }}>
          <button onClick={() => setModal(false)} style={{ background: "none", border: "1px solid #2e3350", color: "#8892a4", borderRadius: 8, padding: "8px 16px", fontSize: 13, cursor: "pointer" }}>Cancel</button>
          <button onClick={submit} style={{ padding: "8px 18px", borderRadius: 8, border: "1px solid #6c8ef5", background: "rgba(108,142,245,.15)", color: "#6c8ef5", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>Register</button>
        </div>
      </Modal>
    </div>
  );
}

// ── Borrowing ──────────────────────────────────────────────────────────────

function Borrowing({ showToast }) {
  const [borrows,    setBorrows]    = useState([]);
  const [modal,      setModal]      = useState(false);
  const [availBooks, setAvailBooks] = useState([]);
  const [allMembers, setAllMembers] = useState([]);
  const [form,       setForm]       = useState({ book_id: "", member_id: "" });

  const load = async () => {
    const { ok, data } = await apiFetch("/api/borrows");
    if (ok) setBorrows(data);
  };
  useEffect(() => { load(); }, []);

  const openModal = async () => {
    const [bk, mb] = await Promise.all([apiFetch("/api/books"), apiFetch("/api/members")]);
    if (bk.ok) setAvailBooks(bk.data.filter(b => b.available > 0));
    if (mb.ok) setAllMembers(mb.data);
    setForm({ book_id: "", member_id: "" });
    setModal(true);
  };

  const submit = async () => {
    if (!form.book_id || !form.member_id) { showToast("Select a book and member", "error"); return; }
    const { ok, data } = await apiFetch("/api/borrow", {
      method: "POST",
      body: JSON.stringify({ book_id: form.book_id, member_id: form.member_id }),
    });
    if (ok) {
      showToast(data.message + " — Due: " + data.due_date);
      setModal(false);
      load();
    } else {
      showToast(data.error, "error");
    }
  };

  const returnBook = async (id) => {
    if (!confirm("Mark as returned?")) return;
    const { ok, data } = await apiFetch("/api/return/" + id, { method: "POST" });
    ok ? (showToast(data.message), load()) : showToast(data.error, "error");
  };

  return (
    <div>
      <h2 style={{ fontSize: 18, fontWeight: 500, marginBottom: "1.25rem" }}>Borrowing</h2>
      <div style={{ marginBottom: "1rem" }}>
        <button onClick={openModal} style={{ padding: "8px 18px", borderRadius: 8, border: "1px solid #34d399", background: "rgba(52,211,153,.15)", color: "#34d399", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>Issue book</button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><Th>Book</Th><Th>Member</Th><Th>Borrowed</Th><Th>Due</Th><Th>Returned</Th><Th>Status</Th><Th></Th></tr></thead>
          <tbody>
            {borrows.length === 0
              ? <EmptyRow cols={7} msg="No borrowing records yet." />
              : borrows.map(b => (
                <tr key={b.id}>
                  <Td><strong style={{ fontWeight: 500 }}>{b.title}</strong></Td>
                  <Td>{b.member_name}</Td>
                  <Td style={{ color: "#8892a4", fontSize: 12 }}>{b.borrow_date}</Td>
                  <Td style={{ color: "#8892a4", fontSize: 12 }}>{b.due_date}</Td>
                  <Td style={{ color: "#8892a4", fontSize: 12 }}>{b.return_date || "—"}</Td>
                  <Td>
                    {b.status === "returned"
                      ? <Badge type="success">Returned</Badge>
                      : b.overdue
                      ? <Badge type="danger">Overdue</Badge>
                      : <Badge type="info">Borrowed</Badge>}
                  </Td>
                  <Td>
                    {b.status === "borrowed" && (
                      <button onClick={() => returnBook(b.id)} style={{ background: "#1a1d27", border: "1px solid #2e3350", color: "#e2e8f0", borderRadius: 8, padding: "4px 10px", fontSize: 12, cursor: "pointer" }}>Return</button>
                    )}
                  </Td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Modal open={modal} title="Issue book" onClose={() => setModal(false)}>
        <Field label="Select book">
          <select style={iStyle} value={form.book_id} onChange={e => setForm({ ...form, book_id: e.target.value })}>
            <option value="">— choose a book —</option>
            {availBooks.map(b => <option key={b.id} value={b.id}>{b.title} ({b.available} left)</option>)}
          </select>
        </Field>
        <Field label="Select member">
          <select style={iStyle} value={form.member_id} onChange={e => setForm({ ...form, member_id: e.target.value })}>
            <option value="">— choose a member —</option>
            {allMembers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <p style={{ fontSize: 12, color: "#8892a4", marginTop: 8 }}>Due date: 14 days from today</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: "1.25rem" }}>
          <button onClick={() => setModal(false)} style={{ background: "none", border: "1px solid #2e3350", color: "#8892a4", borderRadius: 8, padding: "8px 16px", fontSize: 13, cursor: "pointer" }}>Cancel</button>
          <button onClick={submit} style={{ padding: "8px 18px", borderRadius: 8, border: "1px solid #34d399", background: "rgba(52,211,153,.15)", color: "#34d399", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>Issue book</button>
        </div>
      </Modal>
    </div>
  );
}

// ── Root App ───────────────────────────────────────────────────────────────

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "ti-layout-dashboard" },
  { id: "books",     label: "Books",     icon: "ti-book" },
  { id: "members",   label: "Members",   icon: "ti-users" },
  { id: "borrows",   label: "Borrowing", icon: "ti-transfer" },
];

export default function App() {
  const [page,      setPage]      = useState("dashboard");
  const [toast,     setToast]     = useState({ msg: "", type: "ok", visible: false });
  const [connected, setConnected] = useState(null);

  const showToast = (msg, type = "ok") => {
    setToast({ msg, type, visible: true });
    setTimeout(() => setToast(t => ({ ...t, visible: false })), 3200);
  };

  useEffect(() => {
    fetch(API + "/health")
      .then(r => r.ok ? setConnected(true) : setConnected(false))
      .catch(() => setConnected(false));
  }, []);

  return (
    <div style={{
      display: "flex", minHeight: "100vh",
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      background: "#0f1117", color: "#e2e8f0",
    }}>
      {/* Sidebar */}
      <nav style={{
        width: 210, background: "#1a1d27",
        borderRight: "1px solid #2e3350",
        padding: "1.5rem 0.875rem", display: "flex", flexDirection: "column", gap: 4, flexShrink: 0,
      }}>
        <div style={{ padding: "0 .5rem 1.25rem", borderBottom: "1px solid #2e3350", marginBottom: ".75rem" }}>
          <div style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-.5px" }}>
            Libra<span style={{ color: "#6c8ef5" }}>Track</span>
          </div>
          {connected !== null && (
            <div style={{ fontSize: 11, color: connected ? "#34d399" : "#f87171", marginTop: 4 }}>
              {connected ? "● Backend connected" : "● Backend offline"}
            </div>
          )}
        </div>
        {NAV.map(n => (
          <button key={n.id} onClick={() => setPage(n.id)} style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "9px 12px", borderRadius: 10,
            border: "none", cursor: "pointer", fontSize: 13, width: "100%", textAlign: "left",
            background: page === n.id ? "rgba(108,142,245,.15)" : "transparent",
            color: page === n.id ? "#6c8ef5" : "#8892a4",
            fontWeight: page === n.id ? 600 : 400,
            transition: "background .15s, color .15s",
          }}>
            <i className={`ti ${n.icon}`} style={{ fontSize: 16 }} aria-hidden="true" />
            {n.label}
          </button>
        ))}
      </nav>

      {/* Main */}
      <main style={{ flex: 1, padding: "2rem", overflowY: "auto" }}>
        {page === "dashboard" && <Dashboard />}
        {page === "books"     && <Books     showToast={showToast} />}
        {page === "members"   && <Members   showToast={showToast} />}
        {page === "borrows"   && <Borrowing showToast={showToast} />}
      </main>

      <Toast msg={toast.msg} type={toast.type} visible={toast.visible} />
    </div>
  );
}
