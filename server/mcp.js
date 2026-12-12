
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import db from "./database.js";

export function createMCPServer() {
  const server = new McpServer({
    name: "followuphq",
    version: "1.0.0"
  });

  // TOOL 1: Add customer
  server.registerTool(
    "add_customer",
    {
      description: "Add a new customer to the FollowUpHQ business CRM.",
      inputSchema: {
        name: z.string(),
        email: z.string().optional(),
        company: z.string().optional(),
        interest: z.string().optional()
      }
    },
    async ({ name, email, company, interest }) => {
      if (!name.trim()) {
        return {
          isError: true,
          content: [{ type: "text", text: "Customer name is required." }]
        };
      }

      const result = db.prepare(`
        INSERT INTO customers (name, email, company, interest)
        VALUES (?, ?, ?, ?)
      `).run(name, email || "", company || "", interest || "");

      const customer = db.prepare(
        "SELECT * FROM customers WHERE id = ?"
      ).get(result.lastInsertRowid);

      return {
        content: [{
          type: "text",
          text: `Customer successfully added:\n${JSON.stringify(customer)}`
        }]
      };
    }
  );

  // TOOL 2: List customers
  server.registerTool(
    "list_customers",
    {
      description: "Show all customers saved in FollowUpHQ.",
      inputSchema: {}
    },
    async () => {
      const customers = db.prepare(
        "SELECT * FROM customers ORDER BY id DESC"
      ).all();

      return {
        content: [{
          type: "text",
          text: JSON.stringify(customers, null, 2)
        }]
      };
    }
  );

  // TOOL 3: Create follow-up
  server.registerTool(
    "create_followup",
    {
      description: "Create a follow-up task for an existing customer.",
      inputSchema: {
        customer_id: z.number(),
        task: z.string(),
        due_date: z.string()
      }
    },
    async ({ customer_id, task, due_date }) => {
      const customer = db.prepare(
        "SELECT id, name FROM customers WHERE id = ?"
      ).get(customer_id);

      if (!customer) {
        return {
          isError: true,
          content: [{ type: "text", text: "Customer not found." }]
        };
      }

      const result = db.prepare(`
        INSERT INTO followups (customer_id, task, due_date)
        VALUES (?, ?, ?)
      `).run(customer_id, task, due_date);

      return {
        content: [{
          type: "text",
          text: `Follow-up created for ${customer.name}. Task ID: ${result.lastInsertRowid}`
        }]
      };
    }
  );

  // TOOL 4: List follow-ups
  server.registerTool(
    "list_followups",
    {
      description: "Show all follow-up tasks and their customer names.",
      inputSchema: {}
    },
    async () => {
      const tasks = db.prepare(`
        SELECT f.*, c.name AS customer_name
        FROM followups f
        JOIN customers c ON c.id = f.customer_id
        ORDER BY f.due_date ASC
      `).all();

      return {
        content: [{
          type: "text",
          text: JSON.stringify(tasks, null, 2)
        }]
      };
    }
  );

  return server;
}
