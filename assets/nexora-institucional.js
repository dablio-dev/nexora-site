(() => {
  const mobile = document.querySelector(".mobile-nav");
  mobile.addEventListener("click", event => {
    if (event.target.closest("a")) mobile.open = false;
  });
  mobile.addEventListener("keydown", event => {
    if (event.key === "Escape" && mobile.open) {
      mobile.open = false;
      mobile.querySelector("summary").focus();
    }
  });

  const form = document.querySelector("#request-form");
  const selection = document.querySelector("#selection");
  const customer = document.querySelector("#customer");
  const notes = document.querySelector("#notes");
  const message = document.querySelector("#message");
  const plans = {
    "0": "Pacote Entrada",
    "1": "Kit Empresa Digital",
    "2": "Projeto personalizado",
    other: "Outro / a combinar"
  };
  const segments = new Map([
    ["barbearia", "Barbearia"], ["restaurante", "Restaurante e lanchonete"],
    ["beleza", "Salão de beleza"], ["assistencia", "Assistência técnica"],
    ["marcenaria", "Genérico / Marcenaria"]
  ]);
  const segment = segments.get(new URLSearchParams(location.search).get("segmento"));
  if (segment) {
    const segmentNote = document.querySelector("#quote-segment");
    segmentNote.textContent = "Segmento de interesse: " + segment;
    segmentNote.hidden = false;
  }

  document.querySelectorAll("[data-plan]").forEach(link => {
    link.addEventListener("click", () => {
      selection.value = link.dataset.plan;
      customer.focus({preventScroll: true});
    });
  });
  customer.addEventListener("input", () => customer.setCustomValidity(""));
  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = customer.value.trim();
    if (!name) {
      customer.setCustomValidity("Informe seu nome para continuar.");
      customer.reportValidity();
      return;
    }

    const lines = ["Olá, Nexora! Gostaria de solicitar um orçamento.", "Interesse: " + plans[selection.value]];
    if (segment) lines.push("Segmento: " + segment);
    lines.push("Nome: " + name);
    if (notes.value.trim()) lines.push("Observações: " + notes.value.trim());
    const url = new URL("https://wa.me/5521980477335");
    url.searchParams.set("text", lines.join("\n"));
    const link = document.createElement("a");
    link.href = url.href;
    link.textContent = "Abrir WhatsApp novamente";
    message.replaceChildren("Orçamento preparado para revisão no WhatsApp. ", link);
    message.hidden = false;
    location.assign(url.href);
  });

  const revenue = document.querySelector("#revenue");
  const calcError = document.querySelector("#calc-error");
  const formatter = new Intl.NumberFormat("pt-BR", {style: "currency", currency: "BRL"});
  const localNumber = new Intl.NumberFormat("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const monthlyFee = 4990;
  const results = ["calc-extra", "calc-net", "calc-projected"].map(id => document.getElementById(id));

  function parseRevenue(value) {
    if (!value) return null;
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)) value = value.replaceAll(".", "");
    if (!/^\d+([,.]\d{1,2})?$/.test(value)) return NaN;
    const amount = Number(value.replace(",", "."));
    const cents = Math.round(amount * 100);
    return Number.isSafeInteger(cents) && Number.isSafeInteger(Math.round(cents * 1.1)) ? cents : NaN;
  }
  function updateCalculation() {
    const cents = parseRevenue(revenue.value.trim());
    const valid = Number.isSafeInteger(cents);
    const extra = Math.round(cents / 10);
    const values = [extra, extra - monthlyFee, cents + extra - monthlyFee];
    results.forEach((result, index) => {
      result.textContent = valid ? formatter.format(values[index] / 100) : "—";
    });
    calcError.textContent = cents === null || valid ? "" : "Informe um valor não negativo, como 5.000,00.";
    revenue.setAttribute("aria-invalid", String(cents !== null && !valid));
    return cents;
  }

  revenue.addEventListener("input", updateCalculation);
  revenue.addEventListener("blur", () => {
    const cents = updateCalculation();
    if (Number.isSafeInteger(cents)) revenue.value = localNumber.format(cents / 100);
  });
})();
