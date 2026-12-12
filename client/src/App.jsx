
import { useEffect, useState } from "react";
import { Users, ClipboardList, TrendingUp, Plus, Search, Trash2, RefreshCw } from "lucide-react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:4000";

export default function App() {
  const [customers, setCustomers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({});
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "", email: "", company: "", interest: ""
  });
  const [task, setTask] = useState({
    customer_id: "", task: "", due_date: ""
  });

  async function loadData() {
    try {
      const [c, t, s] = await Promise.all([
        fetch(`${API}/api/customers`).then(r => r.json()),
        fetch(`${API}/api/followups`).then(r => r.json()),
        fetch(`${API}/api/stats`).then(r => r.json())
      ]);
      setCustomers(c);
      setTasks(t);
      setStats(s);
    } catch {
      console.log("Backend connection failed");
    }
  }

  useEffect(() => { loadData(); }, []);

  async function addCustomer(e) {
    e.preventDefault();
    const response = await fetch(`${API}/api/customers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });
    if (!response.ok) return alert("Could not add customer");
    setForm({ name: "", email: "", company: "", interest: "" });
    setShowForm(false);
    loadData();
  }

  async function addTask(e) {
    e.preventDefault();
    const response = await fetch(`${API}/api/followups`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...task,
        customer_id: Number(task.customer_id)
      })
    });
    if (!response.ok) return alert("Could not add follow-up");
    setTask({ customer_id: "", task: "", due_date: "" });
    loadData();
  }

  async function updateStatus(id, status) {
    await fetch(`${API}/api/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    loadData();
  }

  async function deleteCustomer(id) {
    if (!confirm("Delete this customer?")) return;
    await fetch(`${API}/api/customers/${id}`, { method: "DELETE" });
    loadData();
  }

  async function completeTask(id) {
    await fetch(`${API}/api/followups/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Completed" })
    });
    loadData();
  }

  const filtered = customers.filter(c =>
    `${c.name} ${c.company} ${c.email}`
      .toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <h2 className="brand">◆ FollowUpHQ</h2>
        <p className="nav active"><TrendingUp size={18}/> Overview</p>
        <p className="nav"><Users size={18}/> Customers</p>
        <p className="nav"><ClipboardList size={18}/> Follow-ups</p>
        <div className="profile">FL · Founder Account</div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h2>Business Overview</h2>
            <p>Manage your customers and never miss a follow-up.</p>
          </div>
          <button className="secondary" onClick={loadData}>
            <RefreshCw size={16}/> Refresh
          </button>
        </header>

        <section className="welcome">
          <div>
            <small>YOUR BUSINESS, ORGANIZED</small>
            <h1>Welcome to FollowUpHQ</h1>
            <p>Every customer matters. Every follow-up counts.</p>
          </div>
          <button className="primary" onClick={() => setShowForm(!showForm)}>
            <Plus size={18}/> Add Customer
          </button>
        </section>

        <section className="stats">
          <Stat icon={<Users/>} label="Total Customers" value={stats.customers ?? 0}/>
          <Stat icon={<ClipboardList/>} label="Pending Follow-ups" value={stats.pending ?? 0}/>
          <Stat icon={<TrendingUp/>} label="Converted Customers" value={stats.converted ?? 0}/>
        </section>

        {showForm && (
          <form className="panel form" onSubmit={addCustomer}>
            <h3>Add New Customer</h3>
            <div className="form-grid">
              {["name", "email", "company", "interest"].map(field => (
                <input
                  key={field}
                  placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
                  type={field === "email" ? "email" : "text"}
                  required={field === "name"}
                  value={form[field]}
                  onChange={e => setForm({...form, [field]: e.target.value})}
                />
              ))}
            </div>
            <button className="primary">Save Customer</button>
          </form>
        )}

        <div className="content-grid">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h3>Customers</h3>
                <p>Your business relationships</p>
              </div>
              <div className="search">
                <Search size={16}/>
                <input placeholder="Search..." value={search}
                  onChange={e => setSearch(e.target.value)}/>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Customer</th><th>Company</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong><small>{c.email}</small></td>
                      <td>{c.company || "—"}</td>
                      <td>
                        <select value={c.status}
                          onChange={e => updateStatus(c.id, e.target.value)}>
                          {["New", "Contacted", "Interested", "Converted"].map(s =>
                            <option key={s}>{s}</option>
                          )}
                        </select>
                      </td>
                      <td><button className="icon-btn" onClick={() => deleteCustomer(c.id)}><Trash2 size={16}/></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && <p className="empty">No customers yet. Add your first customer!</p>}
            </div>
          </section>

          <section className="panel">
            <h3>Follow-ups</h3>
            <p>Stay on top of your work.</p>

            <form className="task-form" onSubmit={addTask}>
              <select required value={task.customer_id}
                onChange={e => setTask({...task, customer_id: e.target.value})}>
                <option value="">Select customer</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input required placeholder="Follow-up task"
                value={task.task}
                onChange={e => setTask({...task, task: e.target.value})}/>
              <input required type="date" value={task.due_date}
                onChange={e => setTask({...task, due_date: e.target.value})}/>
              <button className="primary">Add Follow-up</button>
            </form>

            {tasks.map(t => (
              <div className="task" key={t.id}>
                <div>
                  <strong>{t.task}</strong>
                  <small>{t.customer_name} · {t.due_date}</small>
                  <span className={t.status === "Completed" ? "done" : "pending"}>{t.status}</span>
                </div>
                {t.status !== "Completed" &&
                  <button className="icon-btn" onClick={() => completeTask(t.id)}>✓</button>}
              </div>
            ))}
            {tasks.length === 0 && <p className="empty">No follow-ups yet.</p>}
          </section>
        </div>
      </main>
    </div>
  );
}

function Stat({ icon, label, value }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <p>{label}</p>
      <h2>{value}</h2>
    </div>
  );
}
