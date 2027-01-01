const root = document.querySelector("[data-acquisition-root]");
if (root) {
  const form = root.querySelector("[data-acquisition-form]");
  const fields = root.querySelector("[data-acquisition-fields]");
  const verification = root.querySelector("[data-acquisition-verification]");
  const grid = root.querySelector("[data-acquisition-grid]");
  const select = form.elements.targetId;
  const boardStatus = root.querySelector("[data-acquisition-board-status]");
  const formStatus = root.querySelector("[data-acquisition-form-status]");
  const currentText = root.querySelector("[data-acquisition-current]");
  const submitButton = form.querySelector('button[type="submit"]');
  const verifyButton = root.querySelector("[data-acquisition-verify]");
  const state = { targets: [], submissionId: null, idempotencyKey: crypto.randomUUID() };

  const money = cents => new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", maximumFractionDigits: 0
  }).format(cents / 100);
  const selectedTarget = () => state.targets.find(target => target.id === select.value) || null;
  const setFormStatus = message => { formStatus.textContent = message; };
  function updateCurrent() {
    const target = selectedTarget();
    if (!target || target.highestAmountCents == null) {
      currentText.textContent = "No verified indication yet for this target.";
      return;
    }
    currentText.textContent = "Current amount to beat: " + money(target.highestAmountCents);
  }
  function renderTargets(targets) {
    const selected = select.value;
    state.targets = targets;
    grid.replaceChildren();
    select.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose an acquisition target";
    placeholder.disabled = true;
    select.append(placeholder);
    for (const target of targets) {
      const option = document.createElement("option");
      option.value = target.id;
      option.textContent = target.name + " · " + target.category;
      select.append(option);

      const card = document.createElement("article");
      card.className = "acquisition-target-card";
      card.dataset.targetId = target.id;
      const heading = document.createElement("h3");
      heading.textContent = target.name;
      const kind = document.createElement("p");
      kind.className = "acquisition-target-kind";
      kind.textContent = target.kind.replaceAll("_", " ");
      const description = document.createElement("p");
      description.textContent = target.description;
      const label = document.createElement("span");
      label.className = "acquisition-counter-label";
      label.textContent = "Highest email-verified indication";
      const amount = document.createElement("strong");
      amount.className = "acquisition-counter-value";
      amount.textContent = target.highestAmountCents == null
        ? "No verified indication yet"
        : money(target.highestAmountCents);
      card.append(heading, kind, description, label, amount);
      grid.append(card);
    }
    const capability = document.createElement("option");
    capability.value = "capability-review";
    capability.textContent = "Underlying capability / engine · rights review required";
    capability.disabled = true;
    select.append(capability);
    if (targets.some(target => target.id === selected)) select.value = selected;
    else if (targets.length) select.value = targets[0].id;
    updateCurrent();
  }
  async function loadTargets() {
    try {
      const response = await fetch("/api/acquisition/targets", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.enabled !== true || !Array.isArray(data.targets)) {
        fields.disabled = true;
        submitButton.disabled = true;
        boardStatus.textContent = "Strategic-interest intake is paused or not configured. No live counters are available.";
        return false;
      }
      renderTargets(data.targets);
      fields.disabled = false;
      submitButton.disabled = false;
      boardStatus.textContent = "Counters refresh automatically. Only the current highest verified indication is public.";
      return true;
    } catch {
      fields.disabled = true;
      submitButton.disabled = true;
      boardStatus.textContent = "The acquisition service is currently unavailable. No indication has been submitted.";
      return false;
    }
  }
  select.addEventListener("change", updateCurrent);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity() || fields.disabled) return;
    const data = new FormData(form);
    const amount = String(data.get("amount") || "").trim();
    const target = selectedTarget();
    const amountCents = Number(amount) * 100;
    if (!target || !/^[1-9][0-9]{0,11}$/.test(amount) || !Number.isSafeInteger(amountCents) || amountCents < 100) {
      setFormStatus("Choose a target and enter a whole-dollar amount.");
      return;
    }
    if (target.highestAmountCents != null && amountCents <= target.highestAmountCents) {
      setFormStatus("Your indication must exceed the current amount shown for this target.");
      return;
    }
    const payload = {
      targetId: target.id,
      company: String(data.get("company") || "").trim(),
      email: String(data.get("email") || "").trim(),
      amount,
      idempotencyKey: state.idempotencyKey,
      adultAttestation: data.get("adultAttestation") === "yes",
      authorizedRepresentative: data.get("authorizedRepresentative") === "yes",
      nonBindingAcknowledged: data.get("nonBindingAcknowledged") === "yes",
      privacyAcknowledged: data.get("privacyAcknowledged") === "yes",
      website: String(data.get("website") || "")
    };
    submitButton.disabled = true;
    setFormStatus("Sending a one-time email verification code…");
    try {
      const response = await fetch("/api/acquisition/interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 409 && result.error === "indication_no_longer_current") {
        await loadTargets();
        setFormStatus("The current indication changed. Review the new amount and submit again.");
        submitButton.disabled = false;
        return;
      }
      if (!response.ok) throw new Error(result.error || "service_unavailable");
      if (result.alreadyVerified) {
        setFormStatus("This request is already verified. Refreshing the public counter.");
        state.idempotencyKey = crypto.randomUUID();
        await loadTargets();
        submitButton.disabled = false;
        return;
      }
      state.submissionId = result.submissionId;
      fields.disabled = true;
      verification.disabled = false;
      verification.hidden = false;
      verification.elements.code.focus();
      setFormStatus("A code was sent to the company email. Email verification confirms inbox access only.");
    } catch (error) {
      submitButton.disabled = false;
      setFormStatus(error.message === "acquisition_paused"
        ? "Intake is paused. Your information was not submitted."
        : "The service could not confirm email delivery. Retry to request a fresh code; no indication is recorded until verification succeeds.");
    }
  });
  verifyButton.addEventListener("click", async () => {
    const code = String(verification.elements.code.value || "").trim();
    if (!state.submissionId || !/^[0-9]{6}$/.test(code)) {
      setFormStatus("Enter the six-digit code sent to the company email.");
      return;
    }
    verifyButton.disabled = true;
    setFormStatus("Verifying email and checking the current target amount…");
    try {
      const response = await fetch("/api/acquisition/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          targetId: select.value,
          submissionId: state.submissionId,
          code
        })
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 409 && result.error === "indication_no_longer_current") {
        state.submissionId = null;
        state.idempotencyKey = crypto.randomUUID();
        verification.hidden = true;
        verification.disabled = true;
        verification.elements.code.value = "";
        fields.disabled = false;
        submitButton.disabled = false;
        await loadTargets();
        setFormStatus("A higher indication was verified before your code. Review the current amount and submit a new indication.");
        return;
      }
      if (!response.ok) throw new Error(result.error || "verification_failed");
      state.submissionId = null;
      state.idempotencyKey = crypto.randomUUID();
      verification.hidden = true;
        verification.disabled = true;
      verification.elements.code.value = "";
      fields.disabled = false;
      form.reset();
      submitButton.disabled = false;
      setFormStatus("Email verified. Your non-binding indication is recorded; no sale, contract, or transfer is created.");
      await loadTargets();
    } catch (error) {
      setFormStatus(error.message === "invalid_code"
        ? "That code did not match. Check the email and try again."
        : "Verification could not be completed. The service did not confirm a new public indication.");
    } finally {
      verifyButton.disabled = false;
    }
  });
  loadTargets();
  window.setInterval(() => {
    if (document.visibilityState === "visible" && !state.submissionId) loadTargets();
  }, 5000);
}
