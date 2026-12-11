(() => {
  "use strict";

  function scheduleEditor(initial, onChange) {
    const element = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = "Expediente de pedidos";
    const hint = document.createElement("p");
    hint.textContent = "Use HH:MM-HH:MM e separe os intervalos por vírgula. Se o dia estiver fechado, deixe a linha vazia.";
    element.append(legend, hint);

    const weekdays = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
    const inputs = weekdays.map((weekday, index) => {
      const label = document.createElement("label");
      label.textContent = weekday;
      const input = document.createElement("input");
      input.name = "order_schedule_" + index;
      input.placeholder = "09:00-12:00, 13:00-18:00";
      input.value = (initial?.[index] || []).filter(Boolean).join(", ");
      label.append(input);
      element.append(label);
      return input;
    });
    const value = () => Object.fromEntries(inputs.flatMap((input, index) => {
      const periods = input.value.split(",").map(period => period.trim()).filter(Boolean);
      return periods.length ? [[index, periods]] : [];
    }));
    if (onChange) element.addEventListener("input", () => onChange(value()));
    return {element, value};
  }

  globalThis.NexoraControls = {scheduleEditor};
})();
