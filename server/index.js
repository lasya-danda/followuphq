import { createMCPServer } from "./mcp.js";

import {
  StreamableHTTPServerTransport
} from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";
import cors from "cors";
import db from "./database.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "FollowUpHQ is running!" });
});

app.get("/api/customers", (req, res) => {
  res.json(db.prepare("SELECT * FROM customers ORDER BY id DESC").all());
});

app.post("/api/customers", (req, res) => {
  const { name, email, company, interest } = req.body;

  if (!name?.trim()) {
    return res.status(400).json({ error: "Name is required" });
  }

  const result = db.prepare(`
    INSERT INTO customers (name,email,company,interest)
    VALUES (?,?,?,?)
  `).run(name, email || "", company || "", interest || "");

  res.status(201).json(
    db.prepare("SELECT * FROM customers WHERE id=?")
      .get(result.lastInsertRowid)
  );
});

app.patch("/api/customers/:id", (req, res) => {
  const { status } = req.body;

  db.prepare("UPDATE customers SET status=? WHERE id=?")
    .run(status, req.params.id);

  res.json({ success: true });
});

app.delete("/api/customers/:id", (req, res) => {
  const id = Number(req.params.id);

  db.prepare("DELETE FROM followups WHERE customer_id=?").run(id);
  db.prepare("DELETE FROM customers WHERE id=?").run(id);

  res.json({ success: true });
});

app.get("/api/followups", (req, res) => {
  res.json(db.prepare(`
    SELECT f.*, c.name AS customer_name
    FROM followups f
    JOIN customers c ON c.id=f.customer_id
    ORDER BY f.due_date
  `).all());
});

app.post("/api/followups", (req, res) => {
  const { customer_id, task, due_date } = req.body;

  if (!customer_id || !task?.trim() || !due_date) {
    return res.status(400).json({ error: "Missing fields" });
  }

  const result = db.prepare(`
    INSERT INTO followups (customer_id,task,due_date)
    VALUES (?,?,?)
  `).run(customer_id, task, due_date);

  res.status(201).json({ id: result.lastInsertRowid });
});

app.patch("/api/followups/:id", (req, res) => {
  db.prepare("UPDATE followups SET status=? WHERE id=?")
    .run(req.body.status, req.params.id);

  res.json({ success: true });
});

app.get("/api/stats", (req, res) => {
  res.json({
    customers: db.prepare("SELECT COUNT(*) count FROM customers").get().count,
    pending: db.prepare("SELECT COUNT(*) count FROM followups WHERE status='Pending'").get().count,
    converted: db.prepare("SELECT COUNT(*) count FROM customers WHERE status='Converted'").get().count
  });
});

const PORT = process.env.PORT || 4000;

// MCP endpoint for Claude
app.post("/mcp", async (req, res) => {
  const server = createMCPServer();

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });

  res.on("close", () => {
    transport.close();
    server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "MCP request failed"
      });
    }
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`FollowUpHQ running on port ${PORT}`);
});
