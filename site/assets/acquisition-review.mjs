const root = document.querySelector("[data-acquisition-admin-root]") || document.querySelector(".acquisition-admin");
if (root) {
  const status = root.querySelector("[data-admin-status]");
  const switchState = root.querySelector("[data-admin-switch-state]");
  const toggle = root.querySelector("[data-admin-toggle]");
  const recordsRoot = root.querySelector("[data-admin-records]");
  let enabled = false;
  let authorized = false;
  function cell(row, value) {
    const item = document.createElement("td");
    item.textContent = value == null ? "—" : String(value);
    row.append(item);
    return item;
  }
  function render(data) {
    enabled = data.enabled === true;
    switchState.textContent = enabled ? "Intake is ON" : "Intake is OFF";
    toggle.textContent = enabled ? "Pause intake" : "Enable intake";
    recordsRoot.replaceChildren();
    for (const target of data.targets || []) {
      const section = document.createElement("section");
      section.className = "acquisition-admin-target";
      const heading = document.createElement("h2");
      heading.textContent = target.name;
      section.append(heading);
      const records = target.submissions || [];
      if (!records.length) {
        const empty = document.createElement("p");
        empty.textContent = "No submissions for this target.";
        section.append(empty);
      } else {
        const wrap = document.createElement("div");
        wrap.className = "acquisition-admin-table-wrap";
        const table = document.createElement("table");
        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");
        for (const label of ["Company", "Verified email", "Indication", "Status", "Received", "Verified", "Notification", "Action"]) {
          const th = document.createElement("th");
          th.textContent = label;
          headerRow.append(th);
        }
        thead.append(headerRow);
        const tbody = document.createElement("tbody");
        for (const record of records) {
          const row = document.createElement("tr");
          cell(row, record.company);
          cell(row, record.email);
          cell(row, new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(record.amountCents / 100));
          cell(row, record.status);
          cell(row, record.createdAt);
          cell(row, record.verifiedAt);
          cell(row, record.notificationState);
          const actionCell = document.createElement("td");
          if (record.status === "verified" && record.notificationState !== "sent") {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = "Retry private notification";
            button.addEventListener("click", () => retryNotification(target.id, record.id, button));
            actionCell.append(button);
          } else {
            actionCell.textContent = "—";
          }
          row.append(actionCell);
          tbody.append(row);
        }
        table.append(thead, tbody);
        wrap.append(table);
        section.append(wrap);
      }
      recordsRoot.append(section);
    }
  }
  async function load() {
    toggle.disabled = true;
    try {
      const response = await fetch("/api/acquisition/admin", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401 || response.status === 403) {
        authorized = false;
        status.textContent = "Access required. Sign in with the authorized founder identity; no private records were returned.";
        switchState.textContent = "Founder authorization required";
        recordsRoot.replaceChildren();
        return;
      }
      if (!response.ok) throw new Error("review_unavailable");
      render(data);
      authorized = true;
      status.textContent = "Private records loaded. Email verification confirms inbox access, not company authority.";
    } catch {
      authorized = false;
      status.textContent = "Private review service unavailable. No records are shown.";
      recordsRoot.replaceChildren();
    } finally {
      toggle.disabled = !authorized;
    }
  }
  async function retryNotification(targetId, submissionId, button) {
    button.disabled = true;
    try {
      const response = await fetch("/api/acquisition/admin/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ targetId, submissionId })
      });
      if (!response.ok) throw new Error("notification_unconfirmed");
      status.textContent = "Private notification acknowledged by the email provider.";
      await load();
    } catch {
      status.textContent = "Notification delivery remains uncertain. The record is preserved for manual review.";
      button.disabled = false;
    }
  }
  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    const next = !enabled;
    status.textContent = next ? "Requesting intake enablement…" : "Pausing intake…";
    try {
      const response = await fetch("/api/acquisition/admin/control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ enabled: next })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "control_update_failed");
      status.textContent = next ? "Intake enabled by the authorized founder." : "Intake paused.";
      await load();
    } catch (error) {
      status.textContent = error.message === "founder_enable_gate_closed"
        ? "The enable gate is closed in Worker configuration. Intake remains OFF."
        : "The kill-switch change was not confirmed. Check the service before retrying.";
      toggle.disabled = false;
    }
  });
  load();
}
